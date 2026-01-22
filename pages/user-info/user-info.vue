<!-- pages/user-info/user-info.vue -->
<template>
  <view class="container">
    <!-- 内容区域 -->
    <scroll-view class="content" scroll-y>
      <!-- 头像区域 -->
      <view class="avatar-section">
        <text class="section-label">头像</text>
        <view class="avatar-wrapper" @click="changeAvatar">
          <view class="avatar-display">
            <image 
              v-if="tempAvatar" 
              :src="tempAvatar" 
              class="avatar-image"
              mode="aspectFill"
              @error="onAvatarError"
            ></image>
            <view v-else class="avatar-placeholder">
              <uni-icons type="person" size="50" color="#999"></uni-icons>
            </view>
            <view class="avatar-edit">
              <uni-icons type="camera" size="20" color="#fff"></uni-icons>
            </view>
          </view>
          <uni-icons type="forward" size="16" color="#ccc"></uni-icons>
        </view>
      </view>

      <!-- 昵称区域 -->
      <view class="nickname-section">
        <text class="section-label">昵称</text>
        <view class="nickname-input-wrapper">
          <input 
            v-model="tempNickname"
            class="nickname-input"
            placeholder="请输入昵称"
            maxlength="20"
            placeholder-class="placeholder"
            @input="onNicknameInput"
          />
          <uni-icons 
            v-if="tempNickname" 
            type="clear" 
            size="18" 
            color="#ccc"
            @click="clearNickname"
          ></uni-icons>
        </view>
        <text class="count-text">{{ tempNickname.length }}/20</text>
      </view>

      <!-- 保存按钮（底部固定） -->
      <view class="bottom-safe-area"></view>
    </scroll-view>

    <!-- 底部操作区域 -->
    <view class="bottom-actions">
      <button class="save-button" :disabled="!isChanged || saving" @click="saveUserInfo">
        <uni-load-more v-if="saving" status="loading" size="16"></uni-load-more>
        <text v-else>保存更改</text>
      </button>
    </view>

    <!-- 图片选择操作菜单 -->
    <uni-popup ref="avatarPopup" type="bottom">
      <view class="action-sheet">
        <view class="action-item" @click="takePhoto">
          <uni-icons type="camera" size="20" color="#333"></uni-icons>
          <text>拍照</text>
        </view>
        <view class="action-item" @click="chooseFromAlbum">
          <uni-icons type="photo" size="20" color="#333"></uni-icons>
          <text>从相册选择</text>
        </view>
        <view class="action-item" @click="getWechatAvatar" v-if="originalInfo && originalInfo.avatar">
          <uni-icons type="weixin" size="20" color="#07c160"></uni-icons>
          <text>使用微信头像</text>
        </view>
        <view class="action-item" @click="resetAvatar" v-if="userInfo.avatar">
          <uni-icons type="reload" size="20" color="#333"></uni-icons>
          <text>重置为当前头像</text>
        </view>
        <view class="action-cancel" @click="closeAvatarPopup">
          取消
        </view>
      </view>
    </uni-popup>

    <!-- 确认重置弹窗 -->
    <uni-popup ref="resetPopup" type="dialog">
      <uni-popup-dialog 
        type="info"
        title="重置头像"
        content="确定要重置为当前头像吗？"
        confirmText="确定"
        cancelText="取消"
        @confirm="confirmResetAvatar"
        @close="closeResetPopup"
      ></uni-popup-dialog>
    </uni-popup>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'

const userObj = uniCloud.importObject('login')

// 用户信息
const userInfo = ref({
  _id: '',
  nickname: '',
  avatar: '',
  openid: ''
})

// 原始信息（微信原始信息）
const originalInfo = ref(null)

// 临时信息
const tempNickname = ref('')
const tempAvatar = ref('')
const tempAvatarFile = ref(null)

// 状态
const saving = ref(false)
const avatarPopup = ref(null)
const resetPopup = ref(null)

// 计算属性
const isChanged = computed(() => {
  return tempNickname.value !== userInfo.value.nickname || 
         tempAvatar.value !== userInfo.value.avatar
})

onLoad(() => {
  loadUserInfo()
})

onShow(() => {
  // 页面显示时重新加载用户信息
  const cachedUserInfo = uni.getStorageSync('userInfo')
  if (cachedUserInfo) {
    userInfo.value = { ...cachedUserInfo }
    tempNickname.value = userInfo.value.nickname
    tempAvatar.value = userInfo.value.avatar
  }
})

// 加载用户信息
async function loadUserInfo() {
  const cachedUserInfo = uni.getStorageSync('userInfo')
  const openid = uni.getStorageSync('openid')
  
  if (cachedUserInfo && openid) {
    userInfo.value = { ...cachedUserInfo }
    tempNickname.value = userInfo.value.nickname
    tempAvatar.value = userInfo.value.avatar
    
    try {
      // 获取微信原始信息
      const res = await userObj.getUserInfo(openid)
      if (res.errCode === 0) {
        originalInfo.value = {
          nickname: res.data.nickname,
          avatar: res.data.avatar
        }
      }
    } catch (error) {
      console.error('获取原始信息失败:', error)
    }
  } else {
    uni.showToast({
      title: '请先登录',
      icon: 'none'
    })
    setTimeout(() => {
      uni.switchTab({
        url: '/pages/index/index'
      })
    }, 1500)
  }
}

// 返回上一页
function goBack() {
  if (isChanged.value) {
    uni.showModal({
      title: '提示',
      content: '您有未保存的更改，确定要离开吗？',
      success: (res) => {
        if (res.confirm) {
          uni.navigateBack()
        }
      }
    })
  } else {
    uni.navigateBack()
  }
}

// 昵称输入处理
function onNicknameInput(e) {
  const value = e.detail.value
  if (value.length > 20) {
    tempNickname.value = value.substring(0, 20)
  }
}

// 清空昵称
function clearNickname() {
  tempNickname.value = ''
}

// 更换头像
function changeAvatar() {
  avatarPopup.value.open()
}

// 拍照
function takePhoto() {
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['camera'],
    success: (res) => {
      tempAvatar.value = res.tempFilePaths[0]
      tempAvatarFile.value = res.tempFiles[0]
      closeAvatarPopup()
    }
  })
}

// 从相册选择
function chooseFromAlbum() {
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['album'],
    success: (res) => {
      tempAvatar.value = res.tempFilePaths[0]
      tempAvatarFile.value = res.tempFiles[0]
      closeAvatarPopup()
    }
  })
}

// 获取微信头像
function getWechatAvatar() {
  if (originalInfo.value && originalInfo.value.avatar) {
    tempAvatar.value = originalInfo.value.avatar
    tempAvatarFile.value = null // 微信头像不需要上传文件
    closeAvatarPopup()
    uni.showToast({
      title: '已使用微信头像',
      icon: 'success'
    })
  }
}

// 使用原始头像
function useOriginalAvatar() {
  if (originalInfo.value && originalInfo.value.avatar) {
    tempAvatar.value = originalInfo.value.avatar
    tempAvatarFile.value = null
    uni.showToast({
      title: '已使用原始头像',
      icon: 'success'
    })
  }
}

// 重置头像
function resetAvatar() {
  resetPopup.value.open()
  closeAvatarPopup()
}

// 确认重置头像
function confirmResetAvatar() {
  tempAvatar.value = userInfo.value.avatar
  tempAvatarFile.value = null
  closeResetPopup()
  uni.showToast({
    title: '已重置头像',
    icon: 'success'
  })
}

// 关闭头像弹窗
function closeAvatarPopup() {
  avatarPopup.value.close()
}

// 关闭重置弹窗
function closeResetPopup() {
  resetPopup.value.close()
}

// 头像加载失败处理
function onAvatarError() {
  uni.showToast({
    title: '头像加载失败',
    icon: 'none'
  })
}

// 保存用户信息
async function saveUserInfo() {
  if (!tempNickname.value.trim()) {
    uni.showToast({
      title: '请输入昵称',
      icon: 'none'
    })
    return
  }

  if (!tempAvatar.value) {
    uni.showToast({
      title: '请选择头像',
      icon: 'none'
    })
    return
  }

  saving.value = true
  uni.showLoading({ title: '保存中...' })

  try {
    let avatarFileId = ''
    
    // 处理头像上传
    if (tempAvatar.value.startsWith('cloud://')) {
      // 已经是云存储的图片
      avatarFileId = tempAvatar.value
    } else if (tempAvatar.value.startsWith('http')) {
      // 网络图片（可能是微信头像或之前的头像）
      if (tempAvatar.value === userInfo.value.avatar) {
        // 头像未改变，使用原来的fileId
        avatarFileId = await getAvatarFileId(userInfo.value.avatar)
      } else if (tempAvatar.value === originalInfo.value?.avatar) {
        // 使用微信原始头像，需要重新上传
        const downloadRes = await uni.downloadFile({
          url: tempAvatar.value
        })
        
        if (downloadRes.statusCode === 200) {
          const uploadRes = await uniCloud.uploadFile({
            filePath: downloadRes.tempFilePath,
            cloudPath: `avatars/${userInfo.value.openid}_${Date.now()}.jpg`
          })
          avatarFileId = uploadRes.fileID
        } else {
          throw new Error('下载头像失败')
        }
      } else {
        // 其他网络图片
        const downloadRes = await uni.downloadFile({
          url: tempAvatar.value
        })
        
        if (downloadRes.statusCode === 200) {
          const uploadRes = await uniCloud.uploadFile({
            filePath: downloadRes.tempFilePath,
            cloudPath: `avatars/${userInfo.value.openid}_${Date.now()}.jpg`
          })
          avatarFileId = uploadRes.fileID
        } else {
          throw new Error('下载头像失败')
        }
      }
    } else if (tempAvatarFile.value) {
      // 本地选择的图片
      const uploadRes = await uniCloud.uploadFile({
        filePath: tempAvatar.value,
        cloudPath: `avatars/${userInfo.value.openid}_${Date.now()}.jpg`
      })
      avatarFileId = uploadRes.fileID
    }

    // 更新用户信息
    const updateRes = await userObj.updateUserInfo(
      userInfo.value.openid,
      tempNickname.value.trim(),
      avatarFileId
    )

    if (updateRes.errCode === 0) {
      // 更新本地用户信息
      userInfo.value.nickname = updateRes.data.nickname
      userInfo.value.avatar = updateRes.data.avatar
      
      uni.setStorageSync('userInfo', userInfo.value)
      
      // 发送全局事件，通知首页更新用户信息
      uni.$emit('userInfoUpdated', {
        nickname: updateRes.data.nickname,
        avatar: updateRes.data.avatar
      })

      uni.showToast({
        title: '保存成功',
        icon: 'success',
        duration: 1500
      })

      // 延迟返回
      setTimeout(() => {
        uni.navigateBack()
      }, 1500)
    } else {
      throw new Error(updateRes.errMsg)
    }
  } catch (error) {
    console.error('保存用户信息失败:', error)
    uni.showToast({
      title: '保存失败，请重试',
      icon: 'error'
    })
  } finally {
    saving.value = false
    uni.hideLoading()
  }
}

// 获取头像的fileId（从本地缓存或其他地方）
async function getAvatarFileId(avatarUrl) {
  // 这里需要根据实际情况实现
  // 可以从本地缓存中查找，或者通过其他方式获取
  // 暂时返回空字符串，让云函数处理
  return ''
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
  background-color: white;
}

/* 头像区域 */
.avatar-section {
  padding: 40rpx 30rpx;
  border-bottom: 1rpx solid #f5f5f5;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.section-label {
  font-size: 32rpx;
  color: #333;
  font-weight: 500;
}

.avatar-wrapper {
  display: flex;
  align-items: center;
  gap: 20rpx;
}

.avatar-display {
  position: relative;
  width: 120rpx;
  height: 120rpx;
  border-radius: 50%;
  overflow: hidden;
}

.avatar-image {
  width: 100%;
  height: 100%;
  border-radius: 50%;
}

.avatar-placeholder {
  width: 100%;
  height: 100%;
  background-color: #f5f5f5;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.avatar-edit {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 40rpx;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 昵称区域 */
.nickname-section {
  padding: 40rpx 30rpx;
  border-bottom: 1rpx solid #f5f5f5;
}

.nickname-input-wrapper {
  display: flex;
  align-items: center;
  background-color: #f9f9f9;
  border-radius: 10rpx;
  padding: 20rpx 25rpx;
  margin-top: 20rpx;
}

.nickname-input {
  flex: 1;
  font-size: 30rpx;
  color: #333;
  height: 50rpx;
  line-height: 50rpx;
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
  margin-top: 15rpx;
}

/* 底部安全区域 */
.bottom-safe-area {
  height: 180rpx;
}

/* 底部操作区域 */
.bottom-actions {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background-color: white;
  padding: 30rpx 40rpx;
  border-top: 1rpx solid #f0f0f0;
  z-index: 100;
}

.save-button {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-radius: 50rpx;
  height: 90rpx;
  line-height: 90rpx;
  font-size: 32rpx;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 15rpx;
  font-weight: bold;
}

.save-button[disabled] {
  opacity: 0.6;
}

.save-button::after {
  border: none;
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