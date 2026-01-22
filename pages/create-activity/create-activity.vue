<!-- pages/create-activity/create-activity.vue -->
<template>
  <view class="container">
    
    <scroll-view class="content" scroll-y>
      <!-- 活动信息 -->
      <view class="form-section">
        <view class="section-title">活动信息</view>
        
        <!-- 活动名称 -->
        <view class="form-item">
          <view class="form-label">
            <text class="label-text">活动名称</text>
            <text class="required">*</text>
          </view>
          <input 
            v-model="activityName"
            class="form-input"
            placeholder="请输入活动名称"
            placeholder-class="input-placeholder"
            maxlength="50"
            @input="validateForm"
          />
          <text class="input-count">{{ activityName.length }}/50</text>
        </view>
      </view>
      
      <!-- 预设成员 -->
      <view class="form-section">
        <view class="section-header">
          <view class="section-title">预设成员</view>
          <text class="section-subtitle">活动创建后将根据此名单邀请成员</text>
        </view>
        
        <!-- 成员列表 -->
        <view class="members-list">
          <view 
            v-for="(member, index) in memberList" 
            :key="member.key || index"
            class="member-item"
            :class="{ creator: member.isCreator }"
          >
            <view class="member-info">
              <image 
                v-if="member.avatar" 
                :src="member.avatar" 
                class="member-avatar"
                mode="aspectFill"
              ></image>
              <view v-else class="member-avatar-placeholder">
                <uni-icons type="person" size="24" color="#fff"></uni-icons>
              </view>
              <view class="member-details">
                <text class="member-nickname">{{ member.nickname || `成员${index + 1}` }}</text>
                <text v-if="member.isCreator" class="member-role">创建者</text>
                <text v-else class="member-role">待邀请</text>
              </view>
            </view>
            
            <!-- 删除按钮（不能删除自己） -->
            <view 
              v-if="!member.isCreator"
              class="member-action"
              @click="removeMember(index)"
            >
              <uni-icons type="trash" size="20" color="#ff6b6b"></uni-icons>
            </view>
          </view>
        </view>
        
        <!-- 添加成员按钮 -->
        <view class="add-member-btn" @click="showAddMemberDialog">
          <uni-icons type="plusempty" size="24" color="#667eea"></uni-icons>
          <text class="add-text">添加成员</text>
        </view>
        
        <!-- 成员统计 -->
        <view class="member-stats">
          <text class="stats-text">共 {{ memberList.length }} 位成员</text>
        </view>
      </view>
      
      <!-- 底部提示 -->
      <view class="bottom-tips">
        <uni-icons type="info" size="16" color="#999"></uni-icons>
        <text class="tips-text">创建后，预设成员将成为活动成员，可以邀请他们认领角色</text>
      </view>
    </scroll-view>
    
    <!-- 底部创建按钮 -->
    <view class="bottom-bar">
      <button 
        class="create-btn" 
        :class="{ disabled: !canCreate }"
        :disabled="!canCreate"
        @click="createActivity"
      >
        创建活动
      </button>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'

// 导入云对象
const userObj = uniCloud.importObject('user')
const activityObj = uniCloud.importObject('activity')

// 响应式数据
const activityName = ref('')
const memberList = ref([])
const userInfo = ref(null)
const loading = ref(false)

// 弹窗引用
const addMemberPopup = ref(null)
const addMemberDialog = ref(null)

// 计算属性
const canCreate = computed(() => {
  return activityName.value.trim().length > 0 && memberList.value.length > 0
})

// 页面加载
onLoad(async () => {
  await initUserInfo()
  initDefaultMember()
})

// 初始化用户信息
async function initUserInfo() {
  try {
    const openid = uni.getStorageSync('openid')
    if (!openid) {
      uni.showToast({
        title: '请先登录',
        icon: 'error'
      })
      setTimeout(() => {
        uni.switchTab({
          url: '/pages/index/index'
        })
      }, 1500)
      return
    }
    
    // 从本地存储获取用户信息
    const cachedUserInfo = uni.getStorageSync('userInfo')
    if (cachedUserInfo) {
      userInfo.value = {
        _id: cachedUserInfo._id,
        nickname: cachedUserInfo.nickname,
        avatar: cachedUserInfo.avatar,
        openid: openid
      }
    } else {
      // 如果本地没有，从服务器获取
      const res = await userObj.getUserInfo(openid)
      if (res.errCode === 0) {
        userInfo.value = res.data
        uni.setStorageSync('userInfo', res.data)
      }
    }
  } catch (error) {
    console.error('初始化用户信息失败:', error)
    uni.showToast({
      title: '获取用户信息失败',
      icon: 'error'
    })
  }
}

// 初始化默认成员（自己）
function initDefaultMember() {
  if (userInfo.value) {
    memberList.value = [{
      key: 'creator_' + Date.now(),
      userId: userInfo.value._id,
      nickname: userInfo.value.nickname || '我',
      avatar: userInfo.value.avatar || '',
      isCreator: true
    }]
  }
}

// 显示添加成员弹窗
function showAddMemberDialog() {
  if (memberList.value.length >= 50) {
    uni.showToast({
      title: '最多添加50个成员',
      icon: 'none'
    })
    return
  }
  
  uni.showModal({
    title: '添加成员',
    content: '',
    editable: true,
    placeholderText: '请输入成员昵称',
    confirmText: '添加',
    cancelText: '取消',
    success: (res) => {
      if (res.confirm) {
        const nickname = res.content.trim()
        if (!nickname) {
          uni.showToast({
            title: '请输入成员昵称',
            icon: 'none'
          })
          return
        }
        
        if (nickname.length > 20) {
          uni.showToast({
            title: '昵称不能超过20个字符',
            icon: 'none'
          })
          return
        }
        
        // 检查是否重复
        const isDuplicate = memberList.value.some(member => 
          member.nickname === nickname
        )
        
        if (isDuplicate) {
          uni.showToast({
            title: '成员昵称不能重复',
            icon: 'none'
          })
          return
        }
        
        // 添加新成员
        memberList.value.push({
          key: 'member_' + Date.now() + '_' + Math.random(),
          userId: '', // 未认领的成员还没有userId
          nickname: nickname,
          avatar: '', // 默认头像
          isCreator: false
        })
        
        uni.showToast({
          title: '添加成功',
          icon: 'success'
        })
      }
    }
  })
}

// 关闭添加成员弹窗
function closeAddMemberDialog() {
  addMemberPopup.value.close()
}

// 添加新成员
function addNewMember(nickname) {
  if (!nickname || !nickname.trim()) {
    uni.showToast({
      title: '请输入成员昵称',
      icon: 'none'
    })
    return
  }
  
  const trimmedNickname = nickname.trim()
  if (trimmedNickname.length > 20) {
    uni.showToast({
      title: '昵称不能超过20个字符',
      icon: 'none'
    })
    return
  }
  
  // 检查是否重复
  const isDuplicate = memberList.value.some(member => 
    member.nickname === trimmedNickname || 
    (member.nickname === '我' && trimmedNickname === '我')
  )
  
  if (isDuplicate) {
    uni.showToast({
      title: '成员昵称不能重复',
      icon: 'none'
    })
    return
  }
  
  // 添加新成员
  memberList.value.push({
    key: 'member_' + Date.now() + '_' + Math.random(),
    userId: '', // 未认领的成员还没有userId
    nickname: trimmedNickname,
    avatar: '', // 默认头像
    isCreator: false
  })
  
  addMemberPopup.value.close()
  uni.showToast({
    title: '添加成功',
    icon: 'success'
  })
}

// 删除成员
function removeMember(index) {
  // 不能删除自己（创建者）
  if (memberList.value[index].isCreator) {
    uni.showToast({
      title: '不能删除创建者',
      icon: 'none'
    })
    return
  }
  
  uni.showModal({
    title: '确认删除',
    content: `确定要删除成员"${memberList.value[index].nickname}"吗？`,
    confirmColor: '#ff6b6b',
    success: (res) => {
      if (res.confirm) {
        memberList.value.splice(index, 1)
        uni.showToast({
          title: '删除成功',
          icon: 'success'
        })
      }
    }
  })
}

// 验证表单
function validateForm() {
  // 这里可以添加其他验证逻辑
}

// 创建活动
async function createActivity() {
  if (!canCreate.value) {
    uni.showToast({
      title: '请填写完整信息',
      icon: 'none'
    })
    return
  }
  
  if (!userInfo.value || !userInfo.value._id) {
    uni.showToast({
      title: '用户信息异常，请重新登录',
      icon: 'error'
    })
    return
  }
  
  // 准备预设成员数据
  const presetMembers = memberList.value.map(member => ({
    userId: member.userId || '', // 未认领的成员暂时没有userId
    nickname: member.nickname,
    avatar: member.avatar || ''
  }))
  
  // 开始创建
  loading.value = true
  uni.showLoading({ 
    title: '创建中...',
    mask: true 
  })
  
  try {
    const params = {
      name: activityName.value.trim(),
      creatorId: userInfo.value._id,
      presetMembers: presetMembers
    }
    
    const res = await activityObj.createActivity(params)
    
    if (res.errCode === 0) {
      uni.showToast({
        title: '创建成功',
        icon: 'success'
      })
      
      // 创建成功后跳转到活动页面
      setTimeout(() => {
        uni.redirectTo({
          url: `/pages/activity/activity?id=${res.data.activityId}`
        })
      }, 1500)
      
    } else {
      throw new Error(res.errMsg)
    }
  } catch (error) {
    console.error('创建活动失败:', error)
    uni.showToast({
      title: '创建失败：' + error.message,
      icon: 'error',
      duration: 3000
    })
  } finally {
    loading.value = false
    uni.hideLoading()
  }
}

</script>

<style scoped>
.container {
  height: 100vh;
  background-color: #f5f5f5;
  display: flex;
  flex-direction: column;
}

/* 内容区域 */
.content {
  flex: 1;
  padding: 30rpx;
  width: 100%;
  box-sizing: border-box; /* 添加这个 */
}

/* 表单区块 */
.form-section {
  background-color: white;
  border-radius: 20rpx;
  padding: 30rpx;
  margin-bottom: 30rpx;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.05);
}

.section-title {
  font-size: 32rpx;
  color: #333;
  font-weight: bold;
  margin-bottom: 30rpx;
}

.section-header {
  margin-bottom: 30rpx;
}

.section-subtitle {
  display: block;
  font-size: 24rpx;
  color: #999;
  margin-top: 10rpx;
}

/* 表单项目 */
.form-item {
  position: relative;
  margin-bottom: 40rpx;
}

.form-label {
  display: flex;
  align-items: center;
  margin-bottom: 20rpx;
}

.label-text {
  font-size: 28rpx;
  color: #333;
  font-weight: 500;
}

.required {
  color: #ff6b6b;
  margin-left: 8rpx;
}

.form-input {
  width: 100%;
  height: 88rpx;
  background-color: #f8f8f8;
  border-radius: 12rpx;
  padding: 0 30rpx;
  font-size: 28rpx;
  color: #333;
  box-sizing: border-box;
}

.input-placeholder {
  font-size: 28rpx;
  color: #ccc;
}

.input-count {
  position: absolute;
  right: 20rpx;
  bottom: 20rpx;
  font-size: 24rpx;
  color: #999;
}

/* 成员列表 */
.members-list {
  margin-bottom: 30rpx;
}

.member-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 25rpx 0;
  border-bottom: 1rpx solid #f0f0f0;
}

.member-item.creator {
  background-color: #f9f9ff;
  margin: 0 -30rpx;
  padding: 25rpx 30rpx;
}

.member-info {
  display: flex;
  align-items: center;
  flex: 1;
}

.member-avatar {
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
  margin-right: 20rpx;
  background-color: #f0f0f0;
}

.member-avatar-placeholder {
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
  background-color: #667eea;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 20rpx;
}

.member-details {
  flex: 1;
}

.member-nickname {
  display: block;
  font-size: 28rpx;
  color: #333;
  margin-bottom: 8rpx;
}

.member-role {
  font-size: 22rpx;
  color: #999;
}

.member-role.creator {
  color: #667eea;
}

.member-action {
  padding: 16rpx;
  opacity: 0.7;
}

.member-action:active {
  opacity: 1;
}

/* 添加成员按钮 */
.add-member-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 88rpx;
  background-color: #f8f8f8;
  border: 2rpx dashed #ddd;
  border-radius: 12rpx;
  margin-bottom: 30rpx;
}

.add-member-btn:active {
  background-color: #f0f0f0;
}

.add-text {
  font-size: 28rpx;
  color: #667eea;
  margin-left: 10rpx;
}

/* 成员统计 */
.member-stats {
  text-align: center;
  padding-top: 20rpx;
  border-top: 1rpx solid #f0f0f0;
}

.stats-text {
  font-size: 24rpx;
  color: #999;
}

/* 底部提示 */
.bottom-tips {
  display: flex;
  align-items: flex-start;
  background-color: #f9f9ff;
  border-radius: 12rpx;
  padding: 25rpx;
  margin-top: 20rpx;
}

.tips-text {
  flex: 1;
  font-size: 24rpx;
  color: #666;
  margin-left: 15rpx;
  line-height: 1.4;
}

/* 底部操作栏 */
.bottom-bar {
  padding: 20rpx 30rpx 40rpx;
  background-color: white;
  border-top: 1rpx solid #f0f0f0;
  flex-shrink: 0;
}

.create-btn {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-radius: 12rpx;
  height: 88rpx;
  line-height: 88rpx;
  font-size: 32rpx;
  font-weight: bold;
  width: 100%;
}

.create-btn::after {
  border: none;
}

.create-btn.disabled {
  background: #ccc;
  color: #999;
}
</style>