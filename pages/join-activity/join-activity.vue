<!-- pages/join-activity/join-activity.vue -->
<template>
  <view class="container">
    <!-- 登录提示（未登录时显示） -->
    <view v-if="!isLogin" class="login-prompt">
      <view class="login-content">
        <text class="login-title">加入活动</text>
        <text class="login-subtitle">需要登录后才能加入活动</text>
        <button class="login-btn" @click="manualLogin">
          <uni-icons type="weixin" size="20" color="#fff"></uni-icons>
          微信登录
        </button>
      </view>
    </view>
    
    <!-- 信息完善页面（登录但未完善信息时显示） -->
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
          <text v-else>完成设置，加入活动</text>
        </button>
        
        <!-- 统一错误提示 -->
        <view v-if="errorMessage && !submitting" class="error-message">
          <uni-icons type="info" size="16" color="#ff6b6b"></uni-icons>
          <text>{{ errorMessage }}</text>
        </view>
      </view>
    </view>
    
    <!-- 活动加入页面（登录且信息完善时显示） -->
    <view v-if="isLogin && hasCompleteInfo" class="join-page">
      <!-- 活动信息 -->
      <view class="activity-header">
        <text class="title">{{ activityInfo.name || '活动' }}</text>
        <text class="status">{{ activityStatusText }}</text>
      </view>
      
      <!-- 活动已结束提示 -->
      <view v-if="activityEnded" class="warning">
        <uni-icons type="info" size="20" color="#ff6b6b"></uni-icons>
        <text>此活动已结束，无法加入</text>
      </view>
      
      <template v-else>
        <!-- 认领角色 -->
        <view class="section">
          <view class="section-header">
            <text class="section-title">认领你的角色</text>
            <text class="tip">选择一个尚未认领的预设角色</text>
          </view>
          
          <view v-if="loadingMembers" class="loading">
            <uni-load-more status="loading" content="加载成员中..."></uni-load-more>
          </view>
          
          <scroll-view v-else-if="claimableMembers.length > 0" class="member-list" scroll-y>
            <view 
              v-for="member in claimableMembers" 
              :key="member._id"
              class="member-item"
              :class="{ 
                'selected': selectedMemberId === member._id,
                'disabled': !isMemberClaimable(member)
              }"
              @click="selectMember(member)"
            >
              <view class="avatar">
                <image 
                  v-if="member.displayAvatar || member.presetAvatar || member.avatar" 
                  :src="member.displayAvatar || member.presetAvatar || member.avatar" 
                  class="img"
                  mode="aspectFill"
                ></image>
                <view v-else class="placeholder">
                  <uni-icons type="person" size="24" color="#fff"></uni-icons>
                </view>
              </view>
              
              <view class="info">
                <text class="name">
                  {{ member.displayNickname || member.nickname || member.presetNickname }}
                </text>
                <text class="status">
                  {{ getMemberStatusText(member) }}
                </text>
              </view>
              
              <view v-if="selectedMemberId === member._id" class="check">
                <uni-icons type="checkmark" size="20" color="#07c160"></uni-icons>
              </view>
            </view>
          </scroll-view>
          
          <view v-else class="empty">
            <uni-icons type="person" size="50" color="#ccc"></uni-icons>
            <text class="text">暂无可认领角色</text>
            <text class="tip">所有预设角色已被认领</text>
          </view>
        </view>
        
        <!-- 新成员选项 -->
        <view class="section new-member">
          <view class="header">
            <view class="checkbox-wrapper" @click="toggleNewMember">
              <view 
                class="checkbox"
                :class="{ 'checked': isNewMember }"
              >
                <uni-icons 
                  v-if="isNewMember" 
                  type="checkmark" 
                  size="16" 
                  color="#fff"
                ></uni-icons>
              </view>
              <text class="label">我是新成员</text>
            </view>
            
            <text class="tip">以新成员身份加入活动</text>
          </view>
          
          <view v-if="isNewMember" class="form">
            <view class="form-item">
              <text class="label">我的昵称</text>
              <input 
                v-model="newMemberNickname"
                class="input"
                placeholder="请输入昵称"
                placeholder-class="placeholder"
                maxlength="20"
                @input="onNewMemberNicknameInput"
              />
              <text v-if="newMemberNickname.length > 0" class="count">
                {{ newMemberNickname.length }}/20
              </text>
            </view>
          </view>
        </view>
        
        <!-- 统一错误提示 -->
        <view v-if="errorMessage" class="error-message">
          <uni-icons type="info" size="16" color="#ff6b6b"></uni-icons>
          <text>{{ errorMessage }}</text>
        </view>
        
        <!-- 加入按钮 -->
        <view class="bottom-bar">
          <button 
            class="join-btn"
            :class="{ 
              'disabled': !canJoin || activityEnded || joining,
              'loading': joining
            }"
            :disabled="!canJoin || activityEnded || joining"
            @click="joinActivity"
          >
            <uni-icons v-if="!joining" type="personadd" size="20" color="#fff"></uni-icons>
            <uni-load-more v-else status="loading" color="#fff"></uni-load-more>
            {{ joinButtonText }}
          </button>
        </view>
      </template>
      
      <!-- 返回按钮（活动结束时显示） -->
      <view v-if="activityEnded" class="bottom-bar">
        <button class="back-btn" @click="navigateBack">
          <uni-icons type="back" size="20" color="#333"></uni-icons>
          返回
        </button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'

const loginObj = uniCloud.importObject('login')
const activityObj = uniCloud.importObject('activity')
const memberObj = uniCloud.importObject('member')

// 响应式数据 - 与首页保持一致
const isLogin = ref(false)
const hasCompleteInfo = ref(false)
const userInfo = ref({
  _id: '',
  nickname: '',
  avatar: '',
  openid: ''
})

// 信息完善相关 - 与首页保持一致
const tempNickname = ref('')
const tempAvatar = ref('')
const submitting = ref(false)

// 判断是否为微信小程序环境
const isWeixinMP = ref(false)

// 活动加入相关
const loadingMembers = ref(false)
const joining = ref(false)
const activityId = ref('')
const activityInfo = ref({})
const claimableMembers = ref([])

const selectedMemberId = ref('')
const isNewMember = ref(false)
const newMemberNickname = ref('')

// 统一错误提示状态
const errorMessage = ref('')

// 计算属性
const canSubmit = computed(() => {
  return tempNickname.value.trim().length > 0 && tempAvatar.value
})

const activityEnded = computed(() => {
  return activityInfo.value.status === 2 || activityInfo.value.isSettled
})

const canJoin = computed(() => {
  if (activityEnded.value) return false
  return (selectedMemberId.value || isNewMember.value) && 
         (!isNewMember.value || newMemberNickname.value.trim())
})

const joinButtonText = computed(() => {
  if (joining.value) return '加入中...'
  if (activityEnded.value) return '活动已结束'
  
  if (selectedMemberId.value) {
    const member = claimableMembers.value.find(m => m._id === selectedMemberId.value)
    return `认领 ${member?.displayNickname || member?.nickname || member?.presetNickname || '角色'}`
  } else if (isNewMember.value) {
    return `以 ${newMemberNickname.value || '新成员'} 加入`
  }
  return '加入活动'
})

const activityStatusText = computed(() => {
  if (!activityInfo.value.status) return ''
  
  switch (activityInfo.value.status) {
    case 1: return '进行中'
    case 2: return '已结束'
    default: return ''
  }
})

// 生命周期
onMounted(() => {
  // 判断是否在微信小程序环境
  const systemInfo = uni.getSystemInfoSync()
  isWeixinMP.value = systemInfo.platform === 'ios' || systemInfo.platform === 'android'
})

onLoad((options) => {
  if (options.activityId) {
    activityId.value = options.activityId
    initLogin()
  } else {
    showError('活动ID不能为空', () => {
      setTimeout(() => uni.navigateBack(), 1500)
    })
  }
})

onShow(() => {
  if (isLogin.value && hasCompleteInfo.value && activityId.value) {
    loadActivityInfo()
  }
})

// 初始化登录 - 与首页保持一致
async function initLogin() {
  const cachedOpenid = uni.getStorageSync('openid')
  const cachedUserInfo = uni.getStorageSync('userInfo')
  
  if (cachedOpenid && cachedUserInfo) {
    try {
      const res = await loginObj.getUserInfo(cachedOpenid)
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
          // 自动填充昵称
          newMemberNickname.value = userInfo.value.nickname || ''
          loadActivityInfo()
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

// 手动登录 - 与首页保持一致
async function manualLogin() {
  uni.showLoading({ title: '登录中...' })
  
  try {
    const loginRes = await new Promise((resolve, reject) => {
      uni.login({
        provider: 'weixin',
        success: resolve,
        fail: () => reject(new Error('微信登录失败'))
      })
    })
    
    const res = await loginObj.loginApi(loginRes.code)
    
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
        // 自动填充昵称
        newMemberNickname.value = userInfo.value.nickname || ''
        loadActivityInfo()
        uni.showToast({ title: '欢迎回来！', icon: 'success', duration: 1500 })
      } else {
        tempNickname.value = userInfo.value.nickname || ''
        tempAvatar.value = userInfo.value.avatar || ''
      }
    } else {
      throw new Error(res.errMsg || '登录失败')
    }
  } catch (error) {
    showError(error.message)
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
    },
    fail: () => {
      showError('选择头像失败，请重试')
    }
  })
}

// 昵称输入处理
function onNicknameInput(e) {
  const value = e.detail.value
  if (value.length > 20) {
    tempNickname.value = value.substring(0, 20)
  }
  errorMessage.value = ''
}

function onNewMemberNicknameInput(e) {
  const value = e.detail.value
  if (value.length > 20) {
    newMemberNickname.value = value.substring(0, 20)
  }
  errorMessage.value = ''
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
    showError('请输入昵称')
    return
  }
  
  if (!tempAvatar.value) {
    showError('请设置头像')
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
    const updateRes = await loginObj.updateUserInfo(
      userInfo.value.openid,
      tempNickname.value.trim(),
      avatarFileId
    )
    
    if (updateRes.errCode === 0) {
      userInfo.value.nickname = updateRes.data.nickname
      userInfo.value.avatar = updateRes.data.avatar
      hasCompleteInfo.value = true
      
      // 自动填充昵称
      newMemberNickname.value = userInfo.value.nickname
      
      uni.setStorageSync('userInfo', userInfo.value)
      uni.showToast({ title: '信息完善成功', icon: 'success', duration: 1500 })
      
      setTimeout(() => {
        loadActivityInfo()
      }, 1500)
    } else {
      throw new Error(updateRes.errMsg || '提交失败')
    }
  } catch (error) {
    showError(error.message)
  } finally {
    submitting.value = false
    uni.hideLoading()
  }
}

// 清除用户缓存 - 与首页保持一致
function clearUserCache() {
  uni.removeStorageSync('openid')
  uni.removeStorageSync('userInfo')
  isLogin.value = false
  hasCompleteInfo.value = false
  userInfo.value = { _id: '', nickname: '', avatar: '', openid: '' }
}

// 加载活动信息
async function loadActivityInfo() {
  try {
    const activityRes = await activityObj.getActivityBasicInfo({
      activityId: activityId.value
    })
    
    if (activityRes.errCode === 0) {
      activityInfo.value = activityRes.data
      
      if (activityEnded.value) {
        // 活动已结束，显示提示但不弹窗
        return
      }
      
      await loadClaimableMembers()
    } else {
      throw new Error(activityRes.errMsg || '活动加载失败')
    }
  } catch (error) {
    showError(error.message, () => {
      setTimeout(() => uni.navigateBack(), 1500)
    })
  }
}

// 加载可认领成员
async function loadClaimableMembers() {
  loadingMembers.value = true
  errorMessage.value = ''
  
  try {
    const res = await memberObj.getClaimableMembers(activityId.value)
    
    if (res.errCode === 0) {
      claimableMembers.value = res.data.map(member => ({
        ...member,
        displayNickname: member.nickname || member.presetNickname,
        displayAvatar: member.avatar || member.presetAvatar
      }))
      
      await checkUserInActivity()
    } else if (res.errCode === 1) {
      throw new Error(res.errMsg)
    } else {
      claimableMembers.value = []
    }
  } catch (error) {
    console.error('加载成员列表失败:', error)
    claimableMembers.value = []
  } finally {
    loadingMembers.value = false
  }
}

// 检查用户是否已经在活动中
async function checkUserInActivity() {
  try {
    const res = await memberObj.getAllMembers(activityId.value)
    
    if (res.errCode === 0) {
      const userMember = res.data.find(member => 
        member.userId === userInfo.value._id && 
        member.memberStatus === 1 && 
        !member.isHidden
      )
      
      if (userMember) {
        // 用户已在活动中，询问是否进入
        uni.showModal({
          title: '提示',
          content: '您已在该活动中，请直接进入活动页面',
          showCancel: false,
          cancelText: '取消',
          confirmText: '进入',
          success: (res) => {
            if (res.confirm) {
              navigateToActivity()
            }
          }
        })
      }
    }
  } catch (error) {
    console.error('检查用户状态失败:', error)
  }
}

// 检查成员是否可认领
function isMemberClaimable(member) {
  return member.memberStatus === 0 && !member.isCreator
}

// 选择成员
function selectMember(member) {
  if (!isMemberClaimable(member)) {
    return
  }
  
  selectedMemberId.value = member._id
  isNewMember.value = false
  errorMessage.value = ''
}

// 切换新成员选项
function toggleNewMember() {
  if (activityEnded.value) return
  
  isNewMember.value = !isNewMember.value
  if (isNewMember.value) {
    selectedMemberId.value = ''
  }
  errorMessage.value = ''
}

// 获取成员状态文本
function getMemberStatusText(member) {
  if (member.isCreator) {
    return '创建者'
  } else if (member.memberStatus === 1) {
    return '已认领'
  } else if (member.memberStatus === 0) {
    return '待认领'
  } else {
    return '已退出'
  }
}

// 加入活动
async function joinActivity() {
  if (!canJoin.value || activityEnded.value || joining.value) {
    return
  }
  
  if (isNewMember.value && !newMemberNickname.value.trim()) {
    showError('请输入昵称')
    return
  }
  
  joining.value = true
  errorMessage.value = ''
  
  try {
    let result
    
    if (selectedMemberId.value) {
      if (!userInfo.value._id) {
        throw new Error('用户信息不完整，请重新登录')
      }
      
      result = await memberObj.claimPresetMember({
        activityId: activityId.value,
        presetMemberId: selectedMemberId.value,
        userInfo: {
          _id: userInfo.value._id,
          nickname: userInfo.value.nickname,
          avatar: userInfo.value.avatar
        }
      })
    } else {
      result = await memberObj.joinAsNewMember({
        activityId: activityId.value,
        userInfo: {
          _id: userInfo.value._id,
          nickname: newMemberNickname.value || userInfo.value.nickname,
          avatar: userInfo.value.avatar
        }
      })
    }
    
    if (result.errCode === 0) {
      uni.showToast({
        title: '加入成功',
        icon: 'success',
        duration: 1500
      })
      
      setTimeout(() => {
        navigateToActivity()
      }, 1500)
    } else {
      switch (result.errCode) {
        case 4:
          showError('活动已结束，无法加入', () => {
            activityInfo.value.status = 2
          })
          break
        case 11:
          showError('该角色已被认领，请重新选择', () => {
            loadClaimableMembers()
          })
          break
        case 12:
          uni.showModal({
            title: '提示',
            content: '您已在该活动中，是否直接进入活动页面？',
            showCancel: true,
            cancelText: '取消',
            confirmText: '进入',
            success: (res) => {
              if (res.confirm) {
                navigateToActivity()
              }
            }
          })
          break
        default:
          throw new Error(result.errMsg || '加入失败')
      }
    }
  } catch (error) {
    console.error('加入活动失败:', error)
    showError(error.message)
  } finally {
    joining.value = false
  }
}

// 跳转到活动页面
function navigateToActivity() {
  uni.redirectTo({
    url: `/pages/activity/activity?id=${activityId.value}`
  })
}

// 返回
function navigateBack() {
  uni.navigateBack()
}

// 统一的错误处理函数
function showError(message, callback = null) {
  errorMessage.value = message
  
  // 3秒后自动清除错误提示
  const timer = setTimeout(() => {
    errorMessage.value = ''
    if (callback) callback()
  }, 3000)
  
  // 清理定时器
  return () => clearTimeout(timer)
}
</script>

<style scoped>
/* 复用首页的样式，保持一致 */
.container {
  height: 100vh;
  background-color: #f5f5f5;
  display: flex;
  flex-direction: column;
}

/* 登录提示 - 与首页一致 */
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

/* 信息完善页面 - 与首页一致 */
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

/* 错误信息 */
.error-message {
  padding: 20rpx 30rpx;
  background-color: #ffebee;
  color: #ff6b6b;
  font-size: 26rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  margin-top: 20rpx;
  border-radius: 10rpx;
}

/* 活动加入页面 */
.join-page {
  flex: 1;
  display: flex;
  flex-direction: column;
  background-color: white;
}

/* 活动头部 */
.activity-header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 40rpx;
  text-align: center;
  color: white;
}

.activity-header .title {
  display: block;
  font-size: 36rpx;
  font-weight: bold;
  margin-bottom: 15rpx;
  word-break: break-all;
  padding: 0 20rpx;
}

.activity-header .status {
  display: block;
  font-size: 24rpx;
  opacity: 0.9;
  background-color: rgba(255, 255, 255, 0.2);
  padding: 4rpx 16rpx;
  border-radius: 20rpx;
  display: inline-block;
}

/* 警告 */
.warning {
  background-color: #fff8e1;
  padding: 20rpx 30rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 15rpx;
  border-bottom: 1rpx solid #ffecb3;
}

.warning text {
  color: #ff6b6b;
  font-size: 28rpx;
  font-weight: 500;
}

/* 区域 */
.section {
  padding: 30rpx;
  border-bottom: 1rpx solid #f0f0f0;
}

.section-header {
  margin-bottom: 30rpx;
}

.section-header .title {
  display: block;
  font-size: 32rpx;
  color: #333;
  font-weight: bold;
  margin-bottom: 10rpx;
}

.section-header .tip {
  display: block;
  font-size: 24rpx;
  color: #999;
}

/* 加载 */
.loading {
  padding: 40rpx 0;
  display: flex;
  justify-content: center;
  align-items: center;
}

/* 成员列表 */
.member-list {
  max-height: 600rpx;
}

.member-item {
  display: flex;
  align-items: center;
  padding: 25rpx;
  background-color: #fafafa;
  border-radius: 15rpx;
  margin-bottom: 20rpx;
  border: 2rpx solid transparent;
  transition: all 0.2s;
}

.member-item:active {
  background-color: #f5f5f5;
  transform: scale(0.99);
}

.member-item.selected {
  border-color: #07c160;
  background-color: #f0f9ff;
  box-shadow: 0 2rpx 8rpx rgba(7, 193, 96, 0.1);
}

.member-item.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.member-item .avatar {
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
  overflow: hidden;
  margin-right: 20rpx;
  flex-shrink: 0;
  background-color: #e0e0e0;
}

.member-item .avatar .img {
  width: 100%;
  height: 100%;
}

.member-item .avatar .placeholder {
  width: 100%;
  height: 100%;
  background-color: #e0e0e0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.member-item .info {
  flex: 1;
}

.member-item .info .name {
  display: block;
  font-size: 30rpx;
  color: #333;
  font-weight: 500;
  margin-bottom: 8rpx;
  word-break: break-all;
}

.member-item .info .status {
  display: block;
  font-size: 22rpx;
  color: #999;
}

.member-item .check {
  color: #07c160;
}

/* 空状态 */
.empty {
  padding: 60rpx 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.empty .text {
  display: block;
  font-size: 28rpx;
  color: #666;
  margin-top: 20rpx;
  margin-bottom: 10rpx;
}

.empty .tip {
  display: block;
  font-size: 24rpx;
  color: #999;
}

/* 新成员区域 */
.new-member {
  border-bottom: none;
}

.new-member .header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
}

.checkbox-wrapper {
  display: flex;
  align-items: center;
  gap: 15rpx;
  cursor: pointer;
}

.checkbox {
  width: 36rpx;
  height: 36rpx;
  border-radius: 8rpx;
  border: 2rpx solid #ddd;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.checkbox.checked {
  background-color: #07c160;
  border-color: #07c160;
}

.checkbox-wrapper .label {
  font-size: 30rpx;
  color: #333;
  font-weight: 500;
}

.new-member .header .tip {
  font-size: 24rpx;
  color: #999;
}

.new-member .form {
  background-color: #fafafa;
  border-radius: 15rpx;
  padding: 30rpx;
  margin-top: 20rpx;
}

.new-member .form .form-item {
  margin-bottom: 0;
}

.new-member .form .label {
  margin-bottom: 15rpx;
}

.new-member .form .input {
  height: 80rpx;
  background-color: white;
  border-radius: 10rpx;
  padding: 0 20rpx;
  font-size: 28rpx;
  color: #333;
  width: 100%;
  box-sizing: border-box;
  position: relative;
}

.new-member .form .count {
  position: absolute;
  right: 20rpx;
  bottom: 10rpx;
  font-size: 24rpx;
  color: #999;
}

/* 底部栏 */
.bottom-bar {
  padding: 30rpx;
  background-color: white;
  border-top: 1rpx solid #f0f0f0;
  margin-top: auto;
}

.join-btn {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-radius: 50rpx;
  height: 88rpx;
  line-height: 88rpx;
  font-size: 32rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  transition: all 0.2s;
  width: 100%;
}

.join-btn.loading {
  opacity: 0.8;
}

.join-btn.disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.join-btn::after {
  border: none;
}

.back-btn {
  background-color: #f5f5f5;
  color: #333;
  border-radius: 50rpx;
  height: 88rpx;
  line-height: 88rpx;
  font-size: 32rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  width: 100%;
}

.back-btn::after {
  border: none;
}
</style>