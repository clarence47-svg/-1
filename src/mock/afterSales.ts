import { delay, http, HttpResponse } from 'msw'
import type {
  AfterSalesActivity,
  AfterSalesApprovePayload,
  AfterSalesCancelPayload,
  AfterSalesDetail,
  AfterSalesExceptionPayload,
  AfterSalesListItem,
  AfterSalesListResponse,
  AfterSalesProductionPayload,
  AfterSalesQueryParams,
  AfterSalesRejectPayload,
  AfterSalesStatus,
  AfterSalesSummary,
  AfterSalesType,
  CompleteAfterSalesPayload,
  CreateAfterSalesPayload,
  InspectionPayload,
  ReplenishmentPayload,
  ReworkPayload,
  ReturnReceiptPayload,
  TechnicalReconfirmationPayload,
} from '../types/afterSales'
import { orders, upsertAfterSalesOrderRecord } from './orderData'
import { getAvailableFinishedProductQuantity } from './warehouse'
import { appendAfterSalesTechnicalPreparation } from './technicalPreparation'
import {
  getAfterSalesSourceLabel,
  onAfterSalesShipmentCompleted,
  onAfterSalesTechnicalConfirmed,
  onAfterSalesWorkflowStage,
} from './afterSalesWorkflow'

const permissions = {
  canCreateAfterSales: true,
  canApproveAfterSales: true,
  canRejectAfterSales: true,
  canReceiveReturn: true,
  canInspectAfterSales: true,
  canRequestTechnicalReconfirmation: true,
  canCreateRework: true,
  canCreateReplenishment: true,
  canCreateAfterSalesProduction: true,
  canCreateAfterSalesShipment: true,
  canHandleAfterSalesException: true,
  canCompleteAfterSales: true,
  canCancelAfterSales: true,
}

const orderMeta: Record<string, { contractQuantity: number; shippedQuantity: number; technicalVersion: string }> = {
  O001: { contractQuantity: 100, shippedQuantity: 80, technicalVersion: 'V2' },
  O002: { contractQuantity: 80, shippedQuantity: 40, technicalVersion: 'V1' },
  O003: { contractQuantity: 100, shippedQuantity: 100, technicalVersion: 'V1' },
  O004: { contractQuantity: 50, shippedQuantity: 20, technicalVersion: 'V1' },
  O005: { contractQuantity: 60, shippedQuantity: 60, technicalVersion: 'V1' },
  O006: { contractQuantity: 30, shippedQuantity: 30, technicalVersion: 'V1' },
  O007: { contractQuantity: 40, shippedQuantity: 15, technicalVersion: 'V1' },
  O008: { contractQuantity: 25, shippedQuantity: 10, technicalVersion: 'V1' },
}

const activity = (
  id: string,
  time: string,
  operator: string,
  action: string,
  detail: string,
  tone: AfterSalesActivity['tone'] = 'default',
): AfterSalesActivity => ({ id, time, operator, action, detail, tone })

const createSeed = (input: {
  afterSalesNo: string
  orderId: string
  type: AfterSalesType
  quantity: number
  status: AfterSalesStatus
  currentStage: AfterSalesDetail['currentStage']
  owner: string
  createdAt: string
  updatedAt: string
  expectedCompletionDate: string
  issueType: string
  issueDescription: string
  overrides?: Partial<AfterSalesDetail>
}): AfterSalesDetail => {
  const order = orders.find((item) => item.id === input.orderId) ?? orders[0]
  const meta = orderMeta[order.id] ?? { contractQuantity: order.contractQuantity, shippedQuantity: 0, technicalVersion: 'V1' }
  return {
    id: input.afterSalesNo,
    afterSalesNo: input.afterSalesNo,
    orderId: order.id,
    orderNo: order.orderNo,
    customerName: order.customerName,
    productName: order.productName,
    type: input.type,
    quantity: input.quantity,
    status: input.status,
    currentStage: input.currentStage,
    owner: input.owner,
    createdAt: input.createdAt,
    updatedAt: input.updatedAt,
    expectedCompletionDate: input.expectedCompletionDate,
    isOverdue: false,
    contractQuantity: meta.contractQuantity,
    executionQuantity: order.executionQuantity,
    shippedQuantity: meta.shippedQuantity,
    technicalVersion: meta.technicalVersion,
    completionResult: '',
    completedAt: null,
    application: {
      issueType: input.issueType,
      issueDescription: input.issueDescription,
      customerFeedbackAt: input.createdAt,
      customerContact: '赵经理',
      contactPhone: '13800138001',
      attachments: [`${input.afterSalesNo}-客户反馈.jpg`],
      applicant: '销售 · 张三',
      appliedAt: input.createdAt,
      remark: '',
    },
    approvals: [],
    returnReceipts: [],
    inspections: [],
    technicalRecords: [],
    reworks: [],
    replenishments: [],
    shipments: [],
    exceptions: [],
    activities: [activity(`ACT-${input.afterSalesNo}-1`, input.createdAt, '销售 · 张三', `创建${input.type === 'repair' ? '退修' : '补货'}申请`, `数量：${input.quantity}`)],
    inventoryAvailability: {
      afterSalesId: input.afterSalesNo,
      productName: order.productName,
      requiredQuantity: input.quantity,
      availableProductQuantity: getAvailableFinishedProductQuantity(order.productName),
      sufficient: getAvailableFinishedProductQuantity(order.productName) >= input.quantity,
      checkedAt: input.updatedAt,
    },
    permissions,
    ...input.overrides,
  }
}

const afterSalesTasks: AfterSalesDetail[] = [
  createSeed({
    afterSalesNo: 'AS202608008', orderId: 'O008', type: 'replenishment', quantity: 2, status: 'exception', currentStage: 'exception_handling',
    owner: '周航', createdAt: '2026-08-06 14:10', updatedAt: '2026-08-11 08:45', expectedCompletionDate: '2026-08-10',
    issueType: '交付短缺', issueDescription: '客户复核后发现随货配件少 2 件。',
    overrides: {
      exceptions: [{ id: 'ASE008', type: '发货异常', relatedBusiness: '售后补货发货', description: '物流揽收超时，客户要求今天给出处理结果', occurredAt: '2026-08-11 08:45', owner: '周航', status: 'processing', result: '', completedAt: null }],
      replenishments: [{ id: 'ASR008', mode: 'inventory', quantity: 2, availableQuantity: 10, taskNo: 'KC-AS202608008', technicalVersion: 'V1', status: 'ready', createdAt: '2026-08-07 10:00', owner: '周航', remark: '', sourceType: 'after_sales', sourceId: 'AS202608008' }],
      activities: [
        activity('ACT-AS008-3', '2026-08-11 08:45', '周航', '登记发货异常', '物流揽收超时', 'danger'),
        activity('ACT-AS008-2', '2026-08-07 10:00', '周航', '从成品库存创建补货任务', '数量：2', 'success'),
        activity('ACT-AS008-1', '2026-08-06 14:10', '销售 · 张三', '创建补货申请', '数量：2'),
      ],
    },
  }),
  createSeed({
    afterSalesNo: 'AS202608007', orderId: 'O006', type: 'repair', quantity: 1, status: 'completed', currentStage: 'completed',
    owner: '孙杰', createdAt: '2026-08-01 09:20', updatedAt: '2026-08-06 16:20', expectedCompletionDate: '2026-08-08',
    issueType: '传感器校准', issueDescription: '设备到场后检测值存在轻微偏差，需要返厂校准。',
    overrides: {
      completedAt: '2026-08-06 16:20', completionResult: '完成校准并发回客户，客户确认运行正常。',
      approvals: [{ id: 'ASA007', result: 'approved', operator: '管理员 · 李四', operatedAt: '2026-08-01 10:05', reason: '', remark: '' }],
      returnReceipts: [{ id: 'ASRR007', requestedQuantity: 1, actualQuantity: 1, receivedAt: '2026-08-02 09:10', receiver: '仓库 · 王五', appearanceStatus: '完好', packageStatus: '完好', attachments: [], differenceDescription: '', remark: '' }],
      inspections: [{ id: 'ASI007', inspectedQuantity: 1, issueType: '参数偏差', issueCause: '运输振动造成传感器零位漂移', repairable: true, needsRework: false, needsReplenishment: false, involvesTechnicalChange: false, handlingMethod: 'repair', inspector: '技术 · 赵六', inspectedAt: '2026-08-02 14:30', description: '使用原技术版本校准', attachments: [] }],
      shipments: [{ id: 'ASS007', shipmentNo: 'ASFH202608007', quantity: 1, receivingCompany: '中山市汇达装备有限公司', consignee: '何经理', phone: '13700137003', address: '中山市火炬开发区科技东路 8 号', logisticsCompany: '顺丰', logisticsNo: 'SF20260806007', shippedAt: '2026-08-06 10:30', shipper: '仓库 · 王五', remark: '', businessSource: 'after_sales', afterSalesId: 'AS202608007' }],
      activities: [
        activity('ACT-AS007-6', '2026-08-06 16:20', '孙杰', '完成售后', '客户确认运行正常', 'success'),
        activity('ACT-AS007-5', '2026-08-06 10:30', '仓库 · 王五', '完成售后发货', '物流单号：SF20260806007', 'success'),
        activity('ACT-AS007-4', '2026-08-04 16:20', '技术 · 赵六', '完成维修校准', '使用原技术版本 V1', 'success'),
        activity('ACT-AS007-3', '2026-08-02 14:30', '技术 · 赵六', '完成检测', '处理方式：维修'),
        activity('ACT-AS007-2', '2026-08-02 09:10', '仓库 · 王五', '确认退回收货', '数量：1'),
        activity('ACT-AS007-1', '2026-08-01 09:20', '销售 · 张三', '创建退修申请', '数量：1'),
      ],
    },
  }),
  createSeed({
    afterSalesNo: 'AS202608006', orderId: 'O003', type: 'replenishment', quantity: 5, status: 'waiting_shipping', currentStage: 'waiting_shipping',
    owner: '李四', createdAt: '2026-08-07 15:30', updatedAt: '2026-08-11 09:40', expectedCompletionDate: '2026-08-14',
    issueType: '运输损坏补货', issueDescription: '运输途中 5 件外壳变形，审批后从成品库存补货。',
    overrides: {
      approvals: [{ id: 'ASA006', result: 'approved', operator: '管理员 · 李四', operatedAt: '2026-08-08 09:00', reason: '', remark: '同意补货' }],
      replenishments: [{ id: 'ASR006', mode: 'inventory', quantity: 5, availableQuantity: 50, taskNo: 'KC-AS202608006', technicalVersion: 'V1', status: 'ready', createdAt: '2026-08-08 10:10', owner: '李四', remark: '库存已锁定', sourceType: 'after_sales', sourceId: 'AS202608006' }],
      activities: [
        activity('ACT-AS006-3', '2026-08-11 09:40', '李四', '补货产品已备齐', '等待售后发货', 'success'),
        activity('ACT-AS006-2', '2026-08-08 10:10', '李四', '创建库存补货任务', '数量：5'),
        activity('ACT-AS006-1', '2026-08-07 15:30', '销售 · 张三', '创建补货申请', '数量：5'),
      ],
    },
  }),
  createSeed({
    afterSalesNo: 'AS202608005', orderId: 'O002', type: 'replenishment', quantity: 8, status: 'processing', currentStage: 'waiting_replenishment_production',
    owner: '李强', createdAt: '2026-08-08 11:20', updatedAt: '2026-08-11 10:05', expectedCompletionDate: '2026-08-18',
    issueType: '客户追加补货', issueDescription: '客户现场损耗，需要补充 8 件相同产品。',
    overrides: {
      approvals: [{ id: 'ASA005', result: 'approved', operator: '管理员 · 李四', operatedAt: '2026-08-08 14:00', reason: '', remark: '' }],
      replenishments: [{ id: 'ASR005', mode: 'production', quantity: 8, availableQuantity: 2, taskNo: 'ASPC202608005', technicalVersion: 'V1', status: 'producing', createdAt: '2026-08-09 08:30', owner: '李强', remark: '库存不足，创建补货生产', sourceType: 'after_sales', sourceId: 'AS202608005' }],
      activities: [
        activity('ACT-AS005-3', '2026-08-11 10:05', '生产 · 李强', '补货生产中', '任务 ASPC202608005'),
        activity('ACT-AS005-2', '2026-08-09 08:30', '李强', '创建补货生产任务', '任务 ASPC202608005'),
        activity('ACT-AS005-1', '2026-08-08 11:20', '销售 · 张三', '创建补货申请', '数量：8'),
      ],
    },
  }),
  createSeed({
    afterSalesNo: 'AS202608004', orderId: 'O005', type: 'repair', quantity: 3, status: 'processing', currentStage: 'reworking',
    owner: '张伟', createdAt: '2026-08-08 15:10', updatedAt: '2026-08-11 10:20', expectedCompletionDate: '2026-08-15',
    issueType: '加工质量', issueDescription: '3 件外壳存在划伤，不涉及图纸或工艺变化。',
    overrides: {
      approvals: [{ id: 'ASA004', result: 'approved', operator: '管理员 · 李四', operatedAt: '2026-08-08 16:00', reason: '', remark: '' }],
      returnReceipts: [{ id: 'ASRR004', requestedQuantity: 3, actualQuantity: 3, receivedAt: '2026-08-09 09:20', receiver: '仓库 · 王五', appearanceStatus: '外壳划伤', packageStatus: '完好', attachments: ['退回收货照片.jpg'], differenceDescription: '', remark: '' }],
      inspections: [{ id: 'ASI004', inspectedQuantity: 3, issueType: '加工质量', issueCause: '包装前表面保护不足', repairable: true, needsRework: true, needsReplenishment: false, involvesTechnicalChange: false, handlingMethod: 'rework', inspector: '技术 · 赵六', inspectedAt: '2026-08-09 14:30', description: '继续使用原技术版本 V1', attachments: ['检测报告.pdf'] }],
      reworks: [{ id: 'ASRW004', reworkNo: 'RW202608004', sourceBatchNo: 'P001', quantity: 3, reason: '外壳划伤返工', technicalVersion: 'V1', owner: '张伟', startedAt: '2026-08-10 10:00', completedAt: null, status: 'producing', remark: '', sourceType: 'after_sales', sourceId: 'AS202608004' }],
      activities: [
        activity('ACT-AS004-5', '2026-08-10 10:00', '生产 · 张伟', '创建返工任务 RW202608004', '业务来源：售后退修'),
        activity('ACT-AS004-4', '2026-08-09 14:30', '技术 · 赵六', '完成检测', '处理方式：返工'),
        activity('ACT-AS004-3', '2026-08-09 09:20', '仓库 · 王五', '确认退回收货', '数量：3'),
        activity('ACT-AS004-2', '2026-08-08 16:00', '管理员 · 李四', '审批通过', ''),
        activity('ACT-AS004-1', '2026-08-08 15:10', '销售 · 张三', '创建退修申请', '数量：3'),
      ],
    },
  }),
  createSeed({
    afterSalesNo: 'AS202608003', orderId: 'O001', type: 'repair', quantity: 4, status: 'waiting_inspection', currentStage: 'waiting_technical_inspection',
    owner: '赵六', createdAt: '2026-08-09 10:20', updatedAt: '2026-08-11 09:20', expectedCompletionDate: '2026-08-17',
    issueType: '装配异常', issueDescription: '客户反馈 5 件装配松动，实际退回 4 件。',
    overrides: {
      approvals: [{ id: 'ASA003', result: 'approved', operator: '管理员 · 李四', operatedAt: '2026-08-09 11:30', reason: '', remark: '' }],
      returnReceipts: [{ id: 'ASRR003', requestedQuantity: 4, actualQuantity: 4, receivedAt: '2026-08-11 09:20', receiver: '仓库 · 王五', appearanceStatus: '轻微使用痕迹', packageStatus: '外箱破损', attachments: ['收货照片.jpg'], differenceDescription: '', remark: '' }],
      activities: [
        activity('ACT-AS003-3', '2026-08-11 09:20', '仓库 · 王五', '确认退回收货', '数量：4'),
        activity('ACT-AS003-2', '2026-08-09 11:30', '管理员 · 李四', '审批通过', ''),
        activity('ACT-AS003-1', '2026-08-09 10:20', '销售 · 张三', '创建退修申请', '数量：4'),
      ],
    },
  }),
  createSeed({
    afterSalesNo: 'AS202608002', orderId: 'O007', type: 'repair', quantity: 2, status: 'waiting_return', currentStage: 'waiting_return_receipt',
    owner: '王五', createdAt: '2026-08-10 09:10', updatedAt: '2026-08-10 10:00', expectedCompletionDate: '2026-08-20',
    issueType: '外观异常', issueDescription: '客户发现两件外壳磕碰，等待寄回。',
    overrides: {
      approvals: [{ id: 'ASA002', result: 'approved', operator: '管理员 · 李四', operatedAt: '2026-08-10 10:00', reason: '', remark: '' }],
      activities: [
        activity('ACT-AS002-2', '2026-08-10 10:00', '管理员 · 李四', '审批通过', '等待客户退回'),
        activity('ACT-AS002-1', '2026-08-10 09:10', '销售 · 张三', '创建退修申请', '数量：2'),
      ],
    },
  }),
  createSeed({
    afterSalesNo: 'AS202608001', orderId: 'O004', type: 'replenishment', quantity: 5, status: 'pending_approval', currentStage: 'waiting_approval',
    owner: '周航', createdAt: '2026-08-11 08:30', updatedAt: '2026-08-11 08:30', expectedCompletionDate: '2026-08-22',
    issueType: '数量短缺', issueDescription: '客户验收时发现缺少 5 件配套夹具。',
  }),
]

let sequence = 20

const isAuthorized = (request: Request): boolean => request.headers.get('Authorization') === 'Bearer mock-admin-token'
const unauthorized = () => HttpResponse.json({ message: '登录状态已失效' }, { status: 401 })

const now = (): string => {
  const date = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const nextId = (prefix: string): string => {
  sequence += 1
  return `${prefix}${String(sequence).padStart(4, '0')}`
}

const refreshOverdue = (task: AfterSalesDetail): void => {
  task.isOverdue = !['completed', 'rejected', 'cancelled'].includes(task.status)
    && task.expectedCompletionDate < now().slice(0, 10)
}

const touch = (task: AfterSalesDetail, time = now()): void => {
  task.updatedAt = time
  refreshOverdue(task)
}

const addActivity = (
  task: AfterSalesDetail,
  operator: string,
  action: string,
  detail: string,
  tone: AfterSalesActivity['tone'] = 'default',
  time = now(),
): void => {
  task.activities.unshift(activity(nextId('ASACT'), time, operator, action, detail, tone))
  touch(task, time)
}

const findTask = (id: string): AfterSalesDetail | undefined =>
  afterSalesTasks.find((item) => item.id === id || item.afterSalesNo === id)

const typeLabel = (type: AfterSalesType): string => type === 'repair' ? '退修' : '补货'
const statusLabel: Record<AfterSalesStatus, string> = {
  pending_approval: '待审批', waiting_return: '待退回', waiting_inspection: '待检测', processing: '处理中',
  waiting_shipping: '待发回', completed: '已完成', rejected: '已驳回', cancelled: '已取消', exception: '异常',
}

type DisplayAfterSalesStatus = 'pending_approval' | 'processing' | 'completed'

const getDisplayStatus = (status: AfterSalesStatus): DisplayAfterSalesStatus => {
  if (status === 'pending_approval') return 'pending_approval'
  if (['completed', 'rejected', 'cancelled'].includes(status)) return 'completed'
  return 'processing'
}

export const getReceivableAfterSalesDueInfo = (orderId: string) => afterSalesTasks
  .filter((task) => task.orderId === orderId && !['completed', 'rejected', 'cancelled'].includes(task.status))
  .map((task) => ({
    afterSalesNo: task.afterSalesNo,
    typeLabel: typeLabel(task.type),
    statusLabel: statusLabel[task.status],
    nextDeliveryDate: task.expectedCompletionDate,
    issueDescription: task.application.issueDescription,
  }))
  .sort((first, second) => first.nextDeliveryDate.localeCompare(second.nextDeliveryDate))

const syncOrderRecord = (task: AfterSalesDetail): void => {
  const siblings = afterSalesTasks.filter((item) => item.orderId === task.orderId)
  const hasActive = siblings.some((item) => !['completed', 'rejected', 'cancelled'].includes(item.status))
  upsertAfterSalesOrderRecord({
    orderId: task.orderId,
    orderNo: task.orderNo,
    afterSalesId: task.afterSalesNo,
    title: `${typeLabel(task.type)}任务 · ${task.afterSalesNo}`,
    time: task.updatedAt,
    operator: `售后 · ${task.owner}`,
    status: statusLabel[task.status],
    quantity: task.quantity,
    type: typeLabel(task.type),
    currentStatus: hasActive ? 'partial' : 'completed',
  })
}

afterSalesTasks.forEach((task) => {
  refreshOverdue(task)
  syncOrderRecord(task)
  if (task.approvals.some((item) => item.result === 'approved') && !['completed', 'rejected', 'cancelled'].includes(task.status)) {
    appendAfterSalesTechnicalPreparation({
      afterSalesNo: task.afterSalesNo,
      afterSalesType: task.type,
      originalOrderId: task.orderId,
      orderNo: task.orderNo,
      customerName: task.customerName,
      productName: task.productName,
      quantity: task.quantity,
      owner: task.owner,
      createdAt: task.approvals[0]?.operatedAt ?? task.updatedAt,
    })
    task.status = 'processing'
    task.currentStage = 'waiting_technical_confirmation'
  }
})

onAfterSalesTechnicalConfirmed((event) => {
  const task = findTask(event.afterSalesNo)
  if (!task) return
  const previousVersion = task.technicalVersion
  task.technicalVersion = event.technicalVersion
  task.technicalRecords.unshift({
    id: nextId('AST'), previousVersion, newVersion: event.technicalVersion,
    taskNo: event.technicalTaskId, status: 'completed', operator: event.owner,
    operatedAt: event.confirmedAt, remark: getAfterSalesSourceLabel(task.type, task.afterSalesNo),
  })
  task.status = 'processing'
  task.currentStage = 'waiting_material'
  addActivity(task, event.owner, '技术准备确认完成', `${previousVersion} → ${event.technicalVersion}，已进入生产管理等待领料`, 'success', event.confirmedAt)
  syncOrderRecord(task)
})

onAfterSalesWorkflowStage((event) => {
  const task = findTask(event.afterSalesNo)
  if (!task) return
  task.status = event.stage === 'waiting_shipping' || event.stage === 'shipping' ? 'waiting_shipping' : 'processing'
  task.currentStage = event.stage
  addActivity(task, event.operator, statusLabel[task.status], event.detail, event.stage === 'waiting_shipping' ? 'success' : 'default', event.operatedAt)
  syncOrderRecord(task)
})

onAfterSalesShipmentCompleted((event) => {
  const task = findTask(event.afterSalesNo)
  if (!task) return
  task.shipments.unshift({
    id: nextId('ASS'), shipmentNo: event.shipmentNo, quantity: event.quantity,
    receivingCompany: event.receivingCompany, consignee: event.consignee, phone: event.phone,
    address: event.address, logisticsCompany: event.logisticsCompany, logisticsNo: event.logisticsNo,
    shippedAt: event.shippedAt, shipper: event.shipper, remark: event.remark,
    businessSource: 'after_sales', afterSalesId: event.afterSalesNo,
  })
  task.status = 'completed'
  task.currentStage = 'completed'
  task.completedAt = event.shippedAt
  task.completionResult = `已完成售后发货，数量：${event.quantity}`
  addActivity(task, event.shipper, '完成售后发货', `数量：${event.quantity} · 物流单号：${event.logisticsNo}`, 'success', event.shippedAt)
  syncOrderRecord(task)
})

const toListItem = (task: AfterSalesDetail): AfterSalesListItem => ({
  id: task.id,
  afterSalesNo: task.afterSalesNo,
  orderId: task.orderId,
  orderNo: task.orderNo,
  customerName: task.customerName,
  productName: task.productName,
  type: task.type,
  quantity: task.quantity,
  status: task.status,
  currentStage: task.currentStage,
  owner: task.owner,
  createdAt: task.createdAt,
  updatedAt: task.updatedAt,
  expectedCompletionDate: task.expectedCompletionDate,
  isOverdue: task.isOverdue,
})

const buildSummary = (): AfterSalesSummary => {
  afterSalesTasks.forEach(refreshOverdue)
  return {
    pendingApproval: afterSalesTasks.filter((item) => item.status === 'pending_approval').length,
    waitingReturn: afterSalesTasks.filter((item) => item.status === 'waiting_return').length,
    waitingInspection: afterSalesTasks.filter((item) => item.status === 'waiting_inspection').length,
    processing: afterSalesTasks.filter((item) => getDisplayStatus(item.status) === 'processing').length,
    waitingShipping: afterSalesTasks.filter((item) => item.status === 'waiting_shipping').length,
    completed: afterSalesTasks.filter((item) => getDisplayStatus(item.status) === 'completed').length,
    exceptionOrOverdue: afterSalesTasks.filter((item) => item.status === 'exception' || item.isOverdue).length,
  }
}

const getCollection = (task: AfterSalesDetail, resource: string): unknown[] | undefined => {
  if (resource === 'return-receipts') return task.returnReceipts
  if (resource === 'inspections') return task.inspections
  if (resource === 'reworks') return task.reworks
  if (resource === 'replenishments') return task.replenishments
  if (resource === 'shipments') return task.shipments
  if (resource === 'exceptions') return task.exceptions
  if (resource === 'activities') return task.activities
  return undefined
}

export const afterSalesHandlers = [
  http.get('/api/after-sales/summary', async ({ request }) => {
    await delay(320)
    if (!isAuthorized(request)) return unauthorized()
    return HttpResponse.json(buildSummary())
  }),
  http.get('/api/after-sales', async ({ request }) => {
    await delay(480)
    if (!isAuthorized(request)) return unauthorized()
    const url = new URL(request.url)
    const keyword = url.searchParams.get('keyword')?.trim().toLowerCase()
    const type = url.searchParams.get('type') as AfterSalesQueryParams['type'] | null
    const status = url.searchParams.get('status') as AfterSalesQueryParams['status'] | null
    const currentStage = url.searchParams.get('currentStage') as AfterSalesQueryParams['currentStage'] | null
    const owner = url.searchParams.get('owner')
    const overdueValue = url.searchParams.get('isOverdue')
    const startDate = url.searchParams.get('startDate')
    const endDate = url.searchParams.get('endDate')
    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1))
    const pageSize = Math.max(1, Number(url.searchParams.get('pageSize') ?? 8))

    afterSalesTasks.forEach(refreshOverdue)
    const filtered = afterSalesTasks.filter((task) => {
      const matchesKeyword = !keyword || [task.afterSalesNo, task.orderNo, task.customerName, task.productName]
        .some((value) => value.toLowerCase().includes(keyword))
      const matchesStatus = !status
        || (status === 'pending_approval' && getDisplayStatus(task.status) === 'pending_approval')
        || (status === 'processing' && getDisplayStatus(task.status) === 'processing')
        || (status === 'completed' && getDisplayStatus(task.status) === 'completed')
        || (!['pending_approval', 'processing', 'completed'].includes(status) && task.status === status)
      return matchesKeyword
        && (!type || task.type === type)
        && matchesStatus
        && (!currentStage || task.currentStage === currentStage)
        && (!owner || task.owner === owner)
        && (overdueValue === null || task.isOverdue === (overdueValue === 'true'))
        && (!startDate || task.createdAt.slice(0, 10) >= startDate)
        && (!endDate || task.createdAt.slice(0, 10) <= endDate)
    }).sort((first, second) => second.updatedAt.localeCompare(first.updatedAt))
    const start = (page - 1) * pageSize
    const response: AfterSalesListResponse = {
      items: filtered.slice(start, start + pageSize).map(toListItem),
      total: filtered.length,
      page,
      pageSize,
    }
    return HttpResponse.json(response)
  }),
  http.post('/api/orders/:orderId/after-sales', async ({ params, request }) => {
    await delay(520)
    if (!isAuthorized(request)) return unauthorized()
    const order = orders.find((item) => item.id === String(params.orderId))
    if (!order) return HttpResponse.json({ message: '原订单不存在' }, { status: 404 })
    const payload = await request.json() as CreateAfterSalesPayload
    if (payload.quantity <= 0) return HttpResponse.json({ message: '售后数量必须大于 0' }, { status: 400 })
    const createdAt = now()
    const afterSalesNo = `AS${createdAt.slice(0, 7).replace('-', '')}${String(sequence + 1).padStart(3, '0')}`
    const task = createSeed({
      afterSalesNo,
      orderId: order.id,
      type: payload.type,
      quantity: payload.quantity,
      status: 'pending_approval',
      currentStage: 'waiting_approval',
      owner: payload.owner.trim(),
      createdAt,
      updatedAt: createdAt,
      expectedCompletionDate: payload.expectedCompletionDate,
      issueType: payload.issueType.trim(),
      issueDescription: payload.issueDescription.trim(),
    })
    task.application = {
      issueType: payload.issueType.trim(),
      issueDescription: payload.issueDescription.trim(),
      customerFeedbackAt: payload.customerFeedbackAt,
      customerContact: payload.customerContact.trim(),
      contactPhone: payload.contactPhone.trim(),
      attachments: payload.attachments ?? [],
      applicant: payload.applicant.trim(),
      appliedAt: createdAt,
      remark: payload.remark?.trim() || '',
    }
    task.activities = [activity(nextId('ASACT'), createdAt, task.application.applicant, `创建${typeLabel(task.type)}申请`, `数量：${task.quantity}`)]
    afterSalesTasks.unshift(task)
    syncOrderRecord(task)
    return HttpResponse.json(task, { status: 201 })
  }),
  http.post('/api/after-sales/:id/approve', async ({ params, request }) => {
    await delay(420)
    if (!isAuthorized(request)) return unauthorized()
    const task = findTask(String(params.id))
    if (!task) return HttpResponse.json({ message: '售后任务不存在' }, { status: 404 })
    if (task.status !== 'pending_approval') return HttpResponse.json({ message: '当前售后任务不可审批通过' }, { status: 409 })
    const payload = await request.json() as AfterSalesApprovePayload
    const operatedAt = now()
    task.approvals.unshift({ id: nextId('ASA'), result: 'approved', operator: payload.operator, operatedAt, reason: '', remark: payload.remark?.trim() || '' })
    task.status = 'processing'
    task.currentStage = 'waiting_technical_confirmation'
    appendAfterSalesTechnicalPreparation({
      afterSalesNo: task.afterSalesNo,
      afterSalesType: task.type,
      originalOrderId: task.orderId,
      orderNo: task.orderNo,
      customerName: task.customerName,
      productName: task.productName,
      quantity: task.quantity,
      owner: task.owner,
      createdAt: operatedAt,
    })
    addActivity(task, payload.operator, '审批通过', `${getAfterSalesSourceLabel(task.type, task.afterSalesNo)} 已进入技术准备，等待技术人员确认`, 'success', operatedAt)
    syncOrderRecord(task)
    return HttpResponse.json(task)
  }),
  http.post('/api/after-sales/:id/reject', async ({ params, request }) => {
    await delay(380)
    if (!isAuthorized(request)) return unauthorized()
    const task = findTask(String(params.id))
    if (!task) return HttpResponse.json({ message: '售后任务不存在' }, { status: 404 })
    if (task.status !== 'pending_approval') return HttpResponse.json({ message: '当前售后任务不可驳回' }, { status: 409 })
    const payload = await request.json() as AfterSalesRejectPayload
    if (!payload.reason?.trim()) return HttpResponse.json({ message: '请填写驳回原因' }, { status: 400 })
    const operatedAt = now()
    task.approvals.unshift({ id: nextId('ASA'), result: 'rejected', operator: payload.operator, operatedAt, reason: payload.reason.trim(), remark: payload.remark?.trim() || '' })
    task.status = 'rejected'
    task.currentStage = 'rejected'
    addActivity(task, payload.operator, '审批驳回', payload.reason.trim(), 'danger', operatedAt)
    syncOrderRecord(task)
    return HttpResponse.json(task)
  }),
  http.get('/api/after-sales/:id/inventory-availability', async ({ params, request }) => {
    await delay(260)
    if (!isAuthorized(request)) return unauthorized()
    const task = findTask(String(params.id))
    if (!task) return HttpResponse.json({ message: '售后任务不存在' }, { status: 404 })
    const availableProductQuantity = getAvailableFinishedProductQuantity(task.productName)
    task.inventoryAvailability = { afterSalesId: task.afterSalesNo, productName: task.productName, requiredQuantity: task.quantity, availableProductQuantity, sufficient: availableProductQuantity >= task.quantity, checkedAt: now() }
    return HttpResponse.json(task.inventoryAvailability)
  }),
  http.post('/api/after-sales/:id/return-receipts', async ({ params, request }) => {
    await delay(460)
    if (!isAuthorized(request)) return unauthorized()
    const task = findTask(String(params.id))
    if (!task) return HttpResponse.json({ message: '售后任务不存在' }, { status: 404 })
    if (task.type !== 'repair' || task.status !== 'waiting_return') return HttpResponse.json({ message: '当前任务不可登记退回收货' }, { status: 409 })
    const payload = await request.json() as ReturnReceiptPayload
    if (payload.actualQuantity !== task.quantity && !payload.differenceDescription?.trim()) {
      return HttpResponse.json({ message: '实际退回数量不一致时必须填写差异说明' }, { status: 400 })
    }
    task.returnReceipts.unshift({ id: nextId('ASRR'), requestedQuantity: task.quantity, actualQuantity: payload.actualQuantity, receivedAt: payload.receivedAt, receiver: payload.receiver.trim(), appearanceStatus: payload.appearanceStatus, packageStatus: payload.packageStatus, attachments: payload.attachments ?? [], differenceDescription: payload.differenceDescription?.trim() || '', remark: payload.remark?.trim() || '' })
    task.status = 'waiting_inspection'
    task.currentStage = 'waiting_technical_inspection'
    addActivity(task, payload.receiver, '确认退回收货', `申请 ${task.quantity} 件，实际退回 ${payload.actualQuantity} 件`, 'success', payload.receivedAt)
    syncOrderRecord(task)
    return HttpResponse.json(task)
  }),
  http.post('/api/after-sales/:id/inspections', async ({ params, request }) => {
    await delay(500)
    if (!isAuthorized(request)) return unauthorized()
    const task = findTask(String(params.id))
    if (!task) return HttpResponse.json({ message: '售后任务不存在' }, { status: 404 })
    if (task.status !== 'waiting_inspection') return HttpResponse.json({ message: '当前任务不可登记检测结果' }, { status: 409 })
    const payload = await request.json() as InspectionPayload
    task.inspections.unshift({ id: nextId('ASI'), ...payload, issueType: payload.issueType.trim(), issueCause: payload.issueCause.trim(), inspector: payload.inspector.trim(), description: payload.description.trim(), attachments: payload.attachments ?? [] })
    task.status = 'processing'
    if (payload.involvesTechnicalChange) task.currentStage = 'waiting_technical_confirmation'
    else if (payload.needsRework || payload.handlingMethod === 'rework') task.currentStage = 'reworking'
    else if (payload.needsReplenishment || payload.handlingMethod === 'replenishment') task.currentStage = 'waiting_inventory_assessment'
    else if (payload.handlingMethod === 'repair') task.currentStage = 'repairing'
    else task.currentStage = 'waiting_shipping'
    addActivity(task, payload.inspector, '完成技术检测', `处理方式：${payload.handlingMethod} · ${payload.involvesTechnicalChange ? '涉及技术变更' : '沿用原技术版本'}`, 'success', payload.inspectedAt)
    syncOrderRecord(task)
    return HttpResponse.json(task)
  }),
  http.post('/api/after-sales/:id/technical-reconfirmation', async ({ params, request }) => {
    await delay(480)
    if (!isAuthorized(request)) return unauthorized()
    const task = findTask(String(params.id))
    if (!task) return HttpResponse.json({ message: '售后任务不存在' }, { status: 404 })
    if (task.currentStage !== 'waiting_technical_confirmation') return HttpResponse.json({ message: '当前任务不需要技术重新确认' }, { status: 409 })
    const payload = await request.json() as TechnicalReconfirmationPayload
    const operatedAt = now()
    const previousVersion = task.technicalVersion
    const versionNumber = Number(previousVersion.replace(/\D/g, '') || 1) + 1
    task.technicalVersion = `V${versionNumber}`
    task.technicalRecords.unshift({ id: nextId('AST'), previousVersion, newVersion: task.technicalVersion, taskNo: `TJ-${task.afterSalesNo}`, status: 'completed', operator: payload.operator, operatedAt, remark: payload.remark?.trim() || '' })
    const inspection = task.inspections[0]
    task.currentStage = inspection?.needsRework ? 'reworking' : inspection?.needsReplenishment ? 'waiting_inventory_assessment' : 'repairing'
    addActivity(task, payload.operator, '完成技术重新确认', `${previousVersion} → ${task.technicalVersion}，原版本永久保留`, 'success', operatedAt)
    syncOrderRecord(task)
    return HttpResponse.json(task)
  }),
  http.post('/api/after-sales/:id/reworks', async ({ params, request }) => {
    await delay(480)
    if (!isAuthorized(request)) return unauthorized()
    const task = findTask(String(params.id))
    if (!task) return HttpResponse.json({ message: '售后任务不存在' }, { status: 404 })
    await request.json() as ReworkPayload
    return HttpResponse.json({ message: '返修任务请在技术准备确认后，进入生产管理按正常领料、成品维修、入库流程处理' }, { status: 409 })
  }),
  http.post('/api/after-sales/:id/replenishments', async ({ params, request }) => {
    await delay(420)
    if (!isAuthorized(request)) return unauthorized()
    const task = findTask(String(params.id))
    if (!task) return HttpResponse.json({ message: '售后任务不存在' }, { status: 404 })
    await request.json() as ReplenishmentPayload
    return HttpResponse.json({ message: '售后补货不能使用库存捷径，请从技术准备开始逐项确认并重新生产' }, { status: 409 })
  }),
  http.post('/api/after-sales/:id/production-tasks', async ({ params, request }) => {
    await delay(460)
    if (!isAuthorized(request)) return unauthorized()
    const task = findTask(String(params.id))
    if (!task) return HttpResponse.json({ message: '售后任务不存在' }, { status: 404 })
    await request.json() as AfterSalesProductionPayload
    return HttpResponse.json({ message: '生产任务由技术准备确认后自动创建，请在生产管理按正常流程操作' }, { status: 409 })
  }),
  http.post('/api/after-sales/:id/shipments', async ({ params, request }) => {
    await delay(520)
    if (!isAuthorized(request)) return unauthorized()
    const task = findTask(String(params.id))
    if (!task) return HttpResponse.json({ message: '售后任务不存在' }, { status: 404 })
    if (task.status !== 'waiting_shipping') return HttpResponse.json({ message: '当前任务尚未进入待发回' }, { status: 409 })
    await request.json() as import('../types/afterSales').AfterSalesShipmentPayload
    return HttpResponse.json({ message: '请在发货管理中完成售后出货申请、审批和实际发货' }, { status: 409 })
  }),
  http.post('/api/after-sales/:id/exceptions', async ({ params, request }) => {
    await delay(420)
    if (!isAuthorized(request)) return unauthorized()
    const task = findTask(String(params.id))
    if (!task) return HttpResponse.json({ message: '售后任务不存在' }, { status: 404 })
    const payload = await request.json() as AfterSalesExceptionPayload
    const record = { id: nextId('ASE'), type: payload.type, relatedBusiness: payload.relatedBusiness, description: payload.description.trim(), occurredAt: payload.occurredAt, owner: payload.owner, status: payload.status, result: payload.result?.trim() || '', completedAt: payload.completedAt || null }
    task.exceptions.unshift(record)
    if (payload.status !== 'completed') {
      task.status = 'exception'
      task.currentStage = 'exception_handling'
      addActivity(task, payload.owner, '登记售后异常', payload.description.trim(), 'danger', payload.occurredAt)
    } else {
      task.status = task.shipments.length ? 'waiting_shipping' : 'processing'
      task.currentStage = task.shipments.length ? 'shipping' : task.type === 'repair' ? 'reworking' : 'waiting_replenishment_production'
      addActivity(task, payload.owner, '完成异常处理', payload.result?.trim() || payload.description.trim(), 'success', payload.completedAt || payload.occurredAt)
    }
    syncOrderRecord(task)
    return HttpResponse.json(record, { status: 201 })
  }),
  http.post('/api/after-sales/:id/complete', async ({ params, request }) => {
    await delay(420)
    if (!isAuthorized(request)) return unauthorized()
    const task = findTask(String(params.id))
    if (!task) return HttpResponse.json({ message: '售后任务不存在' }, { status: 404 })
    if (task.shipments.length === 0) return HttpResponse.json({ message: '请先完成售后发货' }, { status: 409 })
    if (task.exceptions.some((item) => item.status !== 'completed')) return HttpResponse.json({ message: '仍有未处理完成的售后异常' }, { status: 409 })
    const payload = await request.json() as CompleteAfterSalesPayload
    task.status = 'completed'
    task.currentStage = 'completed'
    task.completionResult = payload.result.trim()
    task.completedAt = payload.completedAt
    addActivity(task, payload.operator, '完成售后', `${payload.result.trim()}${payload.remark?.trim() ? ` · ${payload.remark.trim()}` : ''}`, 'success', payload.completedAt)
    syncOrderRecord(task)
    return HttpResponse.json(task)
  }),
  http.post('/api/after-sales/:id/cancel', async ({ params, request }) => {
    await delay(380)
    if (!isAuthorized(request)) return unauthorized()
    const task = findTask(String(params.id))
    if (!task) return HttpResponse.json({ message: '售后任务不存在' }, { status: 404 })
    if (!(task.status === 'pending_approval' || (task.status === 'waiting_return' && task.returnReceipts.length === 0))) {
      return HttpResponse.json({ message: '当前任务已发生实际业务，不能直接取消' }, { status: 409 })
    }
    const payload = await request.json() as AfterSalesCancelPayload
    if (!payload.reason?.trim()) return HttpResponse.json({ message: '请填写取消原因' }, { status: 400 })
    task.status = 'cancelled'
    task.currentStage = 'cancelled'
    addActivity(task, payload.operator, '取消售后', `${payload.reason.trim()}${payload.remark?.trim() ? ` · ${payload.remark.trim()}` : ''}`, 'warning', payload.operatedAt)
    syncOrderRecord(task)
    return HttpResponse.json(task)
  }),
  http.get('/api/after-sales/:id/:resource', async ({ params, request }) => {
    await delay(260)
    if (!isAuthorized(request)) return unauthorized()
    const task = findTask(String(params.id))
    if (!task) return HttpResponse.json({ message: '售后任务不存在' }, { status: 404 })
    const collection = getCollection(task, String(params.resource))
    return collection ? HttpResponse.json(collection) : HttpResponse.json({ message: '售后资源不存在' }, { status: 404 })
  }),
  http.get('/api/after-sales/:id', async ({ params, request }) => {
    await delay(360)
    if (!isAuthorized(request)) return unauthorized()
    const task = findTask(String(params.id))
    if (!task) return HttpResponse.json({ message: '售后任务不存在' }, { status: 404 })
    refreshOverdue(task)
    return HttpResponse.json(task)
  }),
]
