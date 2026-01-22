<!-- pages/activity/activity.vue -->
<template>
  <view class="container">
    <!-- 活动统计信息 -->
    <scroll-view 
      class="content" 
      scroll-y 
      refresher-enabled 
      :refresher-triggered="refreshing" 
      @refresherrefresh="refreshData"
      :style="{ height: scrollViewHeight }"
      scroll-with-animation
    >
      <!-- 活动概览 -->
      <view class="overview-section">
        <view class="overview-card">
          <view class="overview-item">
            <text class="overview-label">总消费金额</text>
            <text class="overview-value">¥{{ formatAmount(activityInfo.totalAmount) }}</text>
          </view>
          <view class="divider"></view>
          <view class="overview-item">
            <text class="overview-label">个人消费金额</text>
            <text class="overview-value">¥{{ formatAmount(userExpense?.personalAmount || 0) }}</text>
          </view>
        </view>
        
        <!-- 净额显示 -->
        <!-- <view v-if="userExpense" class="net-amount-section">
          <text class="net-label">
            {{ userExpense.netAmount >= 0 ? '应收金额' : '应付金额' }}
          </text>
          <text class="net-value" :class="{ positive: userExpense.netAmount > 0, negative: userExpense.netAmount < 0 }">
            ¥{{ formatAmount(Math.abs(userExpense.netAmount)) }}
          </text>
          <text v-if="userExpense.netAmount === 0" class="net-status">已结清</text>
        </view>
        -->
      </view>
      
      <!-- 活动成员 -->
      <view class="section">
        <view class="section-header">
          <text class="section-title">活动成员 ({{ members.length }})</text>
          <view class="section-actions">
            <view class="action-btn" @click="showInviteDialog">
              <uni-icons type="personadd" size="18" color="#667eea"></uni-icons>
              <text class="action-text">邀请</text>
            </view>
            <view v-if="!isSettled" class="action-btn" @click="showAddMemberDialog">
              <uni-icons type="plus" size="18" color="#667eea"></uni-icons>
              <text class="action-text">添加</text>
            </view>
          </view>
        </view>
        
        <scroll-view class="members-scroll" scroll-x v-if="members.length > 0">
          <view class="members-list">
            <view 
              v-for="member in members" 
              :key="member._id"
              class="member-card"
              :class="{ creator: member.isCreator }"
            >
              <image 
                v-if="member.avatar" 
                :src="member.avatar" 
                class="member-avatar"
                mode="aspectFill"
                @error="onAvatarError(member)"
              ></image>
              <view v-else class="member-avatar-placeholder">
                <uni-icons type="person" size="20" color="#fff"></uni-icons>
              </view>
              <text class="member-nickname">{{ member.nickname }}</text>
              <text v-if="member.isCreator" class="member-role">创建者</text>
              <text v-else-if="member.memberStatus === 0" class="member-role status-pending">待认领</text>
              
              <!-- 删除按钮（不能删除创建者和参与项目的成员） -->
              <view 
                v-if="!member.isCreator && !isSettled && !hasParticipatedProjects(member._id)"
                class="member-action"
                @click.stop="showDeleteMemberConfirm(member)"
              >
                <uni-icons type="close" size="16" color="#ff6b6b"></uni-icons>
              </view>
            </view>
          </view>
        </scroll-view>
        
        <view v-else class="empty-state">
          <uni-icons type="person" size="40" color="#ccc"></uni-icons>
          <text class="empty-text">暂无成员</text>
        </view>
      </view>
      
      <!-- 活动项目 -->
      <view class="section">
        <view class="section-header">
          <text class="section-title">活动项目 ({{ projects.length }})</text>
          <view v-if="!isSettled" class="section-actions">
            <view class="action-btn" @click="addProject">
              <uni-icons type="plus" size="18" color="#667eea"></uni-icons>
              <text class="action-text">添加项目</text>
            </view>
          </view>
        </view>
        
        <view v-if="projects.length > 0" class="projects-list">
          <view 
            v-for="project in projects" 
            :key="project._id"
            class="project-card"
            @click="editProject(project)"
          >
            <view class="project-header">
              <text class="project-name">{{ project.name }}</text>
              <text class="project-amount">¥{{ formatAmount(project.amount) }}</text>
            </view>
            
            <view class="project-info">
              <view class="info-item">
                <uni-icons type="person" size="14" color="#999"></uni-icons>
                <text class="info-text">
                  付款人：{{ getMemberNickname(project.payerId) }}
                </text>
              </view>
              
              <view class="info-item">
                <uni-icons type="people" size="14" color="#999"></uni-icons>
                <text class="info-text">
                  参与人：{{ project.participantIds?.length || 0 }}人
                </text>
              </view>
            </view>
            
            <view class="project-footer">
              <text class="project-time">{{ formatTime(project.createdAt) }}</text>
              <view v-if="!isSettled" class="project-actions">
                <view class="project-action-btn" @click.stop="deleteProject(project)">
                  <uni-icons type="trash" size="16" color="#ff6b6b"></uni-icons>
                </view>
              </view>
            </view>
          </view>
        </view>
        
        <view v-else class="empty-state">
          <uni-icons type="list" size="40" color="#ccc"></uni-icons>
          <text class="empty-text">暂无项目，点击添加项目开始记账</text>
        </view>
      </view>
      
      <!-- 底部占位区域，给底部操作栏留出空间 -->
      <view class="bottom-placeholder"></view>
    </scroll-view>
    
    <!-- 底部操作栏 - 改为fixed定位 -->
    <view v-if="!isSettled" class="bottom-bar fixed">
      <button class="invite-btn" @click="showInviteDialog">
        <uni-icons type="paperplane" size="18" color="#667eea"></uni-icons>
        邀请加入
      </button>
      <button class="settle-btn" @click="showSettleConfirm">
        <uni-icons type="checkmark" size="18" color="#fff"></uni-icons>
        结算活动
      </button>
    </view>
    
    <view v-else class="bottom-bar fixed settled">
      <text class="settled-text">活动已结束</text>
      <text class="settled-time">{{ formatDate(activityInfo.settledAt) }} 结算</text>
    </view>

    <!-- 邀请方式弹窗 -->
    <uni-popup ref="invitePopup" type="bottom" background-color="#fff">
      <view class="invite-popup">
        <view class="popup-header">
          <text class="popup-title">邀请好友加入活动</text>
          <uni-icons 
            type="close" 
            size="24" 
            color="#999" 
            @click="closeInvitePopup"
          ></uni-icons>
        </view>
        
        <view class="invite-methods">
          <!-- 微信好友分享按钮，使用 open-type="share" -->
          <button class="method-item" open-type="share" @click="handleShareClick">
            <view class="method-icon wechat">
              <uni-icons type="weixin" size="32" color="#fff"></uni-icons>
            </view>
            <text class="method-name">微信好友</text>
          </button>
        </view>
        
        <view class="popup-tips">
          <text class="tips-text">好友接受邀请后即可加入活动查看账单</text>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { onLoad, onShow, onShareAppMessage, onShareTimeline } from '@dcloudio/uni-app'

// 导入云对象
const activityObj = uniCloud.importObject('activity')
const projectObj = uniCloud.importObject('project')
const memberObj = uniCloud.importObject('member')
const userObj = uniCloud.importObject('user')

// 响应式数据
const activityId = ref('')
const activityInfo = ref({
  name: '',
  totalAmount: 0,
  status: 1,
  isSettled: false,
  creatorId: ''
})
const members = ref([])
const projects = ref([])
const userExpense = ref(null)
const userInfo = ref(null)
const refreshing = ref(false)
const scrollViewHeight = ref('100vh') // 动态计算的高度

// 邀请相关
const invitePopup = ref(null)

// 计算属性
const isCreator = computed(() => {
  return userInfo.value && activityInfo.value.creatorId === userInfo.value._id
})

const isSettled = computed(() => {
  return activityInfo.value.status === 2 || activityInfo.value.isSettled
})

// 页面加载
onLoad((options) => {
  if (options.id) {
    activityId.value = options.id
    initPage()
  } else {
    uni.showToast({
      title: '活动ID无效',
      icon: 'error'
    })
    setTimeout(() => {
      uni.navigateBack()
    }, 1500)
  }
})

onShow(() => {
  // 页面显示时刷新数据
  if (activityId.value) {
    loadActivityData()
  }
})

// 初始化页面
async function initPage() {
  await initUserInfo()
  await loadActivityData()
  // 计算scroll-view的高度
  calculateScrollViewHeight()
}

// 计算scroll-view的高度
function calculateScrollViewHeight() {
  nextTick(() => {
    // 获取系统信息
    const systemInfo = uni.getSystemInfoSync()
    // 计算底部操作栏的高度（固定值，根据你的样式调整）
    const bottomBarHeight = 120 // 底部操作栏高度 + 内边距
    
    // 计算scroll-view可用高度
    scrollViewHeight.value = `${systemInfo.windowHeight - bottomBarHeight}px`
  })
}

// 初始化用户信息
async function initUserInfo() {
  try {
    const openid = uni.getStorageSync('openid')
    const cachedUserInfo = uni.getStorageSync('userInfo')
    
    if (openid && cachedUserInfo) {
      userInfo.value = {
        _id: cachedUserInfo._id,
        nickname: cachedUserInfo.nickname,
        avatar: cachedUserInfo.avatar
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
  }
}

// 加载活动数据
async function loadActivityData() {
  if (!activityId.value || !userInfo.value?._id) return
  
  uni.showLoading({ title: '加载中...' })
  
  try {
    // 分别获取活动基本信息和成员列表
    const activityRes = await activityObj.getActivityDetail({
      activityId: activityId.value,
      userId: userInfo.value._id
    })
    
    // 获取所有成员（包括未认领的）
    const membersRes = await memberObj.getAllMembers(activityId.value)
    
    if (activityRes.errCode === 0) {
      const { activity, projects: projectList, userExpense: expense } = activityRes.data
      
      activityInfo.value = activity
      // 使用获取到的所有成员
      members.value = membersRes.data || []
      projects.value = projectList || []
      userExpense.value = expense
      
    } else {
      throw new Error(activityRes.errMsg)
    }
  } catch (error) {
    console.error('加载活动数据失败:', error)
    uni.showToast({
      title: '加载失败',
      icon: 'error'
    })
  } finally {
    uni.hideLoading()
    refreshing.value = false
  }
}

// 刷新数据
async function refreshData() {
  refreshing.value = true
  try {
    await loadActivityData()
  } catch (error) {
    console.error('刷新数据失败:', error)
  } finally {
    // 确保无论成功还是失败，都重置刷新状态
    setTimeout(() => {
      refreshing.value = false
    }, 300)
  }
}

// 显示邀请对话框
function showInviteDialog() {
  if (isSettled.value) {
    uni.showToast({
      title: '活动已结束，无法邀请',
      icon: 'none'
    })
    return
  }
  
  invitePopup.value.open()
}

// 关闭邀请弹窗
function closeInvitePopup() {
  invitePopup.value.close()
}

// 生成邀请链接
function generateInviteLink() {
  // 生成小程序页面路径，可以直接跳转到加入页面
  const path = `/pages/join-activity/join-activity?activityId=${activityId.value}&inviter=${encodeURIComponent(userInfo.value.nickname)}`
  
  return path
}

// 处理微信分享点击
function handleShareClick() {
  // 关闭弹窗
  closeInvitePopup()
  // 注意：微信小程序中分享的触发是通过 button 的 open-type="share" 自动触发的
  // 不需要在这里调用任何分享API
}

// 配置微信分享
onShareAppMessage(() => {
  return {
    title: `【${activityInfo.value.name}】邀请您加入活动`,
    path: `/pages/join-activity/join-activity?activityId=${activityId.value}&inviter=${encodeURIComponent(userInfo.value.nickname)}`,
    imageUrl: userInfo.value.avatar || '/static/logo.png'
  }
})

// 配置朋友圈分享（微信小程序2.11.3+支持）
onShareTimeline(() => {
  return {
    title: `【${activityInfo.value.name}】邀请您加入活动`,
    query: `activityId=${activityId.value}&inviter=${encodeURIComponent(userInfo.value.nickname)}`,
    imageUrl: userInfo.value.avatar || '/static/logo.png'
  }
})

// 显示添加成员对话框
function showAddMemberDialog() {
  if (isSettled.value) {
    uni.showToast({
      title: '活动已结束，无法添加成员',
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
    success: async (res) => {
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
        
        // 添加新成员
        uni.showLoading({ title: '添加中...' })
        
        try {
          const params = {
            activityId: activityId.value,
            memberData: {
              nickname: nickname,
              avatar: '',
              memberStatus: 0 // 待认领
            }
          }
          
          const result = await memberObj.addMember(params)
          
          if (result.errCode === 0) {
            uni.showToast({
              title: '添加成功',
              icon: 'success'
            })
            // 刷新成员列表
            await loadActivityData()
          } else {
            // 直接显示后端返回的错误信息
            uni.showToast({
              title: result.errMsg || '添加失败',
              icon: 'error'
            })
          }
        } catch (error) {
          console.error('添加成员失败:', error)
          uni.showToast({
            title: '添加失败',
            icon: 'error'
          })
        } finally {
          uni.hideLoading()
        }
      }
    }
  })
}

// 显示删除成员确认
function showDeleteMemberConfirm(member) {
  if (isSettled.value) {
    uni.showToast({
      title: '活动已结束，无法删除成员',
      icon: 'none'
    })
    return
  }
  
  // 检查成员是否参与项目
  if (hasParticipatedProjects(member._id)) {
    uni.showToast({
      title: '该成员已参与项目，无法删除',
      icon: 'none'
    })
    return
  }
  
  uni.showModal({
    title: '删除成员',
    content: `确定要删除成员"${member.nickname}"吗？删除后该成员将无法查看此活动，但可以在活动结束前通过链接重新加入。`,
    confirmColor: '#ff6b6b',
    success: async (res) => {
      if (res.confirm) {
        uni.showLoading({ title: '删除中...' })
        
        try {
          const params = {
            activityId: activityId.value,
            memberId: member._id,
            userId: userInfo.value._id
          }
          
          const result = await memberObj.removeMember(params)
          
          if (result.errCode === 0) {
            uni.showToast({
              title: '删除成功',
              icon: 'success'
            })
            // 刷新成员列表
            await loadActivityData()
          } else {
            throw new Error(result.errMsg)
          }
        } catch (error) {
          console.error('删除成员失败:', error)
          uni.showToast({
            title: '删除失败',
            icon: 'error'
          })
        } finally {
          uni.hideLoading()
        }
      }
    }
  })
}

// 检查成员是否参与项目
function hasParticipatedProjects(memberId) {
  return projects.value.some(project => 
    project.payerId === memberId || 
    (project.participantIds && project.participantIds.includes(memberId))
  )
}

// 添加项目
function addProject() {
  if (isSettled.value) {
    uni.showToast({
      title: '活动已结束，无法添加项目',
      icon: 'none'
    })
    return
  }
  
  uni.navigateTo({
    url: `/pages/edit-project/edit-project?activityId=${activityId.value}`
  })
}

// 编辑项目
function editProject(project) {
  if (isSettled.value) {
    uni.showToast({
      title: '活动已结束，无法编辑项目',
      icon: 'none'
    })
    return
  }
  
  uni.navigateTo({
    url: `/pages/edit-project/edit-project?activityId=${activityId.value}&projectId=${project._id}`
  })
}

// 删除项目
async function deleteProject(project) {
  if (isSettled.value) {
    uni.showToast({
      title: '活动已结束，无法删除项目',
      icon: 'none'
    })
    return
  }
  
  uni.showModal({
    title: '删除项目',
    content: `确定要删除项目"${project.name}"吗？`,
    confirmColor: '#ff6b6b',
    success: async (res) => {
      if (res.confirm) {
        uni.showLoading({ title: '删除中...' })
        
        try {
          const result = await projectObj.deleteProject(project._id)
          console.log(result);
          
          if (result.errCode === 0) {
            uni.showToast({
              title: '删除成功',
              icon: 'success'
            })
            // 刷新项目列表
            await loadActivityData()
          } else {
            throw new Error(result.errMsg)
          }
        } catch (error) {
          console.error('删除项目失败:', error)
          uni.showToast({
            title: '删除失败',
            icon: 'error'
          })
        } finally {
          uni.hideLoading()
        }
      }
    }
  })
}

// 显示结算确认
function showSettleConfirm() {
  if (!isCreator.value) {
    uni.showToast({
      title: '只有创建者可以结算活动',
      icon: 'none'
    })
    return
  }
  
  uni.showModal({
    title: '结算活动',
    content: '确定要结算活动吗？结算后所有人都将无法编辑账单。',
    confirmText: '确认结算',
    confirmColor: '#07c160',
    success: async (res) => {
      if (res.confirm) {
        await settleActivity()
      }
    }
  })
}

// 结算活动
async function settleActivity() {
  uni.showLoading({ title: '结算中...' })
  
  try {
    const params = {
      activityId: activityId.value,
      userId: userInfo.value._id
    }
    
    const res = await activityObj.settleActivity(params)
    
    if (res.errCode === 0) {
      uni.showToast({
        title: '活动已结算',
        icon: 'success'
      })
      // 刷新活动数据
      await loadActivityData()
    } else {
      throw new Error(res.errMsg)
    }
  } catch (error) {
    console.error('结算活动失败:', error)
    uni.showToast({
      title: '结算失败',
      icon: 'error'
    })
  } finally {
    uni.hideLoading()
  }
}

// 获取成员昵称
function getMemberNickname(memberId) {
  const member = members.value.find(m => m._id === memberId)
  return member ? member.nickname : '未知成员'
}

// 头像加载失败处理
function onAvatarError(member) {
  console.log('头像加载失败:', member)
  // 这里可以设置默认头像
}

// 格式化金额
function formatAmount(amount) {
  if (!amount) return '0.00'
  return parseFloat(amount).toFixed(2)
}

// 格式化日期
function formatDate(timestamp) {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  return `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}`
}

// 格式化时间
function formatTime(timestamp) {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`
}
</script>

<style scoped>
.container {
  height: 100vh;
  background-color: #f5f5f5;
  position: relative;
  display: flex;
  flex-direction: column;
}

/* 内容区域 */
.content {
  flex: 1;
  overflow-y: auto;
}

/* 活动概览 */
.overview-section {
  padding: 30rpx;
}

.overview-card {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 20rpx;
  padding: 40rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: white;
  box-shadow: 0 8rpx 30rpx rgba(102, 126, 234, 0.3);
}

.overview-item {
  flex: 1;
  text-align: center;
}

.overview-label {
  display: block;
  font-size: 24rpx;
  opacity: 0.9;
  margin-bottom: 15rpx;
}

.overview-value {
  display: block;
  font-size: 40rpx;
  font-weight: bold;
}

.divider {
  width: 1rpx;
  height: 60rpx;
  background-color: rgba(255, 255, 255, 0.3);
}

.net-amount-section {
  background-color: white;
  border-radius: 12rpx;
  padding: 25rpx 30rpx;
  margin-top: 20rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.05);
}

.net-label {
  font-size: 28rpx;
  color: #333;
  font-weight: 500;
}

.net-value {
  font-size: 36rpx;
  font-weight: bold;
}

.net-value.positive {
  color: #07c160;
}

.net-value.negative {
  color: #ff6b6b;
}

.net-status {
  font-size: 24rpx;
  color: #999;
  background-color: #f5f5f5;
  padding: 8rpx 16rpx;
  border-radius: 20rpx;
}

/* 区块样式 */
.section {
  background-color: white;
  border-radius: 20rpx;
  margin: 0 30rpx 30rpx;
  padding: 30rpx;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.05);
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 25rpx;
}

.section-title {
  font-size: 32rpx;
  color: #333;
  font-weight: bold;
}

.section-actions {
  display: flex;
  gap: 20rpx;
}

.action-btn {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 10rpx 20rpx;
  background-color: #f0f3ff;
  border-radius: 20rpx;
}

.action-text {
  font-size: 24rpx;
  color: #667eea;
  font-weight: 500;
}

/* 成员列表 */
.members-scroll {
  white-space: nowrap;
  margin: 0 -30rpx;
  padding: 0 30rpx;
}

.members-list {
  display: inline-flex;
  gap: 20rpx;
  padding-bottom: 10rpx;
}

.member-card {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  width: 140rpx;
  position: relative;
}

.member-avatar {
  width: 100rpx;
  height: 100rpx;
  border-radius: 50%;
  margin-bottom: 15rpx;
  border: 3rpx solid #f0f0f0;
}

.member-avatar-placeholder {
  width: 100rpx;
  height: 100rpx;
  border-radius: 50%;
  background-color: #667eea;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 15rpx;
}

.member-nickname {
  font-size: 24rpx;
  color: #333;
  text-align: center;
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 8rpx;
}

.member-role {
  font-size: 20rpx;
  color: #999;
  padding: 4rpx 12rpx;
  background-color: #f5f5f5;
  border-radius: 12rpx;
}

.member-role.status-pending {
  color: #ff9500;
  background-color: #fff7e6;
}

.member-card.creator .member-role {
  color: #667eea;
  background-color: #f0f3ff;
}

.member-action {
  position: absolute;
  top: -10rpx;
  right: -10rpx;
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  background-color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.1);
  border: 1rpx solid #f0f0f0;
}

/* 项目列表 */
.projects-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.project-card {
  background-color: #f9f9f9;
  border-radius: 12rpx;
  padding: 25rpx;
  border-left: 8rpx solid #667eea;
}

.project-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
}

.project-name {
  font-size: 28rpx;
  color: #333;
  font-weight: 500;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-right: 20rpx;
}

.project-amount {
  font-size: 32rpx;
  color: #ff6b6b;
  font-weight: bold;
}

.project-info {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  margin-bottom: 20rpx;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.info-text {
  font-size: 24rpx;
  color: #666;
}

.project-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 15rpx;
  border-top: 1rpx solid #f0f0f0;
}

.project-time {
  font-size: 22rpx;
  color: #999;
}

.project-actions {
  display: flex;
  gap: 15rpx;
}

.project-action-btn {
  padding: 8rpx;
  opacity: 0.7;
}

.project-action-btn:active {
  opacity: 1;
}

/* 空状态 */
.empty-state {
  text-align: center;
  padding: 60rpx 30rpx;
}

.empty-text {
  display: block;
  font-size: 26rpx;
  color: #999;
  margin-top: 20rpx;
}

/* 底部操作栏 - 固定定位 */
.bottom-bar.fixed {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 20rpx 30rpx;
  background-color: white;
  border-top: 1rpx solid #f0f0f0;
  display: flex;
  gap: 20rpx;
  z-index: 1000;
  /* 考虑底部安全区域 */
  padding-bottom: calc(20rpx + env(safe-area-inset-bottom));
}

.bottom-bar.fixed.settled {
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
  padding: 30rpx;
  padding-bottom: calc(30rpx + env(safe-area-inset-bottom));
}

.invite-btn,
.settle-btn {
  flex: 1;
  height: 88rpx;
  border-radius: 12rpx;
  font-size: 28rpx;
  font-weight: bold;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
}

.invite-btn {
  background-color: #f0f3ff;
  color: #667eea;
}

.settle-btn {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

.settled-text {
  font-size: 28rpx;
  color: #999;
  font-weight: bold;
}

.settled-time {
  font-size: 22rpx;
  color: #ccc;
}

/* 底部占位区域，给固定定位的底部栏留出空间 */
.bottom-placeholder {
  height: 150rpx;
  /* 考虑底部安全区域 */
  padding-bottom: env(safe-area-inset-bottom);
}

/* 邀请弹窗样式 */
.invite-popup {
  padding: 40rpx 30rpx;
  border-radius: 20rpx 20rpx 0 0;
  background-color: white;
  max-height: 70vh;
  overflow-y: auto;
}

.popup-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 40rpx;
}

.popup-title {
  font-size: 32rpx;
  color: #333;
  font-weight: bold;
}

.invite-methods {
  display: grid;
  grid-template-columns: repeat(1, 1fr);
  gap: 30rpx;
  margin-bottom: 40rpx;
}

.method-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 15rpx;
  background: none;
  border: none;
  padding: 0;
}

.method-item::after {
  border: none;
}

.method-icon {
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.method-icon.wechat {
  background-color: #07c160;
}

.method-icon.link {
  background-color: #667eea;
}

.method-icon.moment {
  background-color: #ff9500;
}

.method-name {
  font-size: 24rpx;
  color: #333;
}

.popup-tips {
  text-align: center;
  padding: 20rpx;
  background-color: #f5f5f5;
  border-radius: 12rpx;
}

.tips-text {
  font-size: 22rpx;
  color: #999;
}
</style>