// uniCloud/cloudfunctions/activity.obj.js
'use strict';

module.exports = {
  // 获取活动列表
  async getActivityList(params = {}) {
    try {
      const { userId, page = 1, pageSize = 10, filter = 'all', keyword = '' } = params;
      
      if (!userId) {
        return { errCode: 1, errMsg: '用户ID不能为空' };
      }
      
      const db = uniCloud.database();
      const dbCmd = db.command;
      const activityCollection = db.collection('activity');
      const memberCollection = db.collection('activity_member');
      
      // 1. 首先获取用户参与的所有活动ID（包括隐藏的）
      const memberQuery = memberCollection.where({
        userId: userId,
        memberStatus: dbCmd.in([0, 1]), // 只包含预设和已认领的成员状态
        isHidden: false // 不包含用户已隐藏的活动
      });
      
      const memberResult = await memberQuery.field({
        activityId: true,
        isCreator: true
      }).get();
      
      if (!memberResult.data || memberResult.data.length === 0) {
        return { 
          errCode: 0, 
          data: { 
            list: [], 
            total: 0,
            page,
            pageSize
          },
          msg: '暂无活动'
        };
      }
      
      // 提取活动ID和创建者状态
      const activityIds = memberResult.data.map(item => item.activityId);
      const creatorMap = {};
      memberResult.data.forEach(item => {
        if (item.isCreator) {
          creatorMap[item.activityId] = true;
        }
      });
      
      // 2. 构建活动查询条件
      let query = activityCollection.where({
        _id: dbCmd.in(activityIds)
      });
      
      // 根据筛选条件添加条件
      if (filter === 'created') {
        const createdActivityIds = memberResult.data
          .filter(item => item.isCreator)
          .map(item => item.activityId);
        query = query.where({ _id: dbCmd.in(createdActivityIds) });
      } else if (filter === 'joined') {
        const joinedActivityIds = memberResult.data
          .filter(item => !item.isCreator)
          .map(item => item.activityId);
        query = query.where({ _id: dbCmd.in(joinedActivityIds) });
      }
      
      // 搜索条件
      if (keyword.trim()) {
        query = query.where({
          name: new RegExp(keyword.trim(), 'i')
        });
      }
      
      // 3. 查询活动列表
      const countResult = await query.count();
      const total = countResult.total;
      
      const skip = (page - 1) * pageSize;
      const activityResult = await query
        .field({
          _id: true,
          name: true,
          status: true,
          totalAmount: true,
          memberCount: true,
          projectCount: true,
          endTime: true,
          creatorId: true,
          createdAt: true,
          updatedAt: true,
          isSettled: true,
          settledAt: true
        })
        .orderBy('updatedAt', 'desc')
        .skip(skip)
        .limit(pageSize)
        .get();
      
      // 4. 处理返回数据，添加创建者标记
      const list = activityResult.data.map(activity => {
        return {
          ...activity,
          isCreator: creatorMap[activity._id] || false
        };
      });
      
      // 5. 获取活动成员统计（批量查询优化性能）
      const memberCountPromises = list.map(activity => {
        return memberCollection.where({
          activityId: activity._id,
          memberStatus: dbCmd.in([0, 1]), // 已认领的成员
          isHidden: false
        }).count();
      });
      
      const memberCounts = await Promise.all(memberCountPromises);
      
      // 6. 获取项目统计
      const projectCollection = db.collection('project');
      const projectCountPromises = list.map(activity => {
        return projectCollection.where({
          activityId: activity._id,
          isActive: true
        }).count();
      });
      
      const projectCounts = await Promise.all(projectCountPromises);
      
      // 7. 组合最终数据
      const finalList = list.map((activity, index) => {
        return {
          ...activity,
          memberCount: memberCounts[index].total,
          projectCount: projectCounts[index].total
        };
      });
      
      return {
        errCode: 0,
        data: {
          list: finalList,
          total,
          page,
          pageSize,
          filter,
          keyword
        },
        msg: '获取成功'
      };
      
    } catch (error) {
      console.error('获取活动列表失败:', error);
      return { errCode: 99, errMsg: '系统错误' };
    }
  },
  
  // 创建活动
  async createActivity(params) {
    try {
      const { name, creatorId, presetMembers = [] } = params;
      
      if (!name || !creatorId) {
        return { errCode: 1, errMsg: '活动名称和创建者不能为空' };
      }
      
      const db = uniCloud.database();
      const dbCmd = db.command;
      const now = Date.now();
      
      // 开始事务
      const transaction = await db.startTransaction();
      
      try {
        // 1. 创建活动记录
        const activityData = {
          name: name.trim(),
          creatorId: creatorId,
          status: 1, // 进行中
          isSettled: false,
          totalAmount: 0,
          memberCount: presetMembers.length,
          projectCount: 0,
          createdAt: now,
          updatedAt: now
        };
        
        const activityRes = await transaction.collection('activity').add(activityData);
        const activityId = activityRes.id;
        
        // 2. 创建活动成员记录
        const memberPromises = presetMembers.map(async (member, index) => {
          // 如果是创建者自己，使用创建者的userId
          // 如果是其他成员，且没有userId（未认领），则不设置userId字段
          const userId = member.userId || (member.nickname === '我' ? creatorId : '');
          const isCreator = userId === creatorId;
          
          const memberData = {
            activityId: activityId,
            nickname: member.nickname || `成员${index + 1}`,
            avatar: member.avatar || '',
            isCreator: isCreator,
            memberStatus: isCreator ? 1 : 0, // 创建者自动认领，其他成员待认领
            presetNickname: member.nickname || `成员${index + 1}`,
            presetAvatar: member.avatar || '',
            personalAmount: 0,
            isHidden: false,
            joinedAt: now,
            lastActiveAt: now
          };
          
          // 只有当有 userId 时才设置该字段
          if (userId) {
            memberData.userId = userId;
          }
          
          return transaction.collection('activity_member').add(memberData);
        });
        
        await Promise.all(memberPromises);
        
        // 3. 只为已认领的成员（创建者）创建费用统计记录
        // 未认领的成员等他们认领时再创建
        const creatorMember = presetMembers.find(member => member.userId === creatorId);
        if (creatorMember) {
          const expenseData = {
            activityId: activityId,
            userId: creatorId,
            totalPaid: 0,
            totalShared: 0,
            netAmount: 0,
            updatedAt: now
          };
          
          await transaction.collection('user_expense').add(expenseData);
        }
        
        // 提交事务
        await transaction.commit();
        
        return {
          errCode: 0,
          data: {
            activityId: activityId,
            name: name.trim(),
            memberCount: presetMembers.length
          },
          msg: '创建成功'
        };
        
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
      
    } catch (error) {
      console.error('创建活动失败:', error);
      return { errCode: 99, errMsg: '系统错误' };
    }
  },
  
  // 隐藏活动（对当前用户）
  async hideActivity(params) {
    try {
      const { activityId, userId } = params;
      
      if (!activityId || !userId) {
        return { errCode: 1, errMsg: '参数错误' };
      }
      
      const db = uniCloud.database();
      const memberCollection = db.collection('activity_member');
      
      // 1. 查找用户在该活动中的成员记录
      const memberResult = await memberCollection.where({
        activityId: activityId,
        userId: userId,
        isHidden: false
      }).get();
      
      if (!memberResult.data || memberResult.data.length === 0) {
        return { errCode: 4, errMsg: '未找到活动成员记录' };
      }
      
      const memberId = memberResult.data[0]._id;
      
      // 2. 更新为隐藏状态
      await memberCollection.doc(memberId).update({
        isHidden: true,
        hiddenAt: Date.now(),
        memberStatus: 2 // 标记为已退出
      });
      
      return {
        errCode: 0,
        msg: '删除成功'
      };
      
    } catch (error) {
      console.error('隐藏活动失败:', error);
      return { errCode: 99, errMsg: '系统错误' };
    }
  },
  
  // 获取活动详情
  async getActivityDetail(params) {
    try {
      const { activityId, userId } = params;
      
      if (!activityId || !userId) {
        return { errCode: 1, errMsg: '参数错误' };
      }
      
      const db = uniCloud.database();
      const dbCmd = db.command;
      
      // 1. 获取活动基本信息
      const activityCollection = db.collection('activity');
      const activityResult = await activityCollection.doc(activityId).get();
      
      if (!activityResult.data || activityResult.data.length === 0) {
        return { errCode: 4, errMsg: '活动不存在' };
      }
      
      const activity = activityResult.data[0];
      
      // 2. 验证用户是否有权限查看（不是创建者但已隐藏）
      const memberCollection = db.collection('activity_member');
      const memberResult = await memberCollection.where({
        activityId: activityId,
        userId: userId
      }).get();
      
      if (!memberResult.data || memberResult.data.length === 0) {
        return { errCode: 5, errMsg: '您未参与此活动' };
      }
      
      const memberInfo = memberResult.data[0];
      if (memberInfo.isHidden) {
        return { errCode: 6, errMsg: '您已退出此活动' };
      }
      
      // 3. 获取活动成员列表
      const membersResult = await memberCollection.where({
        activityId: activityId,
        memberStatus: dbCmd.in([0, 1]), // 已认领
        isHidden: false
      }).orderBy('joinedAt', 'asc').get();
      
      // 4. 获取活动项目列表
      const projectCollection = db.collection('project');
      const projectsResult = await projectCollection.where({
        activityId: activityId,
        isActive: true
      }).orderBy('createdAt', 'desc').get();
      
      // 5. 获取用户费用统计
      const expenseCollection = db.collection('user_expense');
      const expenseResult = await expenseCollection.where({
        activityId: activityId,
        userId: userId
      }).get();
      
      const userExpense = expenseResult.data && expenseResult.data[0] 
        ? expenseResult.data[0] 
        : null;
      
      // 6. 组合数据
      const result = {
        activity: {
          ...activity,
          isCreator: memberInfo.isCreator
        },
        members: membersResult.data || [],
        projects: projectsResult.data || [],
        userExpense: userExpense,
        memberInfo: memberInfo
      };
      
      return {
        errCode: 0,
        data: result,
        msg: '获取成功'
      };
      
    } catch (error) {
      console.error('获取活动详情失败:', error);
      return { errCode: 99, errMsg: '系统错误' };
    }
  },
  
  // 更新活动信息
  async updateActivity(params) {
    try {
      const { activityId, updateData, userId } = params;
      
      if (!activityId || !userId) {
        return { errCode: 1, errMsg: '参数错误' };
      }
      
      const db = uniCloud.database();
      const activityCollection = db.collection('activity');
      const memberCollection = db.collection('activity_member');
      
      // 1. 验证用户是否是创建者
      const memberResult = await memberCollection.where({
        activityId: activityId,
        userId: userId,
        isCreator: true,
        isHidden: false
      }).get();
      
      if (!memberResult.data || memberResult.data.length === 0) {
        return { errCode: 7, errMsg: '只有创建者可以修改活动信息' };
      }
      
      // 2. 更新活动信息
      const updateFields = {
        updatedAt: Date.now()
      };
      
      if (updateData.name !== undefined) {
        updateFields.name = updateData.name.trim();
      }
      
      if (updateData.status !== undefined) {
        updateFields.status = updateData.status;
      }
      
      if (updateData.endTime !== undefined) {
        updateFields.endTime = updateData.endTime;
      }
      
      if (updateData.isSettled !== undefined) {
        updateFields.isSettled = updateData.isSettled;
        if (updateData.isSettled) {
          updateFields.settledAt = Date.now();
        }
      }
      
      await activityCollection.doc(activityId).update(updateFields);
      
      return {
        errCode: 0,
        msg: '更新成功'
      };
      
    } catch (error) {
      console.error('更新活动失败:', error);
      return { errCode: 99, errMsg: '系统错误' };
    }
  },
  
  // 结算活动
  async settleActivity(params) {
    try {
      const { activityId, userId } = params;
      
      if (!activityId || !userId) {
        return { errCode: 1, errMsg: '参数错误' };
      }
      
      const db = uniCloud.database();
      const activityCollection = db.collection('activity');
      const memberCollection = db.collection('activity_member');
      
      // 1. 验证用户权限
      const memberResult = await memberCollection.where({
        activityId: activityId,
        userId: userId,
        isCreator: true,
        isHidden: false
      }).get();
      
      if (!memberResult.data || memberResult.data.length === 0) {
        return { errCode: 7, errMsg: '只有创建者可以结算活动' };
      }
      
      // 2. 更新活动为已结束
      const now = Date.now();
      await activityCollection.doc(activityId).update({
        status: 2, // 已结束
        isSettled: true,
        settledAt: now,
        endTime: now,
        updatedAt: now
      });
      
      return {
        errCode: 0,
        msg: '活动已结算'
      };
      
    } catch (error) {
      console.error('结算活动失败:', error);
      return { errCode: 99, errMsg: '系统错误' };
    }
  },

  // 在 index.obj.js 中添加以下方法

// 获取活动基本信息（公开信息，不需要登录）
async getActivityBasicInfo(params) {
  try {
    const { activityId } = params;
    
    if (!activityId) {
      return { errCode: 1, errMsg: '活动ID不能为空' };
    }
    
    const db = uniCloud.database();
    const activityCollection = db.collection('activity');
    
    const activityResult = await activityCollection.doc(activityId).get();
    
    if (!activityResult.data || activityResult.data.length === 0) {
      return { errCode: 4, errMsg: '活动不存在' };
    }
    
    const activity = activityResult.data[0];
    
    // 只返回必要的基本信息，不包含敏感数据
    return {
      errCode: 0,
      data: {
        _id: activity._id,
        name: activity.name,
        status: activity.status,
        isSettled: activity.isSettled,
        endTime: activity.endTime,
        creatorId: activity.creatorId
      },
      msg: '获取成功'
    };
    
  } catch (error) {
    console.error('获取活动基本信息失败:', error);
    return { errCode: 99, errMsg: '系统错误' };
  }
}
};
