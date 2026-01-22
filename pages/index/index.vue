<!-- pages/index/index.vue -->
<template>
  <view class="container">
    <!-- 用户信息栏 -->
    <view v-if="isLogin && hasCompleteInfo" class="user-header">
      <view class="user-info" @click="toUserInfo">
        <image 
          v-if="userInfo.avatar" 
          :src="userInfo.avatar" 
          class="avatar" 
          mode="aspectFill"
          @error="onImageError"
        ></image>
        <view v-else class="avatar-placeholder">
          <uni-icons type="person" size="30" color="#fff"></uni-icons>
        </view>
        <text class="nickname">{{ userInfo.nickname || '未设置昵称' }}</text>
        <uni-icons type="forward" size="16" color="#999"></uni-icons>
      </view>
    </view>
    
    <!-- 登录提示 -->
    <view v-if="!isLogin" class="login-prompt">
      <view class="login-content">
        <text class="login-title">AA制记账</text>
        <text class="login-subtitle">轻松分摊，透明消费</text>
        <button class="login-btn" @click="manualLogin">
          <uni-icons type="weixin" size="20" color="#fff"></uni-icons>
          微信登录
        </button>
      </view>
    </view>
    
    <!-- 信息完善页面 -->
    <view v-if="isLogin && !hasCompleteInfo" class="complete-info-container">
      <view class="complete-header">
        <text class="complete-title">完善个人信息</text>
        <text class="complete-subtitle">请设置您的昵称和头像</text>
      </view>
      
      <view class="form-content">
        <!-- 头像区域 -->
        <view class="avatar-section">
          <text class="section-label">头像</text>
          
          <!-- 微信小程序环境使用chooseAvatar -->
          <button 
            v-if="isWeixinMP"
            class="avatar-btn-weixin"
            open-type="chooseAvatar"
            @chooseavatar="onChooseAvatar"
          >
            <view class="avatar-upload-area">
              <image 
                v-if="tempAvatar" 
                :src="tempAvatar" 
                class="avatar-preview"
                mode="aspectFill"
              ></image>
              <view v-else class="avatar-placeholder-large">
                <uni-icons type="person" size="50" color="#999"></uni-icons>
                <text class="avatar-hint">选择头像</text>
              </view>
            </view>
          </button>
          
          <!-- 非微信环境使用普通上传 -->
          <view 
            v-else 
            class="avatar-upload-area" 
            @click="chooseAvatar"
          >
            <image 
              v-if="tempAvatar" 
              :src="tempAvatar" 
              class="avatar-preview"
              mode="aspectFill"
            ></image>
            <view v-else class="avatar-placeholder-large">
              <uni-icons type="person" size="50" color="#999"></uni-icons>
              <text class="avatar-hint">点击上传</text>
            </view>
            <uni-icons type="camera" size="20" class="camera-icon"></uni-icons>
          </view>
          
          <view v-if="!isWeixinMP" class="not-weixin-tip">
            <text>手动上传头像</text>
          </view>
        </view>
        
        <!-- 昵称区域 -->
        <view class="nickname-section">
          <text class="section-label">昵称</text>
          
          <!-- 微信小程序环境使用type="nickname" -->
          <input 
            v-if="isWeixinMP"
            v-model="tempNickname"
            class="nickname-input"
            type="nickname"
            placeholder="请输入昵称"
            maxlength="20"
            placeholder-class="placeholder"
            @blur="onNicknameBlur"
            @input="onNicknameInput"
          />
          
          <!-- 非微信环境使用普通input -->
          <input 
            v-else
            v-model="tempNickname"
            class="nickname-input"
            placeholder="请输入昵称"
            maxlength="20"
            placeholder-class="placeholder"
            @input="onNicknameInput"
          />
          
          <text class="count-text">{{ tempNickname.length }}/20</text>
        </view>
        
        <!-- 提交按钮 -->
        <button 
          class="submit-btn" 
          :disabled="!canSubmit || submitting"
          @click="submitUserInfo"
        >
          <uni-load-more v-if="submitting" status="loading" size="18"></uni-load-more>
          <text v-else>完成设置，开始使用</text>
        </button>
      </view>
    </view>
    
    <!-- 活动列表区域 -->
    <view v-if="isLogin && hasCompleteInfo" class="activity-container">
      <!-- 筛选和搜索 -->
      <view class="filter-bar">
        <scroll-view class="filter-scroll" scroll-x>
          <view class="filter-list">
            <view 
              v-for="item in filterOptions" 
              :key="item.value"
              class="filter-item"
              :class="{ active: currentFilter === item.value }"
              @click="changeFilter(item.value)"
            >
              {{ item.label }}
            </view>
          </view>
        </scroll-view>
        
        <view class="search-box">
          <uni-icons type="search" size="18" color="#999"></uni-icons>
          <input 
            v-model="searchKeyword"
            class="search-input"
            placeholder="搜索活动名称"
            placeholder-class="search-placeholder"
            @blur="loadActivities(true)"
          />
          <uni-icons 
            v-if="searchKeyword" 
            type="clear" 
            size="18" 
            color="#999"
            @click="clearSearch"
          ></uni-icons>
        </view>
      </view>
      
      <!-- 活动列表 -->
      <scroll-view 
        class="activity-list"
        scroll-y
        refresher-enabled
        :refresher-triggered="refreshing"
        @refresherrefresh="loadActivities(true)"
        @scrolltolower="loadMore"
      >
        <!-- 进行中的活动 -->
        <view v-if="ongoingList.length > 0" class="activity-section">
          <view class="section-header">
            <text class="section-title">进行中</text>
            <text class="section-count">{{ ongoingList.length }}个活动</text>
          </view>
          
          <view class="activity-cards">
            <view 
              v-for="activity in ongoingList" 
              :key="activity._id"
              class="activity-card ongoing"
              @click="toActivityDetail(activity)"
              @longpress="showActionSheet(activity)"
            >
              <view class="card-header">
                <text class="activity-name">{{ activity.name }}</text>
                <view class="activity-status">
                  <uni-icons type="circle-filled" size="10" color="#07c160"></uni-icons>
                  <text class="status-text">进行中</text>
                </view>
              </view>
              
              <view class="card-content">
                <view class="activity-stat">
                  <view class="stat-item">
                    <uni-icons type="person" size="16" color="#666"></uni-icons>
                    <text class="stat-text">{{ activity.memberCount }}人</text>
                  </view>
                  <view class="stat-item">
                    <uni-icons type="list" size="16" color="#666"></uni-icons>
                    <text class="stat-text">{{ activity.projectCount }}个项目</text>
                  </view>
                </view>
                
                <view class="activity-amount">
                  <text class="amount-label">已花费</text>
                  <text class="amount-value">¥{{ formatAmount(activity.totalAmount) }}</text>
                </view>
              </view>
              
              <view class="card-footer">
                <text class="create-time">{{ formatTime(activity.createdAt) }}创建</text>
                <text v-if="activity.creatorId === userInfo._id" class="creator-tag">我创建的</text>
              </view>
            </view>
          </view>
        </view>
        
        <!-- 已结束的活动 -->
        <view v-if="endedList.length > 0" class="activity-section">
          <view class="section-header">
            <text class="section-title">已结束</text>
            <text class="section-count">{{ endedList.length }}个活动</text>
          </view>
          
          <view class="activity-cards">
            <view 
              v-for="activity in endedList" 
              :key="activity._id"
              class="activity-card ended"
              @click="toActivityDetail(activity)"
            >
              <view class="card-header">
                <text class="activity-name">{{ activity.name }}</text>
                <view class="activity-status">
                  <uni-icons type="checkmarkempty" size="10" color="#999"></uni-icons>
                  <text class="status-text">已结束</text>
                </view>
              </view>
              
              <view class="card-content">
                <view class="activity-stat">
                  <view class="stat-item">
                    <uni-icons type="person" size="16" color="#666"></uni-icons>
                    <text class="stat-text">{{ activity.memberCount }}人参与</text>
                  </view>
                  <view v-if="activity.endTime" class="stat-item">
                    <uni-icons type="calendar" size="16" color="#666"></uni-icons>
                    <text class="stat-text">{{ formatDate(activity.endTime) }}</text>
                  </view>
                </view>
                
                <view class="activity-amount">
                  <text class="amount-label">总花费</text>
                  <text class="amount-value">¥{{ formatAmount(activity.totalAmount) }}</text>
                </view>
              </view>
              
              <view class="card-footer">
                <text class="end-time">{{ formatTime(activity.updatedAt) }}结束</text>
                <view class="card-actions">
                  <text 
                    v-if="activity.creatorId === userInfo._id" 
                    class="creator-tag"
                  >我创建的</text>
                  <view 
                    class="delete-btn" 
                    @click.stop="showDeleteConfirm(activity)"
                  >
                    <uni-icons type="trash" size="16" color="#ff6b6b"></uni-icons>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </view>
        
        <!-- 空状态 -->
        <view v-if="!refreshing && ongoingList.length === 0 && endedList.length === 0" class="empty-state">
          <text class="empty-text">暂无活动</text>
          <text class="empty-subtext">点击下方按钮创建第一个活动吧</text>
        </view>
        
        <!-- 加载更多 -->
        <view v-if="loadingMore" class="load-more">
          <uni-load-more status="loading"></uni-load-more>
        </view>
        
        <!-- 列表底部安全区域 -->
        <view class="list-bottom"></view>
      </scroll-view>
    </view>
    
    <!-- 新建活动按钮 -->
    <view v-if="isLogin && hasCompleteInfo" class="create-button" @click="createActivity">
      <uni-icons type="plusempty" size="24" color="#fff"></uni-icons>
      <text class="create-text">新建活动</text>
    </view>
    
    <!-- 删除确认弹窗 -->
    <uni-popup ref="deletePopup" type="dialog">
      <uni-popup-dialog 
        type="warn"
        title="删除活动"
        :content="`确定要删除活动“${deleteActivity?.name}”吗？删除后您将无法查看该活动，其他参与者不受影响。`"
        confirmText="删除"
        cancelText="取消"
        @confirm="confirmDelete"
        @close="cancelDelete"
      ></uni-popup-dialog>
    </uni-popup>
    
    <!-- 长按操作菜单 -->
    <uni-popup ref="actionSheetPopup" type="bottom">
      <view class="action-sheet">
        <view class="action-item" @click="handleAction('view')">
          <uni-icons type="eye" size="18" color="#666"></uni-icons>
          <text>查看详情</text>
        </view>
        <view class="action-item" @click="handleAction('invite')">
          <uni-icons type="paperplane" size="18" color="#666"></uni-icons>
          <text>邀请好友</text>
        </view>
        <view v-if="selectedActivity?.creatorId === userInfo._id" class="action-item" @click="handleAction('edit')">
          <uni-icons type="compose" size="18" color="#666"></uni-icons>
          <text>编辑活动</text>
        </view>
        <view class="action-item danger" @click="handleAction('delete')">
          <uni-icons type="trash" size="18" color="#ff6b6b"></uni-icons>
          <text>删除活动</text>
        </view>
        <view class="action-cancel" @click="closeActionSheet">
          取消
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { onShow, onLoad, onUnload } from '@dcloudio/uni-app'

// 导入云对象
const activityObj = uniCloud.importObject('activity')
const userObj = uniCloud.importObject('login')

// 响应式数据
const isLogin = ref(false)
const hasCompleteInfo = ref(false)
const userInfo = ref({
  _id: '',
  nickname: '',
  avatar: '',
  openid: ''
})

// 信息完善相关
const tempNickname = ref('')
const tempAvatar = ref('')
const submitting = ref(false)

// 判断是否为微信小程序环境
const isWeixinMP = ref(false)

// 活动列表相关
const ongoingList = ref([])
const endedList = ref([])
const loadingMore = ref(false)
const refreshing = ref(false)
const currentPage = ref(1)
const hasMore = ref(true)

// 筛选和搜索
const currentFilter = ref('all')
const searchKeyword = ref('')
const filterOptions = [
  { label: '全部', value: 'all' },
  { label: '我创建的', value: 'created' },
  { label: '我参与的', value: 'joined' }
]

// 删除相关
const deleteActivity = ref(null)
const deletePopup = ref(null)
const actionSheetPopup = ref(null)
const selectedActivity = ref(null)

// 计算属性
const canSubmit = computed(() => {
  return tempNickname.value.trim().length > 0 && tempAvatar.value
})

// 初始化
onMounted(() => {
  // 判断是否在微信小程序环境
  const systemInfo = uni.getSystemInfoSync()
  isWeixinMP.value = systemInfo.platform === 'ios' || systemInfo.platform === 'android'
  
  initLogin()
})

onShow(() => {
  if (isLogin.value && hasCompleteInfo.value) {
    loadActivities(true)
  }
})

onLoad(() => {
  uni.$on('userInfoUpdated', handleUserInfoUpdated)
})

onUnload(() => {
  uni.$off('userInfoUpdated', handleUserInfoUpdated)
})

function handleUserInfoUpdated(newInfo) {
  if (newInfo && userInfo.value._id) {
    userInfo.value.nickname = newInfo.nickname || userInfo.value.nickname
    userInfo.value.avatar = newInfo.avatar || userInfo.value.avatar
    uni.setStorageSync('userInfo', userInfo.value)
  }
}

// 初始化登录
async function initLogin() {
  const cachedOpenid = uni.getStorageSync('openid')
  const cachedUserInfo = uni.getStorageSync('userInfo')
  
  if (cachedOpenid && cachedUserInfo) {
    try {
      const res = await userObj.getUserInfo(cachedOpenid)
      if (res.errCode === 0) {
        userInfo.value = {
          _id: res.data._id,
          nickname: res.data.nickname,
          avatar: res.data.avatar,
          openid: cachedOpenid
        }
        
        isLogin.value = true
        hasCompleteInfo.value = !res.data.needCompleteInfo
        
        if (hasCompleteInfo.value) {
          loadActivities(true)
        } else {
          tempNickname.value = userInfo.value.nickname || ''
          tempAvatar.value = userInfo.value.avatar || ''
        }
      } else {
        clearUserCache()
      }
    } catch {
      clearUserCache()
    }
  }
}

// 手动登录
async function manualLogin() {
  uni.showLoading({ title: '登录中...' })
  
  try {
    const loginRes = await new Promise((resolve, reject) => {
      uni.login({
        provider: 'weixin',
        success: resolve,
        fail: reject
      })
    })
    
    const res = await userObj.loginApi(loginRes.code)
    
    if (res.errCode === 0) {
      const { userInfo: info, openid, hasCompleteInfo: completeInfo } = res.data
      
      userInfo.value = {
        _id: info._id,
        nickname: info.nickname,
        avatar: info.avatar,
        openid: openid
      }
      
      uni.setStorageSync('userInfo', userInfo.value)
      uni.setStorageSync('openid', openid)
      
      isLogin.value = true
      hasCompleteInfo.value = completeInfo
      
      if (completeInfo) {
        loadActivities(true)
        uni.showToast({ title: '欢迎回来！', icon: 'success', duration: 1500 })
      } else {
        tempNickname.value = userInfo.value.nickname || ''
        tempAvatar.value = userInfo.value.avatar || ''
      }
    }
  } catch {
    uni.showToast({ title: '登录失败，请重试', icon: 'error' })
  } finally {
    uni.hideLoading()
  }
}

// 微信头像选择事件
function onChooseAvatar(e) {
  const { avatarUrl } = e.detail
  tempAvatar.value = avatarUrl
  
  // 如果需要，可以立即上传到云存储
  // uploadAvatarToCloud(avatarUrl)
}

// 微信昵称输入事件
function onNicknameBlur(e) {
  tempNickname.value = e.detail.value.trim()
}

// 选择头像（非微信环境）
function chooseAvatar() {
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success: (res) => {
      tempAvatar.value = res.tempFilePaths[0]
    }
  })
}

// 昵称输入处理
function onNicknameInput(e) {
  const value = e.detail.value
  if (value.length > 20) {
    tempNickname.value = value.substring(0, 20)
  }
}

// 上传头像到云存储
async function uploadAvatarToCloud(filePath) {
  try {
    const uploadRes = await uniCloud.uploadFile({
      filePath,
      cloudPath: `avatars/${userInfo.value.openid}_${Date.now()}.jpg`
    })
    return uploadRes.fileID
  } catch (error) {
    console.error('上传头像失败:', error)
    uni.showToast({ title: '头像上传失败', icon: 'none' })
    return null
  }
}

// 提交用户信息
async function submitUserInfo() {
  if (!tempNickname.value.trim()) {
    uni.showToast({ title: '请输入昵称', icon: 'none' })
    return
  }
  
  if (!tempAvatar.value) {
    uni.showToast({ title: '请设置头像', icon: 'none' })
    return
  }
  
  submitting.value = true
  uni.showLoading({ title: '提交中...' })
  
  try {
    let avatarFileId = tempAvatar.value
    
    // 上传头像到云存储（如果不是云存储ID）
    if (!tempAvatar.value.startsWith('cloud://')) {
      const fileId = await uploadAvatarToCloud(tempAvatar.value)
      if (fileId) {
        avatarFileId = fileId
      }
    }
    
    // 更新用户信息
    const updateRes = await userObj.updateUserInfo(
      userInfo.value.openid,
      tempNickname.value.trim(),
      avatarFileId
    )
    
    if (updateRes.errCode === 0) {
      userInfo.value.nickname = updateRes.data.nickname
      userInfo.value.avatar = updateRes.data.avatar
      hasCompleteInfo.value = true
      
      uni.setStorageSync('userInfo', userInfo.value)
      uni.showToast({ title: '信息完善成功', icon: 'success', duration: 1500 })
      loadActivities(true)
    }
  } catch {
    uni.showToast({ title: '提交失败，请重试', icon: 'error' })
  } finally {
    submitting.value = false
    uni.hideLoading()
  }
}

const isLoading = ref(false)

// 加载活动列表
async function loadActivities(reset = false) {
	
  if (!hasCompleteInfo.value) {
    // 确保在提前返回时也重置刷新状态
    refreshing.value = false
    return
  }

  // 如果正在刷新中，不重复请求，但不阻止状态重置
  if (refreshing.value && !reset) return

  if (reset) {
    currentPage.value = 1
    refreshing.value = true
    ongoingList.value = []
    endedList.value = []
  } else {
    loadingMore.value = true
  }

  try {
    const params = {
      userId: userInfo.value._id,
      page: currentPage.value,
      pageSize: 10,
      filter: currentFilter.value,
      keyword: searchKeyword.value
    }

    const res = await activityObj.getActivityList(params)

    if (res.errCode === 0) {
      const { list } = res.data
	  if(currentPage.value == 1){
	    ongoingList.value = []
	    endedList.value = []
	  }
      list.forEach(item => {
        if (item.status === 1) {
          ongoingList.value.push(item)
        } else {
          endedList.value.push(item)
        }
      })

      hasMore.value = list.length === params.pageSize
      if (!reset) currentPage.value++
    }
  } catch {
    uni.showToast({ title: '加载失败', icon: 'error' })
  } finally {
    refreshing.value = false
    loadingMore.value = false
  }
}

// 加载更多
function loadMore() {
  if (loadingMore.value || !hasMore.value) return
  loadActivities()
}

// 切换筛选条件
function changeFilter(filter) {
  if (currentFilter.value === filter) return
  currentFilter.value = filter
  loadActivities(true)
}

// 清空搜索
function clearSearch() {
  searchKeyword.value = ''
  loadActivities(true)
}

// 前往活动详情
function toActivityDetail(activity) {
  const path = activity.status === 2 ? '/pages/activity-detail/activity-detail' : '/pages/activity/activity'
  uni.navigateTo({ url: `${path}?id=${activity._id}` })
}

// 显示操作菜单
function showActionSheet(activity) {
  selectedActivity.value = activity
  actionSheetPopup.value.open()
}

// 关闭操作菜单
function closeActionSheet() {
  actionSheetPopup.value.close()
}

// 处理操作菜单点击
function handleAction(action) {
  if (!selectedActivity.value) return
  
  switch(action) {
    case 'view':
      toActivityDetail(selectedActivity.value)
      break
    case 'invite':
      const inviteLink = `pages/join-activity/join-activity?activityId=${selectedActivity.value._id}`
      uni.setClipboardData({
        data: inviteLink,
        success: () => uni.showToast({ title: '链接已复制', icon: 'success' })
      })
      break
    case 'edit':
      uni.navigateTo({ url: `/pages/edit-activity/edit-activity?id=${selectedActivity.value._id}` })
      break
    case 'delete':
      showDeleteConfirm(selectedActivity.value)
      break
  }
  closeActionSheet()
}

// 显示删除确认弹窗
function showDeleteConfirm(activity) {
  deleteActivity.value = activity
  deletePopup.value.open()
}

// 确认删除
async function confirmDelete() {
  if (!deleteActivity.value) return
  
  uni.showLoading({ title: '删除中...' })
  
  try {
    const res = await activityObj.hideActivity({
      activityId: deleteActivity.value._id,
      userId: userInfo.value._id
    })
    
    if (res.errCode === 0) {
      uni.showToast({ title: '删除成功', icon: 'success' })
      
      if (deleteActivity.value.status === 1) {
        ongoingList.value = ongoingList.value.filter(item => item._id !== deleteActivity.value._id)
      } else {
        endedList.value = endedList.value.filter(item => item._id !== deleteActivity.value._id)
      }
    }
  } catch {
    uni.showToast({ title: '删除失败', icon: 'error' })
  } finally {
    uni.hideLoading()
    deleteActivity.value = null
    deletePopup.value.close()
  }
}

// 取消删除
function cancelDelete() {
  deleteActivity.value = null
  deletePopup.value.close()
}

// 创建新活动
function createActivity() {
  uni.navigateTo({ url: '/pages/create-activity/create-activity' })
}

// 前往用户信息页
function toUserInfo() {
  uni.navigateTo({ url: '/pages/user-info/user-info' })
}

// 清除用户缓存
function clearUserCache() {
  uni.removeStorageSync('openid')
  uni.removeStorageSync('userInfo')
  isLogin.value = false
  hasCompleteInfo.value = false
  userInfo.value = { _id: '', nickname: '', avatar: '', openid: '' }
}

// 图片加载失败处理
async function onImageError() {
  const openid = uni.getStorageSync('openid')
  if (openid && userInfo.value._id) {
    try {
      const res = await userObj.getUserInfo(openid)
      if (res.errCode === 0 && res.data.avatar) {
        userInfo.value.avatar = res.data.avatar
        uni.setStorageSync('userInfo', userInfo.value)
      }
    } catch {}
  }
}

// 格式化金额
function formatAmount(amount) {
  return amount ? parseFloat(amount).toFixed(2) : '0.00'
}

// 格式化日期
function formatDate(timestamp) {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

// 格式化时间
function formatTime(timestamp) {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  const now = new Date()
  const diff = now - date
  
  if (diff < 24 * 60 * 60 * 1000) {
    return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`
  } else if (date.getFullYear() === now.getFullYear()) {
    return `${date.getMonth() + 1}-${date.getDate()}`
  } else {
    return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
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

/* 用户信息栏 */
.user-header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 60rpx 40rpx 40rpx;
}

.user-info {
  display: flex;
  align-items: center;
  padding: 20rpx 0;
}

.avatar {
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
  margin-right: 20rpx;
  border: 2rpx solid white;
}

.avatar-placeholder {
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
  background-color: rgba(255, 255, 255, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 20rpx;
}

.nickname {
  flex: 1;
  font-size: 32rpx;
  color: white;
  font-weight: bold;
}

/* 登录提示 */
.login-prompt {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #f5f5f5;
}

.login-content {
  text-align: center;
  width: 100%;
  padding: 0 60rpx;
}

.login-title {
  display: block;
  font-size: 48rpx;
  color: #333;
  font-weight: bold;
  margin-bottom: 20rpx;
}

.login-subtitle {
  display: block;
  font-size: 28rpx;
  color: #666;
  margin-bottom: 60rpx;
}

.login-btn {
  background: #07c160;
  color: white;
  border-radius: 50rpx;
  height: 88rpx;
  line-height: 88rpx;
  font-size: 32rpx;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  margin: 0 auto;
}

.login-btn::after {
  border: none;
}

/* 信息完善页面 */
.complete-info-container {
  flex: 1;
  background-color: #f5f5f5;
  display: flex;
  flex-direction: column;
}

.complete-header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 60rpx 40rpx 40rpx;
  color: white;
}

.complete-title {
  display: block;
  font-size: 40rpx;
  font-weight: bold;
  margin-bottom: 10rpx;
}

.complete-subtitle {
  display: block;
  font-size: 28rpx;
  opacity: 0.9;
}

.form-content {
  flex: 1;
  background-color: white;
  border-radius: 40rpx 40rpx 0 0;
  margin-top: -30rpx;
  padding: 50rpx 40rpx 40rpx;
}

.avatar-section,
.nickname-section {
  margin-bottom: 50rpx;
}

.section-label {
  display: block;
  font-size: 32rpx;
  color: #333;
  font-weight: 500;
  margin-bottom: 25rpx;
}

/* 微信头像按钮样式 */
.avatar-btn-weixin {
  background: none;
  border: none;
  padding: 0;
  margin: 0;
  width: 150rpx;
  height: 150rpx;
  border-radius: 50%;
  overflow: hidden;
  position: relative;
  display: block;
  margin: 0 auto;
}

.avatar-btn-weixin::after {
  border: none;
}

.avatar-upload-area {
  width: 150rpx;
  height: 150rpx;
  border-radius: 50%;
  background-color: #f5f5f5;
  position: relative;
  overflow: hidden;
  border: 3rpx dashed #ddd;
  margin: 0 auto;
}

.avatar-preview {
  width: 100%;
  height: 100%;
}

.avatar-placeholder-large {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #999;
}

.avatar-hint {
  font-size: 24rpx;
  margin-top: 10rpx;
}

.camera-icon {
  position: absolute;
  bottom: 15rpx;
  right: 15rpx;
  background-color: white;
  border-radius: 50%;
  padding: 10rpx;
  box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.1);
}

.not-weixin-tip {
  text-align: center;
  color: #999;
  font-size: 24rpx;
  margin-top: 10rpx;
}

.nickname-input {
  height: 90rpx;
  background-color: #f5f5f5;
  border-radius: 15rpx;
  padding: 0 30rpx;
  font-size: 30rpx;
  color: #333;
  width: 100%;
  box-sizing: border-box;
}

.placeholder {
  color: #ccc;
  font-size: 30rpx;
}

.count-text {
  display: block;
  text-align: right;
  font-size: 24rpx;
  color: #999;
  margin-top: 10rpx;
}

.submit-btn {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-radius: 15rpx;
  height: 100rpx;
  line-height: 100rpx;
  font-size: 34rpx;
  width: 100%;
  margin-top: 60rpx;
  font-weight: bold;
}

.submit-btn[disabled] {
  opacity: 0.6;
}

.submit-btn::after {
  border: none;
}

/* 活动容器 */
.activity-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  background-color: #f5f5f5;
}

/* 筛选栏 */
.filter-bar {
  background-color: white;
  padding: 20rpx 30rpx;
  border-bottom: 1rpx solid #f0f0f0;
}

.filter-scroll {
  white-space: nowrap;
  margin-bottom: 20rpx;
}

.filter-list {
  display: inline-flex;
  gap: 20rpx;
}

.filter-item {
  padding: 12rpx 30rpx;
  background-color: #f5f5f5;
  border-radius: 30rpx;
  font-size: 26rpx;
  color: #666;
  flex-shrink: 0;
}

.filter-item.active {
  background-color: #667eea;
  color: white;
}

.search-box {
  display: flex;
  align-items: center;
  background-color: #f5f5f5;
  border-radius: 30rpx;
  padding: 15rpx 25rpx;
}

.search-input {
  flex: 1;
  font-size: 28rpx;
  margin-left: 15rpx;
  color: #333;
}

.search-placeholder {
  color: #999;
  font-size: 28rpx;
}

/* 活动列表 */
.activity-list {
  flex: 1;
}

.activity-section {
  margin: 20rpx;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
}

.section-title {
  font-size: 32rpx;
  color: #333;
  font-weight: bold;
}

.section-count {
  font-size: 24rpx;
  color: #999;
}

/* 活动卡片 */
.activity-cards {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.activity-card {
  background-color: white;
  border-radius: 16rpx;
  padding: 30rpx;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.05);
}

.activity-card.ongoing {
  border-left: 8rpx solid #07c160;
}

.activity-card.ended {
  border-left: 8rpx solid #999;
  opacity: 0.9;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 25rpx;
}

.activity-name {
  font-size: 32rpx;
  color: #333;
  font-weight: bold;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.activity-status {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-left: 20rpx;
}

.status-text {
  font-size: 22rpx;
  color: #07c160;
}

.activity-card.ended .status-text {
  color: #999;
}

.card-content {
  margin-bottom: 25rpx;
}

.activity-stat {
  display: flex;
  align-items: center;
  gap: 30rpx;
  margin-bottom: 20rpx;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.stat-text {
  font-size: 24rpx;
  color: #666;
}

.activity-amount {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.amount-label {
  font-size: 24rpx;
  color: #999;
}

.amount-value {
  font-size: 36rpx;
  color: #ff6b6b;
  font-weight: bold;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 20rpx;
  border-top: 1rpx solid #f0f0f0;
}

.create-time,
.end-time {
  font-size: 22rpx;
  color: #999;
}

.creator-tag {
  font-size: 22rpx;
  color: #667eea;
  background-color: #f0f3ff;
  padding: 4rpx 12rpx;
  border-radius: 12rpx;
}

.card-actions {
  display: flex;
  align-items: center;
  gap: 20rpx;
}

.delete-btn {
  padding: 8rpx;
  opacity: 0.7;
}

.delete-btn:active {
  opacity: 1;
}

/* 空状态 */
.empty-state {
  text-align: center;
  padding: 100rpx 40rpx;
}

.empty-text {
  display: block;
  font-size: 32rpx;
  color: #999;
  margin-bottom: 15rpx;
}

.empty-subtext {
  display: block;
  font-size: 26rpx;
  color: #ccc;
}

/* 加载更多 */
.load-more {
  padding: 40rpx 0;
}

.list-bottom {
  height: 120rpx;
}

/* 新建活动按钮 */
.create-button {
  position: fixed;
  bottom: 40rpx;
  right: 40rpx;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-radius: 50rpx;
  padding: 20rpx 40rpx;
  display: flex;
  align-items: center;
  gap: 10rpx;
  box-shadow: 0 8rpx 30rpx rgba(102, 126, 234, 0.4);
  z-index: 1000;
}

.create-text {
  font-size: 28rpx;
  font-weight: bold;
}

/* 操作菜单 */
.action-sheet {
  background-color: white;
  border-radius: 30rpx 30rpx 0 0;
  padding: 30rpx 0 40rpx;
}

.action-item {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 30rpx 40rpx;
  font-size: 30rpx;
  color: #333;
  border-bottom: 1rpx solid #f0f0f0;
}

.action-item:active {
  background-color: #f5f5f5;
}

.action-item.danger {
  color: #ff6b6b;
}

.action-cancel {
  text-align: center;
  padding: 30rpx 40rpx;
  font-size: 30rpx;
  color: #333;
  background-color: #f5f5f5;
  margin: 20rpx 30rpx 0;
  border-radius: 15rpx;
}

.action-cancel:active {
  background-color: #e0e0e0;
}
</style>