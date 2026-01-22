<!-- pages/activity-detail/activity-detail.vue -->
<template>
  <view class="container">
    
    <!-- 内容区域 -->
    <!-- <scroll-view class="content" scroll-y refresher-enabled :refresher-triggered="refreshing" @refresherrefresh="refreshData"> -->
      <!-- 活动头部 -->
	<view class="content">
      <view class="activity-header">
        <view class="header-content">
          <text class="activity-name">{{ activityInfo.name }}</text>
          <view class="activity-status settled">
            <uni-icons type="checkmark" size="12" color="#fff"></uni-icons>
            <text class="status-text">已结束</text>
          </view>
        </view>
        <text class="activity-desc">结算时间 {{ formatDateTime(activityInfo.settledAt) }}</text>
      </view>
      
      <!-- 活动统计卡片 -->
      <view class="stats-section">
        <view class="stats-grid">
          <view class="stat-item">
            <text class="stat-value">{{ members.length }}</text>
            <text class="stat-label">参与人数</text>
          </view>
          <view class="stat-item">
            <text class="stat-value">{{ projects.length }}</text>
            <text class="stat-label">项目数量</text>
          </view>
          <view class="stat-item highlight">
            <text class="stat-value">¥{{ formatAmount(activityInfo.totalAmount) }}</text>
            <text class="stat-label">总消费</text>
          </view>
          <view class="stat-item">
            <text class="stat-value">¥{{ formatAmount(averageAmount) }}</text>
            <text class="stat-label">人均消费</text>
          </view>
        </view>
      </view>
      
      <!-- 费用总结 -->
      <view class="summary-section">
        <view class="section-header">
          <text class="section-title">费用总结</text>
        </view>
        
        <view class="summary-cards">
          <!-- 应收总额 -->
          <view class="summary-card positive">
            <view class="summary-header">
              <uni-icons type="wallet" size="16" color="#07c160"></uni-icons>
              <text class="summary-title">应收总额</text>
            </view>
            <text class="summary-amount">¥{{ formatAmount(totalReceivable) }}</text>
            <text class="summary-count">{{ receivableCount }}人应收款</text>
          </view>
          
          <!-- 应付总额 -->
          <view class="summary-card negative">
            <view class="summary-header">
              <uni-icons type="card" size="16" color="#ff6b6b"></uni-icons>
              <text class="summary-title">应付总额</text>
            </view>
            <text class="summary-amount">¥{{ formatAmount(totalPayable) }}</text>
            <text class="summary-count">{{ payableCount }}人应付款</text>
          </view>
        </view>
        
        <!-- 结算状态 -->
        <view v-if="isAllSettled" class="settlement-status success">
          <uni-icons type="checkmark" size="16" color="#fff"></uni-icons>
          <text class="status-text">所有款项已结清</text>
        </view>
        <view v-else class="settlement-status pending">
          <uni-icons type="info" size="16" color="#fff"></uni-icons>
          <text class="status-text">有 {{ unpaidCount }} 笔款项待结清</text>
        </view>
      </view>
      
      <!-- 成员账单 -->
      <view class="section">
        <view class="section-header">
          <text class="section-title">成员账单</text>
          <text class="section-subtitle">共 {{ members.length }} 人</text>
        </view>
        
        <view class="members-bills">
          <view 
            v-for="member in sortedMembers" 
            :key="member._id"
            class="member-bill"
            :class="{ 
              creator: member.isCreator,
              receivable: member.netAmount > 0,
              payable: member.netAmount < 0,
              settled: member.netAmount === 0
            }"
            @click="showMemberDetail(member)"
          >
            <view class="member-info">
              <image 
                v-if="member.avatar" 
                :src="member.avatar" 
                class="member-avatar"
                mode="aspectFill"
              ></image>
              <view v-else class="member-avatar-placeholder">
                <uni-icons type="person" size="18" color="#fff"></uni-icons>
              </view>
              
              <view class="member-details">
                <view class="member-name-row">
                  <text class="member-name">{{ member.nickname }}</text>
                  <text v-if="member.isCreator" class="member-role">创建者</text>
                  <text v-else-if="member.memberStatus === 0" class="member-role pending">待认领</text>
                </view>
                <text class="member-amounts">
                  支付 ¥{{ formatAmount(member.totalPaid || 0) }} · 分摊 ¥{{ formatAmount(member.totalShared || 0) }}
                </text>
              </view>
            </view>
            
            <view class="bill-amount" :class="{ 
              positive: member.netAmount > 0, 
              negative: member.netAmount < 0,
              zero: member.netAmount === 0
            }">
              <text v-if="member.netAmount > 0" class="amount-label">应收</text>
              <text v-else-if="member.netAmount < 0" class="amount-label">应付</text>
              <text v-else class="amount-label">已结清</text>
              
              <text class="amount-value">¥{{ formatAmount(Math.abs(member.netAmount || 0)) }}</text>
            </view>
          </view>
        </view>
      </view>
      
      <!-- 项目明细 -->
      <view class="section">
        <view class="section-header">
          <text class="section-title">项目明细</text>
          <text class="section-subtitle">共 {{ projects.length }} 项</text>
        </view>
        
        <view class="projects-detail">
          <view 
            v-for="project in projects" 
            :key="project._id"
            class="project-detail"
          >
            <view class="project-header">
              <view class="project-title">
                <text class="project-name">{{ project.name }}</text>
                <text class="project-amount">¥{{ formatAmount(project.amount) }}</text>
              </view>
              <text class="project-time">{{ formatTime(project.createdAt) }}</text>
            </view>
            
            <view class="project-info">
              <view class="info-row">
                <uni-icons type="person" size="14" color="#999"></uni-icons>
                <text class="info-label">付款人：</text>
                <text class="info-value">{{ getMemberNickname(project.payerId) }}</text>
              </view>
              
              <view class="info-row">
                <uni-icons type="people" size="14" color="#999"></uni-icons>
                <text class="info-label">参与人：</text>
                <text class="info-value">
                  {{ getParticipantNames(project) }}
                </text>
              </view>
              
              <view class="info-row">
                <uni-icons type="pulldown" size="14" color="#999"></uni-icons>
                <text class="info-label">每人分摊：</text>
                <text class="info-value">¥{{ formatAmount(project.amount / (project.participantIds?.length || 1)) }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>
      
      <!-- 结算说明 -->
      <view class="section tips-section">
        <view class="tips-header">
          <uni-icons type="info" size="16" color="#ff9500"></uni-icons>
          <text class="tips-title">结算说明</text>
        </view>
        <view class="tips-content">
          <text class="tip-item">1. 绿色金额表示应收款，红色金额表示应付款</text>
          <text class="tip-item">2. 金额为0表示已结清，无需支付</text>
          <text class="tip-item">3. 建议按照应收/应付金额进行转账结算</text>
          <text class="tip-item">4. 活动结束后的账单无法修改</text>
        </view>
      </view>
      
      <!-- 底部安全区域 -->
      <view class="bottom-safe-area"></view>
    <!-- </scroll-view> -->
    </view>
    <!-- 操作按钮 -->
    <view class="action-bar">
      <button class="action-btn copy" @click="copySummary">
        <uni-icons type="paperclip" size="18" color="#fff"></uni-icons>
        复制账单
      </button>
      <button class="action-btn share" @click="shareActivity">
        <uni-icons type="share" size="18" color="#fff"></uni-icons>
        分享详情
      </button>
    </view>
    
    <!-- 成员详情弹窗 -->
    <uni-popup ref="memberPopup" type="bottom">
      <view class="member-detail-popup">
        <view class="popup-header">
          <text class="popup-title">成员账单详情</text>
          <uni-icons 
            type="close" 
            size="20" 
            color="#999"
            @click="closeMemberDetail"
          ></uni-icons>
        </view>
        
        <scroll-view class="popup-content" scroll-y>
          <view v-if="selectedMember" class="member-detail">
            <!-- 成员信息 -->
            <view class="detail-header">
              <image 
                v-if="selectedMember.avatar" 
                :src="selectedMember.avatar" 
                class="detail-avatar"
              ></image>
              <view v-else class="detail-avatar-placeholder">
                <uni-icons type="person" size="24" color="#fff"></uni-icons>
              </view>
              
              <view class="detail-info">
                <text class="detail-name">{{ selectedMember.nickname }}</text>
                <view class="detail-tags">
                  <text v-if="selectedMember.isCreator" class="detail-tag creator">创建者</text>
                  <text v-if="selectedMember.memberStatus === 0" class="detail-tag pending">待认领</text>
                  <text class="detail-tag" :class="{
                    receivable: selectedMember.netAmount > 0,
                    payable: selectedMember.netAmount < 0,
                    settled: selectedMember.netAmount === 0
                  }">
                    {{ selectedMember.netAmount > 0 ? '应收' : selectedMember.netAmount < 0 ? '应付' : '已结清' }}
                  </text>
                </view>
              </view>
            </view>
            
            <!-- 金额统计 -->
            <view class="amount-summary">
              <view class="amount-row">
                <text class="amount-label">总支付</text>
                <text class="amount-value positive">+¥{{ formatAmount(selectedMember.totalPaid || 0) }}</text>
              </view>
              <view class="amount-row">
                <text class="amount-label">总分摊</text>
                <text class="amount-value negative">-¥{{ formatAmount(selectedMember.totalShared || 0) }}</text>
              </view>
              <view class="amount-divider"></view>
              <view class="amount-row total">
                <text class="amount-label">净额</text>
                <text class="amount-value" :class="{
                  positive: selectedMember.netAmount > 0,
                  negative: selectedMember.netAmount < 0,
                  zero: selectedMember.netAmount === 0
                }">
                  {{ selectedMember.netAmount > 0 ? '+' : '' }}¥{{ formatAmount(Math.abs(selectedMember.netAmount || 0)) }}
                </text>
              </view>
            </view>
            
            <!-- 参与的项目 -->
            <view v-if="memberProjects.length > 0" class="member-projects">
              <text class="projects-title">参与的项目</text>
              
              <view 
                v-for="project in memberProjects" 
                :key="project._id"
                class="member-project"
              >
                <view class="project-summary">
                  <text class="project-name">{{ project.name }}</text>
                  <text class="project-role">
                    {{ getMemberRoleInProject(project, selectedMember._id) }}
                  </text>
                </view>
                <text class="project-amount">
                  {{ getMemberAmountInProject(project, selectedMember._id) }}
                </text>
              </view>
            </view>
            
            <!-- 无参与项目 -->
            <view v-else class="no-projects">
              <uni-icons type="list" size="40" color="#ccc"></uni-icons>
              <text class="no-projects-text">未参与任何项目</text>
            </view>
          </view>
        </scroll-view>
        
        <!-- 操作按钮 -->
        <view class="popup-actions">
          <button class="popup-btn" @click="closeMemberDetail">关闭</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'

// 导入云对象
const activityObj = uniCloud.importObject('activity')
const memberObj = uniCloud.importObject('member')

// 响应式数据
const activityId = ref('')
const activityInfo = ref({
  name: '',
  totalAmount: 0,
  settledAt: null,
  creatorId: ''
})
const members = ref([])
const projects = ref([])
const refreshing = ref(false)

// 弹窗和选中数据
const memberPopup = ref(null)
const selectedMember = ref(null)

// 计算属性
// 平均消费
const averageAmount = computed(() => {
  if (!activityInfo.value.totalAmount || members.value.length === 0) return 0
  return activityInfo.value.totalAmount / members.value.length
})

// 计算每个成员的净额、总支付、总分摊
const calculateMemberExpenses = computed(() => {
  if (!members.value.length || !projects.value.length) return []
  
  // 初始化每个成员的结算数据
  const memberExpenses = members.value.map(member => ({
    ...member,
    totalPaid: 0,
    totalShared: 0,
    netAmount: 0
  }))
  
  // 遍历所有项目，计算每个成员的支付和分摊
  projects.value.forEach(project => {
    const payerId = project.payerId
    const participantIds = project.participantIds || []
    
    // 如果项目没有参与人，默认只有付款人参与
    const actualParticipants = participantIds.length > 0 ? participantIds : [payerId]
    const perPersonAmount = project.amount / actualParticipants.length
    
    // 找到付款人，累加支付金额
    const payer = memberExpenses.find(m => m._id === payerId)
    if (payer) {
      payer.totalPaid += project.amount
    }
    
    // 找到所有参与人，累加分摊金额
    actualParticipants.forEach(participantId => {
      const participant = memberExpenses.find(m => m._id === participantId)
      if (participant) {
        participant.totalShared += perPersonAmount
      }
    })
  })
  
  // 计算每个成员的净额
  memberExpenses.forEach(member => {
    member.netAmount = member.totalPaid - member.totalShared
  })
  
  return memberExpenses
})

// 使用计算后的成员数据
const calculatedMembers = computed(() => calculateMemberExpenses.value)

// 应收总额和人数
const totalReceivable = computed(() => {
  return calculatedMembers.value
    .filter(m => m.netAmount > 0)
    .reduce((sum, m) => sum + (m.netAmount || 0), 0)
})

const receivableCount = computed(() => {
  return calculatedMembers.value.filter(m => m.netAmount > 0).length
})

// 应付总额和人数
const totalPayable = computed(() => {
  return calculatedMembers.value
    .filter(m => m.netAmount < 0)
    .reduce((sum, m) => sum + Math.abs(m.netAmount || 0), 0)
})

const payableCount = computed(() => {
  return calculatedMembers.value.filter(m => m.netAmount < 0).length
})

// 未结清人数
const unpaidCount = computed(() => {
  return calculatedMembers.value.filter(m => m.netAmount !== 0).length
})

// 是否全部结清
const isAllSettled = computed(() => {
  return unpaidCount.value === 0
})

// 按净额排序的成员列表
const sortedMembers = computed(() => {
  return [...calculatedMembers.value].sort((a, b) => {
    // 先按净额排序（应收在前，应付在后）
    if (a.netAmount !== b.netAmount) {
      return b.netAmount - a.netAmount
    }
    // 再按创建者排序
    if (a.isCreator !== b.isCreator) {
      return a.isCreator ? -1 : 1
    }
    // 最后按加入时间
    return new Date(a.joinedAt) - new Date(b.joinedAt)
  })
})

// 页面加载
onLoad((options) => {
  if (options.id) {
    activityId.value = options.id
    loadActivityData()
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

// 加载活动数据
async function loadActivityData() {
  if (!activityId.value) return
  
  uni.showLoading({ title: '加载中...' })
  
  try {
    // 获取用户信息
    const userInfo = uni.getStorageSync('userInfo')
    const userId = userInfo?._id
    
    if (!userId) {
      throw new Error('用户信息异常')
    }
    
    // 获取活动详情
    const params = {
      activityId: activityId.value,
      userId: userId
    }
    
    const res = await activityObj.getActivityDetail(params)
    
    if (res.errCode === 0) {
      const { activity, members: memberList, projects: projectList } = res.data
      
      activityInfo.value = activity
      members.value = memberList || []
      projects.value = projectList || []
      
      console.log('活动详情加载成功:', {
        activity: activityInfo.value,
        members: members.value,
        projects: projects.value,
        calculatedMembers: calculatedMembers.value
      })
      
      // 打印调试信息
      console.log('成员计算数据:', calculatedMembers.value)
    } else {
      throw new Error(res.errMsg)
    }
  } catch (error) {
    console.error('加载活动详情失败:', error)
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

// 显示成员详情
async function showMemberDetail(member) {
  selectedMember.value = member
  memberPopup.value.open()
}

// 关闭成员详情
function closeMemberDetail() {
  selectedMember.value = null
  memberPopup.value.close()
}

// 获取成员在项目中的角色
function getMemberRoleInProject(project, memberId) {
  if (project.payerId === memberId) {
    return '付款人'
  } else if (project.participantIds?.includes(memberId)) {
    return '参与人'
  }
  return '未参与'
}

// 获取成员在项目中的金额
function getMemberAmountInProject(project, memberId) {
  const isPayer = project.payerId === memberId
  const isParticipant = project.participantIds?.includes(memberId)
  
  if (!isPayer && !isParticipant) return ''
  
  const participantCount = project.participantIds?.length || 1
  const perPersonAmount = project.amount / participantCount
  
  if (isPayer) {
    return `支付 ¥${formatAmount(project.amount)}`
  } else {
    return `分摊 ¥${formatAmount(perPersonAmount)}`
  }
}

// 获取成员参与的项目
const memberProjects = computed(() => {
  if (!selectedMember.value) return []
  
  return projects.value.filter(project => {
    return project.payerId === selectedMember.value._id || 
           project.participantIds?.includes(selectedMember.value._id)
  })
})

// 获取成员昵称
function getMemberNickname(memberId) {
  const member = calculatedMembers.value.find(m => m._id === memberId)
  return member ? member.nickname : '未知成员'
}

// 获取项目参与人名称
function getParticipantNames(project) {
  if (!project.participantIds || project.participantIds.length === 0) {
    return '无'
  }
  
  const names = project.participantIds
    .slice(0, 3)
    .map(id => {
      const member = calculatedMembers.value.find(m => m._id === id)
      return member ? member.nickname : '成员'
    })
  
  let result = names.join('、')
  if (project.participantIds.length > 3) {
    result += ` 等${project.participantIds.length}人`
  }
  
  return result
}

// 复制账单摘要
function copySummary() {
  const summary = generateSummaryText()
  
  uni.setClipboardData({
    data: summary,
    success: () => {
      uni.showToast({
        title: '账单已复制',
        icon: 'success'
      })
    },
    fail: () => {
      uni.showToast({
        title: '复制失败',
        icon: 'error'
      })
    }
  })
}

// 生成摘要文本
function generateSummaryText() {
  let text = `【${activityInfo.value.name}】活动账单总结\n`
  text += `结算时间：${formatDateTime(activityInfo.value.settledAt)}\n`
  text += `参与人数：${members.value.length}人\n`
  text += `项目数量：${projects.value.length}个\n`
  text += `总消费：¥${formatAmount(activityInfo.value.totalAmount)}\n`
  text += `人均消费：¥${formatAmount(averageAmount.value)}\n\n`
  
  text += '【成员账单】\n'
  sortedMembers.value.forEach((member, index) => {
    const status = member.netAmount > 0 ? '应收' : member.netAmount < 0 ? '应付' : '已结清'
    const amount = Math.abs(member.netAmount || 0)
    text += `${index + 1}. ${member.nickname}${member.isCreator ? '(创建者)' : ''}：${status} ¥${formatAmount(amount)}\n`
  })
  
  text += '\n【结算说明】\n'
  text += '1. 请根据应收/应付金额进行转账结算\n'
  text += '2. 建议使用微信/支付宝转账\n'
  text += '3. 转账时请备注活动名称\n'
  
  return text
}

// 分享活动
function shareActivity() {
  const shareData = {
    title: `${activityInfo.value.name} - 活动账单`,
    path: `/pages/activity-detail/activity-detail?id=${activityId.value}`,
    success: () => {
      uni.showToast({
        title: '分享成功',
        icon: 'success'
      })
    },
    fail: () => {
      uni.showToast({
        title: '分享失败',
        icon: 'error'
      })
    }
  }
  
  // 微信小程序分享
  uni.share({
    provider: 'weixin',
    scene: 'WXSceneSession',
    type: 0,
    summary: `查看${activityInfo.value.name}的活动账单详情`,
    ...shareData
  })
}

// 返回上一页
function goBack() {
  uni.navigateBack()
}

// 格式化金额
function formatAmount(amount) {
  if (!amount) return '0.00'
  return parseFloat(amount).toFixed(2)
}

// 格式化日期时间
function formatDateTime(timestamp) {
  if (!timestamp) return '未知时间'
  const date = new Date(timestamp)
  
  const year = date.getFullYear()
  const month = (date.getMonth() + 1).toString().padStart(2, '0')
  const day = date.getDate().toString().padStart(2, '0')
  const hours = date.getHours().toString().padStart(2, '0')
  const minutes = date.getMinutes().toString().padStart(2, '0')
  
  return `${year}-${month}-${day} ${hours}:${minutes}`
}

// 格式化时间
function formatTime(timestamp) {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  const month = date.getMonth() + 1
  const day = date.getDate()
  const hours = date.getHours().toString().padStart(2, '0')
  const minutes = date.getMinutes().toString().padStart(2, '0')
  
  return `${month}月${day}日 ${hours}:${minutes}`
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
}

/* 活动头部 */
.activity-header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 40rpx 30rpx;
  color: white;
}

.header-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 15rpx;
}

.activity-name {
  font-size: 40rpx;
  font-weight: bold;
  flex: 1;
  margin-right: 20rpx;
}

.activity-status {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 8rpx 16rpx;
  background-color: rgba(255, 255, 255, 0.2);
  border-radius: 20rpx;
  font-size: 22rpx;
}

.activity-status.settled {
  background-color: rgba(7, 193, 96, 0.8);
}

.status-text {
  font-size: 22rpx;
}

.activity-desc {
  display: block;
  font-size: 24rpx;
  opacity: 0.9;
}

/* 统计卡片 */
.stats-section {
  padding: 30rpx;
  margin-top: -20rpx;
}

.stats-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20rpx;
}

.stat-item {
  background-color: white;
  border-radius: 16rpx;
  padding: 30rpx;
  text-align: center;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.05);
}

.stat-item.highlight {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

.stat-value {
  display: block;
  font-size: 36rpx;
  font-weight: bold;
  margin-bottom: 10rpx;
}

.stat-label {
  font-size: 24rpx;
  color: #999;
}

.stat-item.highlight .stat-label {
  color: rgba(255, 255, 255, 0.9);
}

/* 费用总结 */
.summary-section {
  padding: 0 30rpx 30rpx;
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

.section-subtitle {
  font-size: 24rpx;
  color: #999;
}

.summary-cards {
  display: flex;
  gap: 20rpx;
  margin-bottom: 20rpx;
}

.summary-card {
  flex: 1;
  background-color: white;
  border-radius: 16rpx;
  padding: 25rpx;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.05);
}

.summary-card.positive {
  border-top: 8rpx solid #07c160;
}

.summary-card.negative {
  border-top: 8rpx solid #ff6b6b;
}

.summary-header {
  display: flex;
  align-items: center;
  gap: 10rpx;
  margin-bottom: 15rpx;
}

.summary-title {
  font-size: 26rpx;
  color: #333;
  font-weight: 500;
}

.summary-amount {
  display: block;
  font-size: 36rpx;
  font-weight: bold;
  margin-bottom: 8rpx;
}

.summary-card.positive .summary-amount {
  color: #07c160;
}

.summary-card.negative .summary-amount {
  color: #ff6b6b;
}

.summary-count {
  font-size: 22rpx;
  color: #999;
}

/* 结算状态 */
.settlement-status {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  padding: 20rpx;
  border-radius: 12rpx;
  font-size: 26rpx;
}

.settlement-status.success {
  background-color: #e6f7ee;
  color: #07c160;
}

.settlement-status.pending {
  background-color: #fff7e6;
  color: #ff9500;
}

/* 区块样式 */
.section {
  background-color: white;
  border-radius: 20rpx;
  margin: 0 30rpx 30rpx;
  padding: 30rpx;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.05);
}

/* 成员账单 */
.members-bills {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.member-bill {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 25rpx;
  border-radius: 12rpx;
  background-color: #f9f9f9;
}

.member-bill.creator {
  background-color: #f9f9ff;
  border-left: 8rpx solid #667eea;
}

.member-bill.receivable {
  background-color: #e6f7ee;
}

.member-bill.payable {
  background-color: #fff2f2;
}

.member-bill.settled {
  background-color: #f5f5f5;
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
  background-color: #e0e0e0;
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

.member-name-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
  margin-bottom: 8rpx;
}

.member-name {
  font-size: 28rpx;
  color: #333;
  font-weight: 500;
}

.member-role {
  font-size: 20rpx;
  padding: 4rpx 10rpx;
  border-radius: 12rpx;
  background-color: #f0f3ff;
  color: #667eea;
}

.member-role.pending {
  background-color: #fff7e6;
  color: #ff9500;
}

.member-amounts {
  font-size: 22rpx;
  color: #999;
}

/* 账单金额 */
.bill-amount {
  text-align: right;
}

.amount-label {
  display: block;
  font-size: 22rpx;
  margin-bottom: 5rpx;
}

.bill-amount.positive .amount-label {
  color: #07c160;
}

.bill-amount.negative .amount-label {
  color: #ff6b6b;
}

.bill-amount.zero .amount-label {
  color: #999;
}

.amount-value {
  font-size: 32rpx;
  font-weight: bold;
}

.bill-amount.positive .amount-value {
  color: #07c160;
}

.bill-amount.negative .amount-value {
  color: #ff6b6b;
}

.bill-amount.zero .amount-value {
  color: #999;
}

/* 项目明细 */
.projects-detail {
  display: flex;
  flex-direction: column;
  gap: 25rpx;
}

.project-detail {
  padding: 25rpx;
  background-color: #f9f9f9;
  border-radius: 12rpx;
  border-left: 8rpx solid #667eea;
}

.project-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 20rpx;
}

.project-title {
  flex: 1;
}

.project-name {
  display: block;
  font-size: 28rpx;
  color: #333;
  font-weight: 500;
  margin-bottom: 8rpx;
}

.project-amount {
  font-size: 32rpx;
  color: #ff6b6b;
  font-weight: bold;
}

.project-time {
  font-size: 22rpx;
  color: #999;
}

.project-info {
  display: flex;
  flex-direction: column;
  gap: 15rpx;
}

.info-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.info-label {
  font-size: 24rpx;
  color: #666;
}

.info-value {
  flex: 1;
  font-size: 24rpx;
  color: #333;
}

/* 提示区域 */
.tips-section {
  background-color: #fff7e6;
  border: 1rpx solid #ffd591;
}

.tips-header {
  display: flex;
  align-items: center;
  gap: 10rpx;
  margin-bottom: 20rpx;
}

.tips-title {
  font-size: 28rpx;
  color: #333;
  font-weight: 500;
}

.tips-content {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.tip-item {
  font-size: 24rpx;
  color: #666;
  line-height: 1.4;
}

/* 底部安全区域 */
.bottom-safe-area {
  height: 128rpx;
}

/* 操作栏 */
.action-bar {
	box-sizing: border-box;
  width: 100%;
  position: fixed;
  bottom: 0;
  padding: 20rpx 30rpx 40rpx;
  background-color: white;
  border-top: 1rpx solid #f0f0f0;
  display: flex;
  gap: 20rpx;
  flex-shrink: 0;
}

.action-btn {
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

.action-btn.copy {
  background-color: #f0f3ff;
  color: #667eea;
}

.action-btn.share {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

/* 成员详情弹窗 */
.member-detail-popup {
  background-color: white;
  border-radius: 30rpx 30rpx 0 0;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
}

.popup-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 40rpx 30rpx 20rpx;
  border-bottom: 1rpx solid #f0f0f0;
  flex-shrink: 0;
}

.popup-title {
  font-size: 32rpx;
  color: #333;
  font-weight: bold;
}

.popup-content {
  flex: 1;
  padding: 30rpx;
}

/* 成员详情 */
.detail-header {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-bottom: 30rpx;
}

.detail-avatar {
  width: 100rpx;
  height: 100rpx;
  border-radius: 50%;
  background-color: #e0e0e0;
}

.detail-avatar-placeholder {
  width: 100rpx;
  height: 100rpx;
  border-radius: 50%;
  background-color: #667eea;
  display: flex;
  align-items: center;
  justify-content: center;
}

.detail-info {
  flex: 1;
}

.detail-name {
  display: block;
  font-size: 32rpx;
  color: #333;
  font-weight: bold;
  margin-bottom: 10rpx;
}

.detail-tags {
  display: flex;
  gap: 10rpx;
}

.detail-tag {
  font-size: 20rpx;
  padding: 6rpx 12rpx;
  border-radius: 12rpx;
}

.detail-tag.creator {
  background-color: #f0f3ff;
  color: #667eea;
}

.detail-tag.pending {
  background-color: #fff7e6;
  color: #ff9500;
}

.detail-tag.receivable {
  background-color: #e6f7ee;
  color: #07c160;
}

.detail-tag.payable {
  background-color: #fff2f2;
  color: #ff6b6b;
}

.detail-tag.settled {
  background-color: #f5f5f5;
  color: #999;
}

/* 金额统计 */
.amount-summary {
  background-color: #f9f9f9;
  border-radius: 12rpx;
  padding: 30rpx;
  margin-bottom: 30rpx;
}

.amount-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
}

.amount-row.total {
  margin-top: 20rpx;
  padding-top: 20rpx;
  border-top: 1rpx solid #e0e0e0;
}

.amount-label {
  font-size: 28rpx;
  color: #666;
}

.amount-value {
  font-size: 32rpx;
  font-weight: bold;
}

.amount-value.positive {
  color: #07c160;
}

.amount-value.negative {
  color: #ff6b6b;
}

.amount-value.zero {
  color: #999;
}

/* 成员项目 */
.member-projects {
  margin-bottom: 30rpx;
}

.projects-title {
  display: block;
  font-size: 26rpx;
  color: #999;
  margin-bottom: 20rpx;
}

.member-project {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20rpx 0;
  border-bottom: 1rpx solid #f0f0f0;
}

.member-project:last-child {
  border-bottom: none;
}

.project-summary {
  flex: 1;
}

.project-name {
  display: block;
  font-size: 26rpx;
  color: #333;
  margin-bottom: 5rpx;
}

.project-role {
  font-size: 22rpx;
  color: #999;
}

.project-amount {
  font-size: 26rpx;
  color: #666;
}

/* 无项目 */
.no-projects {
  text-align: center;
  padding: 40rpx 0;
}

.no-projects-text {
  display: block;
  font-size: 26rpx;
  color: #999;
  margin-top: 15rpx;
}

/* 弹窗操作按钮 */
.popup-actions {
  padding: 30rpx;
  border-top: 1rpx solid #f0f0f0;
  flex-shrink: 0;
}

.popup-btn {
  background-color: #667eea;
  color: white;
  border-radius: 12rpx;
  height: 88rpx;
  line-height: 88rpx;
  font-size: 30rpx;
  font-weight: bold;
  width: 100%;
}

.popup-btn::after {
  border: none;
}
</style>