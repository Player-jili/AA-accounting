// uniCloud-alipay\cloudfunctions\login\index.obj.js
'use strict';

module.exports = {
  async loginApi(code = "") {
    const appid = process.env.WX_APPID || '';
    const secret = process.env.WX_APPSECRET || '';
    
    if (!code) {
      return { errCode: 1, errMsg: 'code不能为空' };
    }
    if (!appid || !secret) {
      return { errCode: 4, errMsg: '未配置微信AppID/Secret' };
    }
    
    try {
      // 获取openid
      const url = `https://api.weixin.qq.com/sns/jscode2session?appid=${appid}&secret=${secret}&js_code=${code}&grant_type=authorization_code`;
      const res = await uniCloud.httpclient.request(url, {
        method: 'GET',
        dataType: 'json'
      });

      if (res.data.errcode) {
        return { errCode: 2, errMsg: res.data.errmsg };
      }

      const openId = res.data.openid;
      if (!openId) {
        return { errCode: 3, errMsg: '未获取到openid' };
      }

      // 数据库操作
      const db = uniCloud.database();
      const userCollection = db.collection('user');
      const now = Date.now();
      
      // 查询用户
      let userResult = await userCollection.where({ openid: openId }).get();
      let userData = null;
      let isNewUser = false;
      
      if (userResult.data && userResult.data.length > 0) {
        // 老用户 - 检查是否有完整信息
        userData = userResult.data[0];
        const hasCompleteInfo = userData.nickname !== '' && userData.avatarFileId !== '';
        
        // 更新最后登录时间
        await userCollection.doc(userData._id).update({ 
          lastLoginAt: now,
          // 如果老用户信息不完整，标记为需要完善信息
          ...(!hasCompleteInfo ? { needCompleteInfo: true } : {})
        });
        
        // 如果是老用户但没有完整信息，也视为新用户流程
        if (!hasCompleteInfo) {
          isNewUser = true;
        }
      } else {
        // 新用户 - 创建基础记录
        const newUser = {
          openid: openId,
          nickname: '',
          avatar: '',
          avatarFileId: '',
          createdAt: now,
          lastLoginAt: now,
          needCompleteInfo: true  // 新用户需要完善信息
        };
        const addResult = await userCollection.add(newUser);
        userData = { ...newUser, _id: addResult.id };
        isNewUser = true;
      }
      
      // 处理头像临时链接（如果有的话）
      let avatarUrl = userData.avatar || '';
      if (userData.avatarFileId && userData.avatarFileId.startsWith('cloud://')) {
        try {
          const tempFileURL = await uniCloud.getTempFileURL({
            fileList: [userData.avatarFileId]
          });
          if (tempFileURL.fileList && tempFileURL.fileList[0]) {
            avatarUrl = tempFileURL.fileList[0].tempFileURL;
            // 如果头像链接不同，更新数据库
            if (userData.avatar !== avatarUrl) {
              await userCollection.doc(userData._id).update({
                avatar: avatarUrl
              });
            }
          }
        } catch (error) {
          console.error('获取头像临时链接失败:', error);
        }
      }
      
      // 判断是否需要完善信息
      const needCompleteInfo = !userData.nickname || !userData.avatarFileId;
      
      // 返回数据
      return {
        errCode: 0,
        data: {
          openid: openId,
          userInfo: {
            _id: userData._id,
            nickname: userData.nickname || '',
            avatar: avatarUrl,
            avatarFileId: userData.avatarFileId || ''
          },
          isNewUser: isNewUser,
          needCompleteInfo: needCompleteInfo,  // 明确标记是否需要完善信息
          hasCompleteInfo: !needCompleteInfo   // 是否有完整信息
        },
        msg: '登录成功'
      };
      
    } catch (error) {
      console.error('登录失败:', error);
      return { errCode: 99, errMsg: '系统错误' };
    }
  },

  // 获取用户信息
  async getUserInfo(openid = "") {
    if (!openid) {
      return { errCode: 1, errMsg: '参数错误' };
    }
    
    try {
      const db = uniCloud.database();
      const userCollection = db.collection('user');
      
      // 查找用户
      const userResult = await userCollection.where({ openid: openid }).get();
      if (!userResult.data || userResult.data.length === 0) {
        return { errCode: 4, errMsg: '用户不存在' };
      }
      
      const userData = userResult.data[0];
      let avatarUrl = userData.avatar || '';
      
      // 处理头像临时链接
      if (userData.avatarFileId && userData.avatarFileId.startsWith('cloud://')) {
        try {
          const tempFileURL = await uniCloud.getTempFileURL({
            fileList: [userData.avatarFileId]
          });
          if (tempFileURL.fileList && tempFileURL.fileList[0]) {
            avatarUrl = tempFileURL.fileList[0].tempFileURL;
            // 如果链接已过期，更新到数据库
            if (userData.avatar !== avatarUrl) {
              await userCollection.doc(userData._id).update({
                avatar: avatarUrl,
                updatedAt: Date.now()
              });
            }
          }
        } catch (error) {
          console.error('获取头像临时链接失败:', error);
        }
      }
      
      return {
        errCode: 0,
        data: {
          _id: userData._id,
          nickname: userData.nickname || '',
          avatar: avatarUrl,
          avatarFileId: userData.avatarFileId || '',
          needCompleteInfo: userData.needCompleteInfo || false,
          createdAt: userData.createdAt,
          lastLoginAt: userData.lastLoginAt
        },
        msg: '获取成功'
      };
      
    } catch (error) {
      console.error('获取用户信息失败:', error);
      return { errCode: 99, errMsg: '系统错误' };
    }
  },

  // 更新用户信息
  async updateUserInfo(openid = "", nickname = "", avatarFileId = "") {
    if (!openid) {
      return { errCode: 1, errMsg: '参数错误' };
    }
    
    try {
      const db = uniCloud.database();
      const userCollection = db.collection('user');
      
      // 查找用户
      const userResult = await userCollection.where({ openid: openid }).get();
      if (!userResult.data || userResult.data.length === 0) {
        return { errCode: 4, errMsg: '用户不存在' };
      }
      
      // 更新数据
      const updateData = { 
        updatedAt: Date.now(),
        needCompleteInfo: false  // 更新后标记为已完善信息
      };
      
      if (nickname) updateData.nickname = nickname;
      if (avatarFileId) {
        updateData.avatarFileId = avatarFileId;
        // 获取临时链接
        const tempFileURL = await uniCloud.getTempFileURL({
          fileList: [avatarFileId]
        });
        // 将临时链接保存到avatar字段
        if (tempFileURL.fileList && tempFileURL.fileList[0]) {
          updateData.avatar = tempFileURL.fileList[0].tempFileURL;
        } else {
          updateData.avatar = avatarFileId; // 如果获取失败，保留fileID
        }
      }
      
      await userCollection.doc(userResult.data[0]._id).update(updateData);
      
      return {
        errCode: 0,
        data: { 
          nickname: nickname || userResult.data[0].nickname, 
          avatar: updateData.avatar || userResult.data[0].avatar,
          avatarFileId: avatarFileId || userResult.data[0].avatarFileId,
          needCompleteInfo: false
        },
        msg: '更新成功'
      };
      
    } catch (error) {
      console.error('更新失败:', error);
      return { errCode: 99, errMsg: '系统错误' };
    }
  }
};
