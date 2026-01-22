// uniCloud/cloudfunctions/member/index.obj.js
'use strict';

module.exports = {
  // 1. 添加新成员（创建者手动添加或新用户加入）
  async addMember(params) {
      try {
        const { activityId, memberData } = params;
        
        if (!activityId) {
          return { errCode: 1, errMsg: '活动ID不能为空' };
        }
        
        if (!memberData || !memberData.nickname) {
          return { errCode: 2, errMsg: '成员昵称不能为空' };
        }
        
        const db = uniCloud.database();
        const dbCmd = db.command;
        const now = Date.now();
        
        // 检查活动是否存在且未结束
        const activityCollection = db.collection('activity');
        const activityResult = await activityCollection.doc(activityId).get();
        
        if (!activityResult.data || activityResult.data.length === 0) {
          return { errCode: 3, errMsg: '活动不存在' };
        }
        
        const activity = activityResult.data[0];
        if (activity.status === 2 || activity.isSettled) {
          return { errCode: 4, errMsg: '活动已结束，无法添加成员' };
        }
        
        // 检查昵称是否已存在（修复这里：同时检查 nickname 和 presetNickname）
        const memberCollection = db.collection('activity_member');
        const existingMember = await memberCollection.where({
          activityId: activityId,
          isHidden: false,
          $or: [
            { nickname: memberData.nickname },
            { presetNickname: memberData.nickname }
          ]
        }).get();
        
        if (existingMember.data && existingMember.data.length > 0) {
          return { errCode: 5, errMsg: '该昵称已被使用' };
        }
        
        // 创建新成员记录
        const newMember = {
          activityId: activityId,
          nickname: memberData.nickname,
          avatar: memberData.avatar || '',
          isCreator: false,
          memberStatus: memberData.userId ? 1 : 0, // 如果有userId则已认领，否则未认领
          presetNickname: memberData.nickname, // 确保 presetNickname 也设置
          presetAvatar: memberData.avatar || '',
          personalAmount: 0,
          isHidden: false,
          joinedAt: now,
          lastActiveAt: now
        };
        
        // 只有当有 userId 时才设置该字段
        if (memberData.userId) {
          newMember.userId = memberData.userId;
        }
        
        const addResult = await memberCollection.add(newMember);
        
        // 更新活动的成员数量
        await activityCollection.doc(activityId).update({
          memberCount: dbCmd.inc(1),
          updatedAt: now
        });
        
        // 如果有userId，创建费用统计记录
        if (memberData.userId) {
          const expenseCollection = db.collection('user_expense');
          const expenseData = {
            activityId: activityId,
            userId: memberData.userId,
            totalPaid: 0,
            totalShared: 0,
            netAmount: 0,
            updatedAt: now
          };
          
          await expenseCollection.add(expenseData);
        }
        
        return {
          errCode: 0,
          data: {
            memberId: addResult.id,
            nickname: memberData.nickname,
            memberStatus: newMember.memberStatus
          },
          msg: '添加成功'
        };
        
      } catch (error) {
        console.error('添加成员失败:', error);
        return { errCode: 99, errMsg: '系统错误' };
      }
    },
  
  // 2. 删除成员
  async removeMember(params) {
    try {
      const { activityId, memberId, userId } = params;
      
      if (!activityId || !memberId || !userId) {
        return { errCode: 1, errMsg: '参数错误' };
      }
      
      const db = uniCloud.database();
      const memberCollection = db.collection('activity_member');
      const projectCollection = db.collection('project');
      
      // 获取要删除的成员信息
      const memberResult = await memberCollection.doc(memberId).get();
      if (!memberResult.data) {
        return { errCode: 6, errMsg: '成员不存在' };
      }
      
      const member = memberResult.data;
      
      // 验证权限：只有创建者可以删除成员
      const creatorResult = await memberCollection.where({
        activityId: activityId,
        userId: userId,
        isCreator: true,
        isHidden: false
      }).get();
      
      if (!creatorResult.data || creatorResult.data.length === 0) {
        return { errCode: 7, errMsg: '只有创建者可以删除成员' };
      }
      
      // 检查是否是创建者自己
      if (member.isCreator) {
        return { errCode: 8, errMsg: '不能删除创建者' };
      }
      
      // 检查成员是否参与过项目
      // 作为付款人
      const asPayer = await projectCollection.where({
        activityId: activityId,
        payerId: memberId,
        isActive: true
      }).count();
      
      // 作为参与人
      const asParticipant = await projectCollection.where({
        activityId: activityId,
        participantIds: memberId,
        isActive: true
      }).count();
      
      if (asPayer.total > 0 || asParticipant.total > 0) {
        return { errCode: 9, errMsg: '该成员已参与项目，无法删除' };
      }
      
      // 标记为隐藏/删除
      const now = Date.now();
      await memberCollection.doc(memberId).update({
        isHidden: true,
        hiddenAt: now,
        memberStatus: 2 // 标记为已退出
      });
      
      // 如果有userId，清空用户费用统计
      if (member.userId) {
        const expenseCollection = db.collection('user_expense');
        await expenseCollection.where({
          activityId: activityId,
          userId: member.userId
        }).remove();
      }
      
      // 更新活动的成员数量
      const activityCollection = db.collection('activity');
      await activityCollection.doc(activityId).update({
        memberCount: db.command.inc(-1),
        updatedAt: now
      });
      
      return {
        errCode: 0,
        msg: '删除成功'
      };
      
    } catch (error) {
      console.error('删除成员失败:', error);
      return { errCode: 99, errMsg: '系统错误' };
    }
  },
  
  // 3. 认领预设成员
  async claimPresetMember(params) {
    try {
      const { activityId, presetMemberId, userInfo } = params;
      
      if (!activityId || !presetMemberId || !userInfo) {
        return { errCode: 1, errMsg: '参数错误' };
      }
      
      const db = uniCloud.database();
      const dbCmd = db.command;
      const memberCollection = db.collection('activity_member');
      const now = Date.now();
      
      // 获取预设成员信息
      const presetMemberResult = await memberCollection.doc(presetMemberId).get();
      if (!presetMemberResult.data) {
        return { errCode: 6, errMsg: '预设成员不存在' };
      }
      
      const presetMember = presetMemberResult.data[0];
      
      // 验证预设成员是否属于该活动
      // if (presetMember.activityId !== activityId) {
      //   return { errCode: 10, errMsg: '成员不属于该活动' };
      // }
      
      // 检查预设成员状态是否为未认领
      if (presetMember.memberStatus !== 0) {
        return { errCode: 11, errMsg: '该成员已被认领' };
      }
      
      // 检查用户是否已经在该活动中有成员记录
      const existingMember = await memberCollection.where({
        activityId: activityId,
        userId: userInfo._id,
        isHidden: false
      }).get();
      
      if (existingMember.data && existingMember.data.length > 0) {
        return { errCode: 12, errMsg: '您已在该活动中' };
      }
      
      // 更新预设成员信息为用户信息
      const updateData = {
        userId: userInfo._id,
        nickname: userInfo.nickname || presetMember.presetNickname,
        avatar: userInfo.avatar || presetMember.presetAvatar,
        memberStatus: 1, // 已认领
        lastActiveAt: now
      };
      await memberCollection.doc(presetMemberId).update(updateData);
      
      // 创建用户费用统计记录
      const expenseCollection = db.collection('user_expense');
      const expenseData = {
        activityId: activityId,
        userId: userInfo._id,
        totalPaid: 0,
        totalShared: 0,
        netAmount: 0,
        updatedAt: now
      };
      
      await expenseCollection.add(expenseData);
      
      return {
        errCode: 0,
        data: {
          memberId: presetMemberId,
          nickname: updateData.nickname,
          avatar: updateData.avatar
        },
        msg: '认领成功'
      };
      
    } catch (error) {
      console.error('认领预设成员失败:', error);
      return { errCode: 99, errMsg: '系统错误' };
    }
  },
  
  // 4. 获取可认领成员列表
  async getClaimableMembers(activityId) {
    try {
      if (!activityId) {
        return { errCode: 1, errMsg: '活动ID不能为空' };
      }
      
      const db = uniCloud.database();
      const dbCmd = db.command;
      const memberCollection = db.collection('activity_member');
      
      // 查询未认领且未隐藏的成员
      const membersResult = await memberCollection.where({
        activityId: activityId,
        memberStatus: dbCmd.in([0, 1]), // 未认领
        isHidden: false,
        isCreator: false // 排除创建者（创建者已自动认领）
      }).orderBy('joinedAt', 'asc').get();
      
      // 格式化返回数据
      const claimableMembers = membersResult.data.map(member => ({
        _id: member._id,
        nickname: member.presetNickname || member.nickname,
        avatar: member.presetAvatar || member.avatar,
        memberStatus: member.memberStatus,
        joinedAt: member.joinedAt
      }));
      
      return {
        errCode: 0,
        data: claimableMembers,
        msg: '获取成功'
      };
      
    } catch (error) {
      console.error('获取可认领成员列表失败:', error);
      return { errCode: 99, errMsg: '系统错误' };
    }
  },
  
  // 5. 更新成员信息
  async updateMemberInfo(params) {
    try {
      const { memberId, updateData } = params;
      
      if (!memberId) {
        return { errCode: 1, errMsg: '成员ID不能为空' };
      }
      
      if (!updateData || Object.keys(updateData).length === 0) {
        return { errCode: 2, errMsg: '更新数据不能为空' };
      }
      
      const db = uniCloud.database();
      const memberCollection = db.collection('activity_member');
      
      // 获取成员信息
      const memberResult = await memberCollection.doc(memberId).get();
      if (!memberResult.data) {
        return { errCode: 6, errMsg: '成员不存在' };
      }
      
      const member = memberResult.data;
      
      // 验证权限：只能更新自己的信息
      // 注意：这里需要调用者传递userId进行验证
      if (updateData.userId && updateData.userId !== member.userId) {
        return { errCode: 13, errMsg: '只能更新自己的信息' };
      }
      
      // 检查昵称是否已存在（如果修改昵称）
      if (updateData.nickname && updateData.nickname !== member.nickname) {
        const existingMember = await memberCollection.where({
          activityId: member.activityId,
          nickname: updateData.nickname,
          isHidden: false,
          _id: db.command.neq(memberId) // 排除自己
        }).get();
        
        if (existingMember.data && existingMember.data.length > 0) {
          return { errCode: 5, errMsg: '该昵称已被使用' };
        }
      }
      
      // 构建更新数据
      const updateFields = {
        lastActiveAt: Date.now()
      };
      
      if (updateData.nickname !== undefined) {
        updateFields.nickname = updateData.nickname;
      }
      
      if (updateData.avatar !== undefined) {
        updateFields.avatar = updateData.avatar;
      }
      
      // 如果是未认领成员认领后更新，同时更新memberStatus
      if (updateData.userId && member.memberStatus === 0) {
        updateFields.userId = updateData.userId;
        updateFields.memberStatus = 1;
      }
      
      await memberCollection.doc(memberId).update(updateFields);
      
      return {
        errCode: 0,
        data: updateFields,
        msg: '更新成功'
      };
      
    } catch (error) {
      console.error('更新成员信息失败:', error);
      return { errCode: 99, errMsg: '系统错误' };
    }
  },
  
  // 在 getAllMembers 方法中，确保正确返回显示名称
  async getAllMembers(activityId) {
    try {
      if (!activityId) {
        return { errCode: 1, errMsg: '活动ID不能为空' };
      }
      
      const db = uniCloud.database();
      const dbCmd = db.command;
      const memberCollection = db.collection('activity_member');
      
      // 查询所有成员（包含预设未认领和已认领）
      const membersResult = await memberCollection.where({
        activityId: activityId,
        memberStatus: dbCmd.in([0, 1]), // 状态0和1
        isHidden: false
      }).orderBy('joinedAt', 'asc').get();
      
      if (!membersResult.data || membersResult.data.length === 0) {
        return { errCode: 0, data: [], msg: '暂无成员' };
      }
      
      // 获取已认领成员的用户信息
      const userIds = membersResult.data
        .filter(member => member.userId && member.memberStatus === 1)
        .map(member => member.userId);
      
      let usersMap = {};
      if (userIds.length > 0) {
        const userCollection = db.collection('user');
        const usersResult = await userCollection.where({
          _id: dbCmd.in(userIds)
        }).get();
        
        usersResult.data.forEach(user => {
          usersMap[user._id] = user;
        });
      }
      
      // 处理成员数据 - 统一显示逻辑
      const processedMembers = membersResult.data.map(member => {
        const memberData = { ...member };
        
        // 确定显示的名称（优先级：用户昵称 > presetNickname > nickname）
        if (member.memberStatus === 1 && member.userId && usersMap[member.userId]) {
          // 已认领成员：使用用户的实际信息
          const user = usersMap[member.userId];
          memberData.displayNickname = user.nickname || member.presetNickname || member.nickname;
          memberData.displayAvatar = user.avatar || member.presetAvatar || member.avatar;
        } else {
          // 未认领成员：使用预设信息
          memberData.displayNickname = member.presetNickname || member.nickname;
          memberData.displayAvatar = member.presetAvatar || member.avatar;
        }
        
        // 同时设置 nickname 字段用于页面显示
        memberData.nickname = memberData.displayNickname;
        memberData.avatar = memberData.displayAvatar;
        
        return memberData;
      });
      
      return {
        errCode: 0,
        data: processedMembers,
        msg: '获取成功'
      };
      
    } catch (error) {
      console.error('获取活动成员失败:', error);
      return { errCode: 99, errMsg: '系统错误' };
    }
  },
  
  // 7. 获取成员详情
  async getMemberDetail(memberId) {
    try {
      if (!memberId) {
        return { errCode: 1, errMsg: '成员ID不能为空' };
      }
      
      const db = uniCloud.database();
      const memberCollection = db.collection('activity_member');
      
      // 获取成员信息
      const memberResult = await memberCollection.doc(memberId).get();
      if (!memberResult.data) {
        return { errCode: 6, errMsg: '成员不存在' };
      }
      
      const member = memberResult.data;
      
      // 如果成员已认领，获取用户信息
      let userInfo = null;
      if (member.userId && member.memberStatus === 1) {
        const userCollection = db.collection('user');
        const userResult = await userCollection.doc(member.userId).get();
        
        if (userResult.data) {
          userInfo = {
            _id: userResult.data._id,
            nickname: userResult.data.nickname || '',
            avatar: userResult.data.avatar || '',
            avatarFileId: userResult.data.avatarFileId || ''
          };
        }
      }
      
      // 格式化返回数据
      const memberDetail = {
        ...member,
        displayNickname: member.memberStatus === 1 && userInfo 
          ? (userInfo.nickname || member.presetNickname || member.nickname)
          : (member.presetNickname || member.nickname),
        displayAvatar: member.memberStatus === 1 && userInfo 
          ? (userInfo.avatar || member.presetAvatar || member.avatar)
          : (member.presetAvatar || member.avatar),
        userInfo: userInfo
      };
      
      return {
        errCode: 0,
        data: memberDetail,
        msg: '获取成功'
      };
      
    } catch (error) {
      console.error('获取成员详情失败:', error);
      return { errCode: 99, errMsg: '系统错误' };
    }
  },
  
  // 8. 用户加入活动（作为新成员）
  async joinAsNewMember(params) {
    try {
      const { activityId, userInfo } = params;
      
      if (!activityId || !userInfo || !userInfo._id) {
        return { errCode: 1, errMsg: '参数错误' };
      }
      
      const db = uniCloud.database();
      const dbCmd = db.command;
      const now = Date.now();
      
      // 检查活动是否存在且未结束
      const activityCollection = db.collection('activity');
      const activityResult = await activityCollection.doc(activityId).get();
      
      if (!activityResult.data || activityResult.data.length === 0) {
        return { errCode: 3, errMsg: '活动不存在' };
      }
      
      const activity = activityResult.data[0];
      if (activity.status === 2 || activity.isSettled) {
        return { errCode: 4, errMsg: '活动已结束，无法加入' };
      }
      
      // 检查用户是否已经在该活动中有成员记录
      const memberCollection = db.collection('activity_member');
      const existingMember = await memberCollection.where({
        activityId: activityId,
        userId: userInfo._id,
        isHidden: false
      }).get();
      
      if (existingMember.data && existingMember.data.length > 0) {
        return { 
          errCode: 12, 
          errMsg: '您已在该活动中',
          data: { memberId: existingMember.data[0]._id }
        };
      }
      
      // 检查昵称是否已存在
      const nicknameExists = await memberCollection.where({
        activityId: activityId,
        nickname: userInfo.nickname,
        isHidden: false
      }).get();
      
      let finalNickname = userInfo.nickname;
      if (nicknameExists.data && nicknameExists.data.length > 0) {
        // 如果昵称已存在，添加后缀
        finalNickname = `${userInfo.nickname}(${Date.now().toString().slice(-4)})`;
      }
      
      // 创建新成员记录
      const newMember = {
        activityId: activityId,
        userId: userInfo._id,
        nickname: finalNickname,
        avatar: userInfo.avatar || '',
        isCreator: false,
        memberStatus: 1, // 直接认领
        presetNickname: finalNickname,
        presetAvatar: userInfo.avatar || '',
        personalAmount: 0,
        isHidden: false,
        joinedAt: now,
        lastActiveAt: now
      };
      
      const addResult = await memberCollection.add(newMember);
      
      // 更新活动的成员数量
      await activityCollection.doc(activityId).update({
        memberCount: dbCmd.inc(1),
        updatedAt: now
      });
      
      // 创建费用统计记录
      const expenseCollection = db.collection('user_expense');
      const expenseData = {
        activityId: activityId,
        userId: userInfo._id,
        totalPaid: 0,
        totalShared: 0,
        netAmount: 0,
        updatedAt: now
      };
      
      await expenseCollection.add(expenseData);
      
      return {
        errCode: 0,
        data: {
          memberId: addResult.id,
          nickname: finalNickname,
          avatar: userInfo.avatar
        },
        msg: '加入成功'
      };
      
    } catch (error) {
      console.error('加入活动失败:', error);
      return { errCode: 99, errMsg: '系统错误' };
    }
  }
};
