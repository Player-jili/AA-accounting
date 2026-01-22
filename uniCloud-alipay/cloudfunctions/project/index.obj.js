// uniCloud/cloudfunctions/project/index.obj.js
'use strict';

module.exports = {
  // 1. 创建项目
  async createProject(params) {
    try {
      const { activityId, projectData, userId } = params;
      
      if (!activityId || !projectData || !userId) {
        return { errCode: 1, errMsg: '参数错误' };
      }
      
      if (!projectData.name || !projectData.name.trim()) {
        return { errCode: 2, errMsg: '项目名称不能为空' };
      }
      
      if (!projectData.amount || projectData.amount <= 0) {
        return { errCode: 3, errMsg: '项目金额必须大于0' };
      }
      
      if (!projectData.payerId) {
        return { errCode: 4, errMsg: '请选择付款人' };
      }
      
      if (!projectData.participantIds || projectData.participantIds.length === 0) {
        return { errCode: 5, errMsg: '请选择参与人' };
      }
      
      // 检查付款人是否在参与人列表中
      if (!projectData.participantIds.includes(projectData.payerId)) {
        return { errCode: 6, errMsg: '付款人必须在参与人列表中' };
      }
      
      const db = uniCloud.database();
      const dbCmd = db.command;
      const now = Date.now();
      
      // 检查活动是否存在且未结束
      const activityCollection = db.collection('activity');
      const activityResult = await activityCollection.doc(activityId).get();
      
      if (!activityResult.data || activityResult.data.length === 0) {
        return { errCode: 7, errMsg: '活动不存在' };
      }
      
      const activity = activityResult.data[0];
      if (activity.status === 2 || activity.isSettled) {
        return { errCode: 8, errMsg: '活动已结束，无法添加项目' };
      }
      
      // 检查成员是否都存在且属于该活动
      const memberCollection = db.collection('activity_member');
      const memberIds = [...new Set([projectData.payerId, ...projectData.participantIds])];
      
      const membersResult = await memberCollection.where({
        _id: dbCmd.in(memberIds),
        activityId: activityId,
        isHidden: false,
        memberStatus: dbCmd.in([0, 1]) // 包括预设和已认领
      }).get();
      
      if (membersResult.data.length !== memberIds.length) {
        return { errCode: 9, errMsg: '部分成员不存在或已退出活动' };
      }
      
      // 开始事务
      const transaction = await db.startTransaction();
      
      try {
        // 1. 创建项目记录
        const projectToAdd = {
          activityId: activityId,
          name: projectData.name.trim(),
          amount: parseFloat(projectData.amount),
          payerId: projectData.payerId,
          participantIds: projectData.participantIds,
          createdBy: userId,
          isActive: true,
          createdAt: now,
          updatedAt: now
        };
        
        const projectRes = await transaction.collection('project').add(projectToAdd);
        const projectId = projectRes.id;
        
        // 2. 更新活动总金额和项目数量
        await transaction.collection('activity').doc(activityId).update({
          totalAmount: dbCmd.inc(projectToAdd.amount),
          projectCount: dbCmd.inc(1),
          updatedAt: now
        });
        
        // 3. 计算每人分摊金额
        const perPersonAmount = projectToAdd.amount / projectToAdd.participantIds.length;
        
        // 4. 更新付款人的支付金额
        const payerMember = membersResult.data.find(m => m._id === projectToAdd.payerId);
        if (payerMember && payerMember.userId) {
          await transaction.collection('user_expense').where({
            activityId: activityId,
            userId: payerMember.userId
          }).update({
            totalPaid: dbCmd.inc(projectToAdd.amount),
            updatedAt: now
          });
          
          // 更新成员的个人消费金额
          await transaction.collection('activity_member').doc(payerMember._id).update({
            personalAmount: dbCmd.inc(projectToAdd.amount),
            lastActiveAt: now
          });
        }
        
        // 5. 为每个参与人更新应分摊金额
        const updateExpensePromises = projectToAdd.participantIds.map(async (participantId) => {
          const participant = membersResult.data.find(m => m._id === participantId);
          if (participant && participant.userId) {
            // 更新用户费用统计
            await transaction.collection('user_expense').where({
              activityId: activityId,
              userId: participant.userId
            }).update({
              totalShared: dbCmd.inc(perPersonAmount),
              updatedAt: now
            });
            
            // 更新成员的个人消费金额（如果参与人不是付款人）
            if (participantId !== projectToAdd.payerId) {
              await transaction.collection('activity_member').doc(participantId).update({
                personalAmount: dbCmd.inc(perPersonAmount),
                lastActiveAt: now
              });
            }
          }
        });
        
        await Promise.all(updateExpensePromises);
        
        // 6. 重新计算所有参与成员的净额
        const allUserIds = membersResult.data
          .filter(m => m.userId)
          .map(m => m.userId);
        
        const recalcPromises = allUserIds.map(async (uid) => {
          const expenseResult = await transaction.collection('user_expense').where({
            activityId: activityId,
            userId: uid
          }).get();
          
          if (expenseResult.data && expenseResult.data.length > 0) {
            const expense = expenseResult.data[0];
            const netAmount = expense.totalPaid - expense.totalShared;
            
            await transaction.collection('user_expense').doc(expense._id).update({
              netAmount: netAmount,
              updatedAt: now
            });
          }
        });
        
        await Promise.all(recalcPromises);
        
        // 提交事务
        await transaction.commit();
        
        return {
          errCode: 0,
          data: {
            projectId: projectId,
            name: projectToAdd.name,
            amount: projectToAdd.amount
          },
          msg: '创建成功'
        };
        
      } catch (error) {
        await transaction.rollback();
        console.error('创建项目事务失败:', error);
        throw error;
      }
      
    } catch (error) {
      console.error('创建项目失败:', error);
      return { errCode: 99, errMsg: '系统错误' };
    }
  },
  
  // 2. 更新项目
  async updateProject(params) {
    try {
      const { projectId, projectData, userId } = params;
      
      if (!projectId || !projectData || !userId) {
        return { errCode: 1, errMsg: '参数错误' };
      }
      
      const db = uniCloud.database();
      const dbCmd = db.command;
      const now = Date.now();
      
      // 获取原项目信息
      const projectCollection = db.collection('project');
      const projectResult = await projectCollection.doc(projectId).get();
      
      if (!projectResult.data) {
        return { errCode: 10, errMsg: '项目不存在' };
      }
      
      const oldProject = projectResult.data[0];
      const activityId = oldProject.activityId;
      
      // 检查活动是否已结束
      const activityCollection = db.collection('activity');
      const activityResult = await activityCollection.doc(activityId).get();
      
      if (!activityResult.data || activityResult.data.length === 0) {
        return { errCode: 7, errMsg: '活动不存在' };
      }
      
      const activity = activityResult.data[0];
      if (activity.status === 2 || activity.isSettled) {
        return { errCode: 8, errMsg: '活动已结束，无法修改项目' };
      }
      
      // 检查是否有修改权限（创建者或付款人可以修改）
      const canEdit = oldProject.createdBy === userId;
      // 也可以添加其他权限检查，如付款人
      
      if (!canEdit) {
        return { errCode: 11, errMsg: '无权修改此项目' };
      }
      
      // 验证新数据
      const newName = projectData.name ? projectData.name.trim() : oldProject.name;
      const newAmount = projectData.amount !== undefined ? parseFloat(projectData.amount) : oldProject.amount;
      const newPayerId = projectData.payerId || oldProject.payerId;
      const newParticipantIds = projectData.participantIds || oldProject.participantIds;
      
      if (!newName) {
        return { errCode: 2, errMsg: '项目名称不能为空' };
      }
      
      if (newAmount <= 0) {
        return { errCode: 3, errMsg: '项目金额必须大于0' };
      }
      
      if (!newParticipantIds || newParticipantIds.length === 0) {
        return { errCode: 5, errMsg: '请选择参与人' };
      }
      
      if (!newParticipantIds.includes(newPayerId)) {
        return { errCode: 6, errMsg: '付款人必须在参与人列表中' };
      }
      
      // 检查成员是否都存在
      const memberCollection = db.collection('activity_member');
      const allMemberIds = [...new Set([newPayerId, ...newParticipantIds])];
      
      const membersResult = await memberCollection.where({
        _id: dbCmd.in(allMemberIds),
        activityId: activityId,
        isHidden: false,
        memberStatus: dbCmd.in([0, 1])
      }).get();
      
      if (membersResult.data.length !== allMemberIds.length) {
        return { errCode: 9, errMsg: '部分成员不存在或已退出活动' };
      }
      
      // 开始事务
      const transaction = await db.startTransaction();
      
      try {
        // 1. 首先回滚原项目的金额影响
        const oldPerPersonAmount = oldProject.amount / oldProject.participantIds.length;
        
        // 回滚付款人支付金额
        const oldPayerMember = await memberCollection.doc(oldProject.payerId).get();
        if (oldPayerMember.data && oldPayerMember.data.userId) {
          await transaction.collection('user_expense').where({
            activityId: activityId,
            userId: oldPayerMember.data.userId
          }).update({
            totalPaid: dbCmd.inc(-oldProject.amount),
            updatedAt: now
          });
          
          // 回滚个人消费金额
          await transaction.collection('activity_member').doc(oldProject.payerId).update({
            personalAmount: dbCmd.inc(-oldProject.amount),
            lastActiveAt: now
          });
        }
        
        // 回滚原参与人分摊金额
        const oldParticipantPromises = oldProject.participantIds.map(async (participantId) => {
          const participant = await memberCollection.doc(participantId).get();
          if (participant.data && participant.data.userId) {
            await transaction.collection('user_expense').where({
              activityId: activityId,
              userId: participant.data.userId
            }).update({
              totalShared: dbCmd.inc(-oldPerPersonAmount),
              updatedAt: now
            });
            
            // 回滚个人消费金额（如果不是付款人）
            if (participantId !== oldProject.payerId) {
              await transaction.collection('activity_member').doc(participantId).update({
                personalAmount: dbCmd.inc(-oldPerPersonAmount),
                lastActiveAt: now
              });
            }
          }
        });
        
        await Promise.all(oldParticipantPromises);
        
        // 2. 更新项目信息
        const updateData = {
          name: newName,
          amount: newAmount,
          payerId: newPayerId,
          participantIds: newParticipantIds,
          updatedAt: now
        };
        
        await transaction.collection('project').doc(projectId).update(updateData);
        
        // 3. 更新活动总金额（计算差额）
        const amountDiff = newAmount - oldProject.amount;
        if (amountDiff !== 0) {
          await transaction.collection('activity').doc(activityId).update({
            totalAmount: dbCmd.inc(amountDiff),
            updatedAt: now
          });
        }
        
        // 4. 应用新项目的金额影响
        const newPerPersonAmount = newAmount / newParticipantIds.length;
        
        // 更新新付款人支付金额
        const newPayerMember = membersResult.data.find(m => m._id === newPayerId);
        if (newPayerMember && newPayerMember.userId) {
          await transaction.collection('user_expense').where({
            activityId: activityId,
            userId: newPayerMember.userId
          }).update({
            totalPaid: dbCmd.inc(newAmount),
            updatedAt: now
          });
          
          // 更新个人消费金额
          await transaction.collection('activity_member').doc(newPayerId).update({
            personalAmount: dbCmd.inc(newAmount),
            lastActiveAt: now
          });
        }
        
        // 更新新参与人分摊金额
        const newParticipantPromises = newParticipantIds.map(async (participantId) => {
          const participant = membersResult.data.find(m => m._id === participantId);
          if (participant && participant.userId) {
            await transaction.collection('user_expense').where({
              activityId: activityId,
              userId: participant.userId
            }).update({
              totalShared: dbCmd.inc(newPerPersonAmount),
              updatedAt: now
            });
            
            // 更新个人消费金额（如果不是付款人）
            if (participantId !== newPayerId) {
              await transaction.collection('activity_member').doc(participantId).update({
                personalAmount: dbCmd.inc(newPerPersonAmount),
                lastActiveAt: now
              });
            }
          }
        });
        
        await Promise.all(newParticipantPromises);
        
        // 5. 重新计算所有相关成员的净额
        const allRelatedUserIds = membersResult.data
          .filter(m => m.userId)
          .map(m => m.userId);
        
        const recalcPromises = allRelatedUserIds.map(async (uid) => {
          const expenseResult = await transaction.collection('user_expense').where({
            activityId: activityId,
            userId: uid
          }).get();
          
          if (expenseResult.data && expenseResult.data.length > 0) {
            const expense = expenseResult.data[0];
            const netAmount = expense.totalPaid - expense.totalShared;
            
            await transaction.collection('user_expense').doc(expense._id).update({
              netAmount: netAmount,
              updatedAt: now
            });
          }
        });
        
        await Promise.all(recalcPromises);
        
        // 提交事务
        await transaction.commit();
        
        return {
          errCode: 0,
          data: {
            projectId: projectId,
            name: newName,
            amount: newAmount
          },
          msg: '更新成功'
        };
        
      } catch (error) {
        await transaction.rollback();
        console.error('更新项目事务失败:', error);
        throw error;
      }
      
    } catch (error) {
      console.error('更新项目失败:', error);
      return { errCode: 99, errMsg: '系统错误' };
    }
  },
  
  // 在 project.obj.js 的 getProjectDetail 方法中添加日志
async getProjectDetail(projectId) {
  try {
    if (!projectId) {
      return { errCode: 1, errMsg: '项目ID不能为空' };
    }

    const db = uniCloud.database();
    const dbCmd = db.command;
    const projectCollection = db.collection('project');
    
    // 获取项目信息
    const projectResult = await projectCollection.doc(projectId).get();

    if (!projectResult.data) {
      return { errCode: 10, errMsg: '项目不存在' };
    }
    
    const project = projectResult.data[0];
    
    // 确保关键字段存在 - 使用更安全的方式
    const safeProject = {
      ...project,
      amount: project.amount || 0,
      name: project.name || '未命名项目',
      payerId: project.payerId || '',
      participantIds: Array.isArray(project.participantIds) ? project.participantIds : [],
      isActive: project.isActive !== false // 默认为 true
    };

    // 获取活动成员信息用于显示
    const memberCollection = db.collection('activity_member');
    
    // 构建成员ID数组，过滤空值
    const rawMemberIds = [safeProject.payerId, ...safeProject.participantIds];
    const allMemberIds = rawMemberIds.filter(id => id && id.trim() !== '');

    let membersResult = { data: [] };
    if (allMemberIds.length > 0) {
      // 使用更安全的查询方式
      try {
        membersResult = await memberCollection.where({
          _id: dbCmd.in(allMemberIds)
          // 暂时移除 isHidden: false 条件，确保能查询到所有成员
        }).get();
      } catch (queryError) {
        console.error('成员查询失败:', queryError);
        // 继续执行，使用空数组
      }
    }

    // 处理成员显示信息 - 更安全的处理
    const membersMap = {};
    if (membersResult.data && Array.isArray(membersResult.data)) {
      membersResult.data.forEach(member => {
        if (member && member._id) {
          membersMap[member._id] = {
            _id: member._id,
            nickname: member.nickname || member.presetNickname || '成员',
            avatar: member.avatar || member.presetAvatar || '',
            isCreator: !!member.isCreator,
            memberStatus: member.memberStatus || 0
          };
        }
      });
    }

    // 组合返回数据 - 确保所有字段都有值
    const projectDetail = {
      _id: safeProject._id,
      activityId: safeProject.activityId,
      name: safeProject.name,
      amount: safeProject.amount,
      payerId: safeProject.payerId,
      participantIds: safeProject.participantIds,
      createdBy: safeProject.createdBy,
      isActive: safeProject.isActive,
      createdAt: safeProject.createdAt,
      updatedAt: safeProject.updatedAt,
      
      // 付款人信息
      payerInfo: safeProject.payerId && membersMap[safeProject.payerId] 
        ? membersMap[safeProject.payerId]
        : {
            _id: safeProject.payerId || '',
            nickname: '未知成员',
            avatar: '',
            isCreator: false,
            memberStatus: 0
          },
      
      // 参与人信息
      participantInfos: safeProject.participantIds.map(id => 
        membersMap[id] || {
          _id: id,
          nickname: '未知成员',
          avatar: '',
          isCreator: false,
          memberStatus: 0
        }
      ).filter(info => info._id) // 过滤掉空ID的信息
    };

    return {
      errCode: 0,
      data: projectDetail,
      msg: '获取成功'
    };
    
  } catch (error) {
    console.error('获取项目详情失败:', error);
    return { errCode: 99, errMsg: '系统错误: ' + error.message };
  }
},
  
  // 4. 删除项目（软删除）
  async deleteProject(projectId) {
    try {
      if (!projectId) {
        return { errCode: 1, errMsg: '项目ID不能为空' };
      }
      
      const db = uniCloud.database();
      const dbCmd = db.command;
      const now = Date.now();
      
      // 获取项目信息
      const projectCollection = db.collection('project');
      const projectResult = await projectCollection.doc(projectId).get();
      
      
      if (!projectResult.data) {
        return { errCode: 10, errMsg: '项目不存在' };
      }
      
      const project = projectResult.data[0];
      
      // 检查活动是否已结束
      const activityCollection = db.collection('activity');
      const activityResult = await activityCollection.doc(project.activityId).get();
      
      
      if (activityResult.data && (activityResult.data[0].status === 2 || activityResult.data[0].isSettled)) {
        return { errCode: 8, errMsg: '活动已结束，无法删除项目' };
      }
      
      // 开始事务
      const transaction = await db.startTransaction();
      
      try {
        // 1. 软删除项目
        await transaction.collection('project').doc(projectId).update({
          isActive: false,
          updatedAt: now
        });
        
        // 2. 更新活动总金额和项目数量
        await transaction.collection('activity').doc(project.activityId).update({
          totalAmount: dbCmd.inc(-project.amount),
          projectCount: dbCmd.inc(-1),
          updatedAt: now
        });
        
        // 3. 回滚金额影响
        const perPersonAmount = project.amount / project.participantIds.length;
        
        // 回滚付款人支付金额
        const memberCollection = db.collection('activity_member');
        const payerMember = await memberCollection.doc(project.payerId).get();
        
        if (payerMember.data && payerMember.data.userId) {
          await transaction.collection('user_expense').where({
            activityId: project.activityId,
            userId: payerMember.data.userId
          }).update({
            totalPaid: dbCmd.inc(-project.amount),
            updatedAt: now
          });
          
          // 回滚个人消费金额
          await transaction.collection('activity_member').doc(project.payerId).update({
            personalAmount: dbCmd.inc(-project.amount),
            lastActiveAt: now
          });
        }
        
        // 回滚参与人分摊金额
        const participantPromises = project.participantIds.map(async (participantId) => {
          const participant = await memberCollection.doc(participantId).get();
          if (participant.data && participant.data.userId) {
            await transaction.collection('user_expense').where({
              activityId: project.activityId,
              userId: participant.data.userId
            }).update({
              totalShared: dbCmd.inc(-perPersonAmount),
              updatedAt: now
            });
            
            // 回滚个人消费金额（如果不是付款人）
            if (participantId !== project.payerId) {
              await transaction.collection('activity_member').doc(participantId).update({
                personalAmount: dbCmd.inc(-perPersonAmount),
                lastActiveAt: now
              });
            }
          }
        });
        
        await Promise.all(participantPromises);
        
        // 4. 重新计算相关成员的净额
        const allMemberIds = [...new Set([project.payerId, ...project.participantIds])];
        const allMembers = await memberCollection.where({
          _id: dbCmd.in(allMemberIds),
          isHidden: false
        }).get();
        
        const userIds = allMembers.data
          .filter(m => m.userId)
          .map(m => m.userId);
        
        const recalcPromises = userIds.map(async (uid) => {
          const expenseResult = await transaction.collection('user_expense').where({
            activityId: project.activityId,
            userId: uid
          }).get();
          
          if (expenseResult.data && expenseResult.data.length > 0) {
            const expense = expenseResult.data[0];
            const netAmount = expense.totalPaid - expense.totalShared;
            
            await transaction.collection('user_expense').doc(expense._id).update({
              netAmount: netAmount,
              updatedAt: now
            });
          }
        });
        
        await Promise.all(recalcPromises);
        
        // 提交事务
        await transaction.commit();
        
        return {
          errCode: 0,
          msg: '删除成功'
        };
        
      } catch (error) {
        await transaction.rollback();
        console.error('删除项目事务失败:', error);
        throw error;
      }
      
    } catch (error) {
      console.error('删除项目失败:', error);
      return { errCode: 99, errMsg: '系统错误' };
    }
  }
};
