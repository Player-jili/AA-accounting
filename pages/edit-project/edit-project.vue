<!-- pages/edit-project/edit-project.vue -->
<template>
  <view class="container">
    <scroll-view class="content" scroll-y>
      <!-- 项目信息表单 -->
      <view class="form-section">
        <!-- 项目名称 -->
        <view class="form-item">
          <view class="form-label">
            <text class="label-text">项目名称</text>
            <text class="required">*</text>
          </view>
          <input 
            v-model="projectData.name"
            class="form-input"
            placeholder="请输入项目名称"
            placeholder-class="input-placeholder"
            maxlength="50"
            @input="validateForm"
          />
          <text class="input-count">{{ projectData.name.length }}/50</text>
        </view>
        
        <!-- 项目金额 -->
        <view class="form-item">
          <view class="form-label">
            <text class="label-text">项目金额</text>
            <text class="required">*</text>
          </view>
          <view class="amount-input-container">
            <text class="amount-symbol">¥</text>
            <input 
              v-model="projectData.amount"
              class="form-input amount-input"
              type="digit"
              placeholder="0.00"
              placeholder-class="input-placeholder"
              @input="validateForm"
            />
          </view>
          <text v-if="perPersonAmount > 0" class="per-person-amount">
            每人分摊 ¥{{ formatAmount(perPersonAmount) }}
          </text>
        </view>
        
        <!-- 付款人 -->
        <view class="form-item">
          <view class="form-label">
            <text class="label-text">付款人</text>
            <text class="required">*</text>
          </view>
          <view class="selector-item" @click="showPayerSelector">
            <view v-if="selectedPayer" class="selected-item">
              <image 
                v-if="selectedPayer.avatar" 
                :src="selectedPayer.avatar" 
                class="selected-avatar"
              ></image>
              <view v-else class="selected-avatar-placeholder">
                <uni-icons type="person" size="16" color="#fff"></uni-icons>
              </view>
              <text class="selected-text">{{ selectedPayer.nickname }}</text>
            </view>
            <view v-else class="selector-placeholder">
              <text>请选择付款人</text>
            </view>
            <uni-icons type="arrowright" size="16" color="#999"></uni-icons>
          </view>
        </view>
        
        <!-- 参与人 -->
        <view class="form-item">
          <view class="form-label">
            <text class="label-text">参与人</text>
            <text class="required">*</text>
          </view>
          <view class="selector-item" @click="showParticipantSelector">
            <view v-if="selectedParticipants.length > 0" class="selected-items">
              <!-- <view class="selected-count">
                <text>已选择 {{ selectedParticipants.length }} 人</text>
                <text class="count-badge">{{ selectedParticipants.length }}</text>
              </view> -->
              <view class="selected-preview">
                <view 
                  v-for="(participant, index) in selectedParticipants.slice(0, 3)" 
                  :key="participant._id"
                  class="participant-preview"
                >
                  <text class="participant-name">{{ participant.nickname }}</text>
                  <text v-if="index < 2 && index < selectedParticipants.length - 1" class="separator">,</text>
                </view>
                <text v-if="selectedParticipants.length > 3" class="more-text">等</text>
                <text class="count-badge">{{ selectedParticipants.length }}人</text>
              </view>
            </view>
            <view v-else class="selector-placeholder">
              <text>请选择参与人</text>
            </view>
            <uni-icons type="arrowright" size="16" color="#999"></uni-icons>
          </view>
        </view>
        
        <!-- 参与人列表预览 -->
        <view v-if="selectedParticipants.length > 0" class="participant-preview-section">
          <view class="section-title">参与人列表</view>
          <view class="participant-list">
            <view 
              v-for="participant in selectedParticipants" 
              :key="participant._id"
              class="participant-item"
            >
              <image 
                v-if="participant.avatar" 
                :src="participant.avatar" 
                class="participant-avatar"
              ></image>
              <view v-else class="participant-avatar-placeholder">
                <uni-icons type="person" size="14" color="#fff"></uni-icons>
              </view>
              <text class="participant-name">{{ participant.nickname }}</text>
              <text v-if="participant._id === projectData.payerId" class="payer-tag">付款人</text>
            </view>
          </view>
        </view>
      </view>
      
      <!-- 表单验证提示 -->
      <view v-if="validationErrors.length > 0" class="validation-errors">
        <view v-for="error in validationErrors" :key="error" class="error-item">
          <uni-icons type="info" size="14" color="#ff6b6b"></uni-icons>
          <text class="error-text">{{ error }}</text>
        </view>
      </view>
      
      <!-- 删除项目按钮（编辑模式） -->
      <view v-if="isEditMode && !isSettled" class="delete-section">
        <button class="delete-btn" @click="showDeleteConfirm">
          <uni-icons type="trash" size="18" color="#fff"></uni-icons>
          删除项目
        </button>
      </view>
    </scroll-view>
    
    <!-- 底部保存按钮 -->
    <view class="bottom-bar">
      <button 
        class="save-btn" 
        :class="{ disabled: !canSave }"
        :disabled="!canSave"
        @click="saveProject"
      >
        {{ isEditMode ? '保存修改' : '创建项目' }}
      </button>
    </view>
    
    <!-- 付款人选择器 -->
    <uni-popup ref="payerPopup" type="bottom">
      <view class="selector-popup">
        <view class="popup-header">
          <text class="popup-title">选择付款人</text>
          <uni-icons 
            type="close" 
            size="20" 
            color="#999"
            @click="closePayerSelector"
          ></uni-icons>
        </view>
        
        <scroll-view class="selector-list" scroll-y>
          <view 
            v-for="member in availableMembers" 
            :key="member._id"
            class="selector-item"
            :class="{ selected: member._id === projectData.payerId }"
            @click="selectPayer(member)"
          >
            <view class="member-info">
              <image 
                v-if="member.avatar" 
                :src="member.avatar" 
                class="member-avatar"
              ></image>
              <view v-else class="member-avatar-placeholder">
                <uni-icons type="person" size="18" color="#fff"></uni-icons>
              </view>
              <text class="member-nickname">{{ member.nickname }}</text>
              <text v-if="member.isCreator" class="member-tag">创建者</text>
              <text v-else-if="member.memberStatus === 0" class="member-tag pending">待认领</text>
            </view>
            <uni-icons 
              v-if="member._id === projectData.payerId"
              type="checkmark" 
              size="18" 
              color="#667eea"
            ></uni-icons>
          </view>
          
          <view v-if="availableMembers.length === 0" class="empty-selector">
            <text>暂无成员</text>
          </view>
        </scroll-view>
      </view>
    </uni-popup>
    
    <!-- 参与人选择器 -->
    <uni-popup ref="participantPopup" type="bottom">
      <view class="selector-popup participant-selector">
        <view class="popup-header">
          <text class="popup-title">选择参与人</text>
          <view class="popup-actions">
            <view class="action-btn" @click="selectAllParticipants">
              <text>全选</text>
            </view>
            <uni-icons 
              type="close" 
              size="20" 
              color="#999"
              @click="closeParticipantSelector"
            ></uni-icons>
          </view>
        </view>
        
        <scroll-view class="selector-list" scroll-y>
          <view 
            v-for="member in availableMembers" 
            :key="member._id"
            class="selector-item"
            :class="{ selected: isParticipantSelected(member._id) }"
            @click="toggleParticipant(member)"
          >
            <view class="member-info">
              <image 
                v-if="member.avatar" 
                :src="member.avatar" 
                class="member-avatar"
              ></image>
              <view v-else class="member-avatar-placeholder">
                <uni-icons type="person" size="18" color="#fff"></uni-icons>
              </view>
              <text class="member-nickname">{{ member.nickname }}</text>
              <text v-if="member.isCreator" class="member-tag">创建者</text>
              <text v-else-if="member.memberStatus === 0" class="member-tag pending">待认领</text>
            </view>
            <view class="checkbox">
              <view v-if="isParticipantSelected(member._id)" class="checkbox-checked">
                <uni-icons type="checkmark" size="14" color="#fff"></uni-icons>
              </view>
              <view v-else class="checkbox-unchecked"></view>
            </view>
          </view>
          
          <view v-if="availableMembers.length === 0" class="empty-selector">
            <text>暂无成员</text>
          </view>
        </scroll-view>
        
        <view class="selector-footer">
          <text class="selected-count-text">已选择 {{ projectData.participantIds.length }} 人</text>
          <button class="confirm-btn" @click="confirmParticipants">确定</button>
        </view>
      </view>
    </uni-popup>
    
    <!-- 删除确认弹窗 -->
    <uni-popup ref="deletePopup" type="dialog">
      <uni-popup-dialog 
        type="warn"
        title="删除项目"
        content="确定要删除此项目吗？删除后相关金额将重新计算。"
        confirmText="删除"
        cancelText="取消"
        @confirm="deleteProject"
        @close="cancelDelete"
      ></uni-popup-dialog>
    </uni-popup>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'

// 导入云对象
const projectObj = uniCloud.importObject('project')
const memberObj = uniCloud.importObject('member')
const activityObj = uniCloud.importObject('activity')

// 响应式数据
const activityId = ref('')
const projectId = ref('')
const isEditMode = ref(false)
const pageTitle = ref('添加项目')

// 项目数据
const projectData = ref({
  name: '',
  amount: '',
  payerId: '',
  participantIds: []
})

// 成员数据
const availableMembers = ref([])
const selectedPayer = ref(null)
const selectedParticipants = ref([])

// 页面状态
const loading = ref(false)
const validationErrors = ref([])
const isSettled = ref(false)

// 弹窗引用
const payerPopup = ref(null)
const participantPopup = ref(null)
const deletePopup = ref(null)

// 计算属性
const perPersonAmount = computed(() => {
  if (!projectData.value.amount || selectedParticipants.value.length === 0) {
    return 0
  }
  const amount = parseFloat(projectData.value.amount)
  if (isNaN(amount) || amount <= 0) {
    return 0
  }
  return amount / selectedParticipants.value.length
})

const canSave = computed(() => {
  return projectData.value.name.trim() &&
         projectData.value.amount &&
         parseFloat(projectData.value.amount) > 0 &&
         projectData.value.payerId &&
         projectData.value.participantIds.length > 0 &&
         validationErrors.value.length === 0
})

// 弹窗内选中的参与人数量（实时更新）
const selectedCountInPopup = computed(() => {
  return projectData.value.participantIds.length
})

// 页面加载
onLoad(async (options) => {
  if (options.activityId) {
    activityId.value = options.activityId
    await initPage()
    
    if (options.projectId) {
      projectId.value = options.projectId
      isEditMode.value = true
      pageTitle.value = '编辑项目'
      await loadProjectDetail()
    }
  } else {
    uni.showToast({
      title: '参数错误',
      icon: 'error'
    })
    setTimeout(() => {
      uni.navigateBack()
    }, 1500)
  }
})

// 初始化页面
async function initPage() {
  await loadActivityMembers()
  await checkActivityStatus()
}

// 检查活动状态
async function checkActivityStatus() {
  try {
    const userInfo = uni.getStorageSync('userInfo')
    if (!userInfo || !userInfo._id) return
    
    const res = await activityObj.getActivityDetail({
      activityId: activityId.value,
      userId: userInfo._id
    })
    
    if (res.errCode === 0) {
      isSettled.value = res.data.activity.status === 2 || res.data.activity.isSettled
    }
  } catch (error) {
    console.error('检查活动状态失败:', error)
  }
}

// 加载活动成员
async function loadActivityMembers() {
  try {
    const res = await memberObj.getAllMembers(activityId.value)
    
    if (res.errCode === 0) {
      availableMembers.value = res.data
    } else {
      throw new Error(res.errMsg)
    }
  } catch (error) {
    console.error('加载活动成员失败:', error)
    uni.showToast({
      title: '加载成员失败',
      icon: 'error'
    })
  }
}

// 加载项目详情
async function loadProjectDetail() {
  if (!projectId.value) {
    console.error('项目ID为空，无法加载详情');
    uni.showToast({
      title: '项目ID无效',
      icon: 'error'
    });
    setTimeout(() => {
      uni.navigateBack();
    }, 1500);
    return;
  }
  
  uni.showLoading({ title: '加载中...' });
  
  try {
    console.log('开始加载项目详情，项目ID:', projectId.value);
    
    const res = await projectObj.getProjectDetail(projectId.value);
    console.log('项目详情接口返回:', res);
    
    if (res.errCode === 0) {
      const project = res.data;
      console.log('接口返回的项目数据:', project);
      console.log('关键字段检查:');
      console.log('- 项目名称:', project.name, '类型:', typeof project.name);
      console.log('- 项目金额:', project.amount, '类型:', typeof project.amount);
      console.log('- 付款人ID:', project.payerId);
      console.log('- 付款人信息:', project.payerInfo);
      console.log('- 参与人ID列表:', project.participantIds);
      console.log('- 参与人信息:', project.participantInfos);
      
      // 安全地填充项目数据
      projectData.value = {
        name: project.name || '',
        amount: project.amount !== undefined && project.amount !== null 
          ? String(project.amount) 
          : '0',
        payerId: project.payerId || '',
        participantIds: Array.isArray(project.participantIds) 
          ? [...project.participantIds] 
          : []
      };
      
      console.log('填充后的项目表单数据:', projectData.value);
      
      // 设置付款人
      if (project.payerInfo && project.payerInfo._id) {
        selectedPayer.value = {
          _id: project.payerInfo._id,
          nickname: project.payerInfo.nickname || '未知成员',
          avatar: project.payerInfo.avatar || '',
          isCreator: project.payerInfo.isCreator || false,
          memberStatus: project.payerInfo.memberStatus || 0
        };
        console.log('设置的付款人:', selectedPayer.value);
      } else {
        selectedPayer.value = null;
        console.warn('付款人信息无效');
      }
      
      // 设置参与人
      if (Array.isArray(project.participantInfos)) {
        selectedParticipants.value = project.participantInfos
          .filter(info => info && info._id) // 过滤无效数据
          .map(info => ({
            _id: info._id,
            nickname: info.nickname || '未知成员',
            avatar: info.avatar || '',
            isCreator: info.isCreator || false,
            memberStatus: info.memberStatus || 0
          }));
        console.log('设置的参与人列表:', selectedParticipants.value);
      } else {
        selectedParticipants.value = [];
        console.warn('参与人信息无效或不是数组');
      }
      
      // 验证表单
      validateForm();
      
      console.log('项目详情加载完成');
      
    } else {
      console.error('项目详情接口返回错误:', res.errMsg);
      throw new Error(res.errMsg);
    }
  } catch (error) {
    console.error('加载项目详情失败:', error);
    uni.showToast({
      title: `加载失败: ${error.message}`,
      icon: 'error',
      duration: 3000
    });
    
    // 返回上一页
    setTimeout(() => {
      uni.navigateBack();
    }, 1500);
  } finally {
    uni.hideLoading();
  }
}

// 显示付款人选择器
function showPayerSelector() {
  if (isSettled.value) {
    uni.showToast({
      title: '活动已结束，无法修改',
      icon: 'none'
    })
    return
  }
  
  payerPopup.value.open()
}

// 关闭付款人选择器
function closePayerSelector() {
  payerPopup.value.close()
}

// 选择付款人
function selectPayer(member) {
  projectData.value.payerId = member._id
  selectedPayer.value = member
  
  // 确保付款人在参与人列表中
  if (!projectData.value.participantIds.includes(member._id)) {
    projectData.value.participantIds.push(member._id)
    
    // 更新选中的参与人列表
    if (!selectedParticipants.value.some(p => p._id === member._id)) {
      selectedParticipants.value.push(member)
    }
  }
  
  closePayerSelector()
  validateForm()
}

// 显示参与人选择器
function showParticipantSelector() {
  if (isSettled.value) {
    uni.showToast({
      title: '活动已结束，无法修改',
      icon: 'none'
    })
    return
  }
  
  // 打开弹窗前确保数据同步
  if (projectData.value.payerId && 
      !projectData.value.participantIds.includes(projectData.value.payerId)) {
    projectData.value.participantIds.push(projectData.value.payerId)
  }
  
  participantPopup.value.open()
}

// 关闭参与人选择器
function closeParticipantSelector() {
  participantPopup.value.close()
}

// 检查是否选中参与人
function isParticipantSelected(memberId) {
  return projectData.value.participantIds.includes(memberId)
}

// 切换参与人选择
function toggleParticipant(member) {
  const index = projectData.value.participantIds.indexOf(member._id)
  
  if (index === -1) {
    // 添加参与人
    projectData.value.participantIds.push(member._id)
  } else {
    // 移除参与人（但不能移除付款人）
    if (member._id === projectData.value.payerId) {
      uni.showToast({
        title: '不能移除付款人',
        icon: 'none'
      })
      return
    }
    projectData.value.participantIds.splice(index, 1)
  }
  
  // 如果选中的付款人不在参与人列表中，自动添加
  if (projectData.value.payerId && 
      !projectData.value.participantIds.includes(projectData.value.payerId)) {
    projectData.value.participantIds.push(projectData.value.payerId)
  }
}

// 全选参与人
function selectAllParticipants() {
  projectData.value.participantIds = availableMembers.value.map(member => member._id)
  
  // 确保付款人被选中
  if (projectData.value.payerId && !projectData.value.participantIds.includes(projectData.value.payerId)) {
    projectData.value.participantIds.push(projectData.value.payerId)
  }
}

// 确认参与人选择
function confirmParticipants() {
  // 更新选中的参与人列表
  selectedParticipants.value = availableMembers.value.filter(member => 
    projectData.value.participantIds.includes(member._id)
  )
  
  // 验证表单
  validateForm()
  
  closeParticipantSelector()
}

// 验证表单
function validateForm() {
  const errors = []
  
  // 验证项目名称
  if (!projectData.value.name.trim()) {
    errors.push('请填写项目名称')
  } else if (projectData.value.name.trim().length > 50) {
    errors.push('项目名称不能超过50个字符')
  }
  
  // 验证金额
  const amount = parseFloat(projectData.value.amount)
  if (!projectData.value.amount || isNaN(amount) || amount <= 0) {
    errors.push('请填写有效的金额（大于0）')
  }
  
  // 验证付款人
  if (!projectData.value.payerId) {
    errors.push('请选择付款人')
  }
  
  // 验证参与人
  if (projectData.value.participantIds.length === 0) {
    errors.push('请选择至少一个参与人')
  }
  
  // 验证付款人是否在参与人列表中
  if (projectData.value.payerId && 
      !projectData.value.participantIds.includes(projectData.value.payerId)) {
    errors.push('付款人必须在参与人列表中')
  }
  
  validationErrors.value = errors
}

// 保存项目
async function saveProject() {
  if (!canSave.value || loading.value) return
  
  validateForm()
  if (validationErrors.value.length > 0) {
    return
  }
  
  loading.value = true
  uni.showLoading({ 
    title: isEditMode.value ? '保存中...' : '创建中...',
    mask: true 
  })
  
  try {
    const userInfo = uni.getStorageSync('userInfo')
    if (!userInfo || !userInfo._id) {
      throw new Error('用户信息异常')
    }
    
    const params = {
      activityId: activityId.value,
      projectData: {
        name: projectData.value.name.trim(),
        amount: parseFloat(projectData.value.amount),
        payerId: projectData.value.payerId,
        participantIds: projectData.value.participantIds
      },
      userId: userInfo._id
    }
    
    let res
    if (isEditMode.value) {
      params.projectId = projectId.value
      res = await projectObj.updateProject(params)
    } else {
      res = await projectObj.createProject(params)
    }
    
    if (res.errCode === 0) {
      uni.showToast({
        title: res.msg,
        icon: 'success'
      })
      
      // 返回活动页面
      setTimeout(() => {
        uni.navigateBack()
      }, 1500)
    } else {
      throw new Error(res.errMsg)
    }
  } catch (error) {
    console.error('保存项目失败:', error)
    uni.showToast({
      title: error.message || '保存失败',
      icon: 'error',
      duration: 3000
    })
  } finally {
    loading.value = false
    uni.hideLoading()
  }
}

// 显示删除确认
function showDeleteConfirm() {
  if (isSettled.value) {
    uni.showToast({
      title: '活动已结束，无法删除',
      icon: 'none'
    })
    return
  }
  
  deletePopup.value.open()
}

// 取消删除
function cancelDelete() {
  deletePopup.value.close()
}

// 删除项目
async function deleteProject() {
  uni.showLoading({ title: '删除中...' })
  
  try {
    const res = await projectObj.deleteProject(projectId.value)
    
    if (res.errCode === 0) {
      uni.showToast({
        title: '删除成功',
        icon: 'success'
      })
      
      // 返回活动页面
      setTimeout(() => {
        uni.navigateBack()
      }, 1500)
    } else {
      throw new Error(res.errMsg)
    }
  } catch (error) {
    console.error('删除项目失败:', error)
    uni.showToast({
      title: error.message || '删除失败',
      icon: 'error'
    })
  } finally {
    deletePopup.value.close()
    uni.hideLoading()
  }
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
  box-sizing: border-box;
}

/* 表单区块 */
.form-section {
  background-color: white;
  border-radius: 20rpx;
  padding: 30rpx;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.05);
}

/* 表单项目 */
.form-item {
  margin-bottom: 40rpx;
  position: relative;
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

.amount-input-container {
  display: flex;
  align-items: center;
  background-color: #f8f8f8;
  border-radius: 12rpx;
  padding: 0 30rpx;
  height: 88rpx;
}

.amount-symbol {
  font-size: 32rpx;
  color: #333;
  font-weight: bold;
  margin-right: 15rpx;
}

.amount-input {
  flex: 1;
  background: none;
  padding: 0;
  height: auto;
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

.per-person-amount {
  display: block;
  margin-top: 15rpx;
  font-size: 24rpx;
  color: #666;
  text-align: right;
}

/* 选择器项目 */
.selector-item {
  height: 88rpx;
  background-color: #f8f8f8;
  border-radius: 12rpx;
  padding: 0 30rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.selected-item {
  display: flex;
  align-items: center;
  flex: 1;
}

.selected-avatar {
  width: 50rpx;
  height: 50rpx;
  border-radius: 50%;
  margin-right: 15rpx;
  background-color: #e0e0e0;
}

.selected-avatar-placeholder {
  width: 50rpx;
  height: 50rpx;
  border-radius: 50%;
  background-color: #667eea;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 15rpx;
}

.selected-text {
  font-size: 28rpx;
  color: #333;
}

.selected-items {
  flex: 1;
}

.selected-count {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10rpx;
}

.count-badge {
  font-size: 22rpx;
  color: white;
  background-color: #667eea;
  padding: 4rpx 12rpx;
  border-radius: 20rpx;
  margin-left: 8rpx;
}

.selected-preview {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
}

.participant-preview {
  display: inline-flex;
  align-items: center;
}

.participant-name {
  font-size: 24rpx;
  color: #666;
}

.separator {
  margin-right: 8rpx;
  color: #999;
}

.more-text {
  font-size: 24rpx;
  color: #999;
  margin-left: 5rpx;
}

.selector-placeholder {
  flex: 1;
}

.selector-placeholder text {
  font-size: 28rpx;
  color: #ccc;
}

/* 参与人预览区域 */
.participant-preview-section {
  margin-top: 30rpx;
  padding-top: 30rpx;
  border-top: 1rpx solid #f0f0f0;
}

.section-title {
  font-size: 26rpx;
  color: #999;
  margin-bottom: 20rpx;
}

.participant-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.participant-item {
  display: flex;
  align-items: center;
  gap: 15rpx;
}

.participant-avatar {
  width: 60rpx;
  height: 60rpx;
  border-radius: 50%;
  background-color: #e0e0e0;
}

.participant-avatar-placeholder {
  width: 60rpx;
  height: 60rpx;
  border-radius: 50%;
  background-color: #667eea;
  display: flex;
  align-items: center;
  justify-content: center;
}

.participant-name {
  flex: 1;
  font-size: 26rpx;
  color: #333;
}

.payer-tag {
  font-size: 22rpx;
  color: #667eea;
  background-color: #f0f3ff;
  padding: 6rpx 12rpx;
  border-radius: 12rpx;
}

/* 表单验证错误 */
.validation-errors {
  background-color: #fff2f2;
  border-radius: 12rpx;
  padding: 25rpx 30rpx;
  margin-top: 30rpx;
}

.error-item {
  display: flex;
  align-items: flex-start;
  gap: 10rpx;
  margin-bottom: 10rpx;
}

.error-item:last-child {
  margin-bottom: 0;
}

.error-text {
  flex: 1;
  font-size: 24rpx;
  color: #ff6b6b;
  line-height: 1.4;
}

/* 删除区域 */
.delete-section {
  margin-top: 40rpx;
}

.delete-btn {
  background-color: #ff6b6b;
  color: white;
  border-radius: 12rpx;
  height: 88rpx;
  line-height: 88rpx;
  font-size: 28rpx;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
}

.delete-btn::after {
  border: none;
}

/* 底部保存按钮 */
.bottom-bar {
  padding: 20rpx 30rpx 40rpx;
  background-color: white;
  border-top: 1rpx solid #f0f0f0;
  flex-shrink: 0;
}

.save-btn {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-radius: 12rpx;
  height: 88rpx;
  line-height: 88rpx;
  font-size: 32rpx;
  font-weight: bold;
  width: 100%;
}

.save-btn.disabled {
  background: #ccc;
  color: #999;
}

.save-btn::after {
  border: none;
}

/* 选择器弹窗 - 修复布局 */
.selector-popup {
  background-color: white;
  border-radius: 30rpx 30rpx 0 0;
  height: 70vh;
  max-height: 70vh;
  display: flex;
  flex-direction: column;
  position: relative;
}

.participant-selector {
  height: 70vh;
  max-height: 70vh;
}

.popup-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 40rpx 30rpx 25rpx;
  border-bottom: 1rpx solid #f0f0f0;
  flex-shrink: 0;
}

.participant-selector .popup-header {
  justify-content: flex-end;
}

.popup-title {
  font-size: 32rpx;
  color: #333;
  font-weight: bold;
}

.popup-actions {
  display: flex;
  align-items: center;
  gap: 30rpx;
}

.action-btn {
  padding: 10rpx 20rpx;
  font-size: 28rpx;
  color: #667eea;
}

.selector-list {
  flex: 1;
  overflow-y: auto;
  padding: 0 30rpx;
  box-sizing: border-box;
}

.selector-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 25rpx ;
  border-bottom: 1rpx solid #f0f0f0;
}

.selector-item:last-child {
  border-bottom: none;
}

.selector-item.selected {
  background-color: #f9f9ff;
  border-radius: 12rpx;
  padding: 25rpx 20rpx;
}

.member-info {
  display: flex;
  align-items: center;
  flex: 1;
  gap: 15rpx;
}

.member-avatar {
  width: 60rpx;
  height: 60rpx;
  border-radius: 50%;
  background-color: #e0e0e0;
}

.member-avatar-placeholder {
  width: 60rpx;
  height: 60rpx;
  border-radius: 50%;
  background-color: #667eea;
  display: flex;
  align-items: center;
  justify-content: center;
}

.member-nickname {
  flex: 1;
  font-size: 28rpx;
  color: #333;
}

.member-tag {
  font-size: 22rpx;
  color: #999;
  background-color: #f5f5f5;
  padding: 4rpx 12rpx;
  border-radius: 12rpx;
}

.member-tag.pending {
  color: #ff9500;
  background-color: #fff7e6;
}

.checkbox {
  width: 36rpx;
  height: 36rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.checkbox-checked {
  width: 36rpx;
  height: 36rpx;
  border-radius: 50%;
  background-color: #667eea;
  display: flex;
  align-items: center;
  justify-content: center;
}

.checkbox-unchecked {
  width: 36rpx;
  height: 36rpx;
  border-radius: 50%;
  border: 2rpx solid #ddd;
}

.empty-selector {
  text-align: center;
  padding: 100rpx 0;
  color: #999;
  font-size: 28rpx;
}

.selector-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20rpx 30rpx;
  border-top: 1rpx solid #f0f0f0;
  background-color: white;
  flex-shrink: 0;
}

.selected-count-text {
  font-size: 28rpx;
  color: #333;
}

.confirm-btn {
  width: 60%;
  background-color: #667eea;
  color: white;
  border-radius: 12rpx;
  height: 72rpx;
  line-height: 72rpx;
  font-size: 28rpx;
  padding: 0 40rpx;
}

.confirm-btn::after {
  border: none;
}

/* 覆盖uni-popup的默认样式 */
:deep(.uni-popup) {
  display: flex;
  align-items: flex-end;
}

:deep(.uni-popup__wrapper) {
  width: 100%;
}

:deep(.uni-popup__wrapper-box) {
  border-radius: 30rpx 30rpx 0 0;
  overflow: hidden;
  margin: 0;
}

/* 确保弹窗内容不会超出屏幕 */
.selector-popup {
  box-sizing: border-box;
}

/* 底部安全区域适配 */
@media (max-height: 800px) {
  .selector-popup {
    height: 85vh;
    max-height: 85vh;
  }
  
  .participant-selector {
    height: 85vh;
    max-height: 85vh;
  }
}

/* 小屏幕适配 */
@media (max-height: 600px) {
  .selector-popup {
    height: 90vh;
    max-height: 90vh;
  }
  
  .participant-selector {
    height: 90vh;
    max-height: 90vh;
  }
}
</style>