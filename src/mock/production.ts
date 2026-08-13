import { delay, http, HttpResponse } from 'msw'
import type {
  InboundApplication,
  InboundApplicationPayload,
  InboundApplicationsResponse,
  MaterialApplication,
  MaterialApplicationPayload,
  MaterialRecordsResponse,
  MaterialUsageSummary,
  ProductionBatch,
  ProductionBatchPayload,
  ProductionExceptionPayload,
  ProductionExceptionRecord,
  ProductionFilterKey,
  ProductionInboundStatus,
  ProductionMaterialStatus,
  ProductionOrderDetail,
  ProductionOrdersResponse,
  ProductionRecordPayload,
  ProductionRecordsResponse,
  ProductionRejectPayload,
  ReworkPayload,
  ReworkRecord,
} from '../types/production'
import type {
  TechnicalDrawing,
  TechnicalMaterial,
  TechnicalPreparationDetail,
  TechnicalVersion,
} from '../types/technicalPreparation'
import {
  getMockTechnicalMaterials,
  returnTechnicalPreparationForConfirmation,
} from './technicalPreparation'
import { appendWarehouseInboundApplication } from './warehouse'
import {
  emitAfterSalesMaterialApplication,
  emitAfterSalesWorkflowStage,
  getAfterSalesSourceLabel,
  onAfterSalesMaterialDispatched,
  onAfterSalesTechnicalConfirmed,
} from './afterSalesWorkflow'
import { onWarehouseProductionRejected } from './productionWorkflow'

interface ProductionOrderState extends ProductionOrderDetail {}

const allPermissions = {
  canApplyMaterial: true,
  canApproveMaterial: true,
  canStartProduction: true,
  canRecordProduction: true,
  canHandleException: true,
  canCreateRework: true,
  canApplyInbound: true,
}

const productionOrders: ProductionOrderState[] = [
  {
    id: 'ASPROD-AS202608004', orderNo: 'HT202607026', customerName: '珠海市新锐机电有限公司', productName: '电气控制模块',
    contractQuantity: 3, executionQuantity: 3, technicalVersion: 'V2', technicalStatus: 'confirmed',
    material: { status: 'pending', updatedAt: null }, production: { status: 'pending', updatedAt: null }, inbound: { status: 'pending', updatedAt: null },
    exception: { status: 'none', updatedAt: null }, owner: '张伟', updatedAt: '2026-08-11 10:20', category: 'pendingMaterial',
    producedQuantity: 0, producingQuantity: 0, inboundAppliedQuantity: 0, permissions: allPermissions,
    sourceType: 'after_sales', sourceId: 'AS202608004', sourceLabel: '售后返修',
  },
  {
    id: 'O001', orderNo: 'HT202608001', customerName: '广州市星河设备有限公司', productName: '智能装配工作台',
    contractQuantity: 100, executionQuantity: 110, technicalVersion: 'V2', technicalStatus: 'confirmed',
    material: { status: 'shortage', updatedAt: '2026-08-09 13:30' },
    production: { status: 'producing', updatedAt: '2026-08-09 16:20' },
    inbound: { status: 'pending', updatedAt: null }, exception: { status: 'none', updatedAt: null },
    owner: '张伟', updatedAt: '2026-08-09 16:20', category: 'producing',
    producedQuantity: 80, producingQuantity: 20, inboundAppliedQuantity: 0, permissions: allPermissions,
  },
  {
    id: 'PO002', orderNo: 'HT202608025', customerName: '佛山市联创自动化有限公司', productName: '智能检测治具',
    contractQuantity: 60, executionQuantity: 60, technicalVersion: 'V1', technicalStatus: 'confirmed',
    material: { status: 'shortage', updatedAt: '2026-08-10 08:30' },
    production: { status: 'pending', updatedAt: null }, inbound: { status: 'pending', updatedAt: null },
    exception: { status: 'none', updatedAt: null }, owner: '李强', updatedAt: '2026-08-10 08:30', category: 'pendingMaterial',
    producedQuantity: 0, producingQuantity: 0, inboundAppliedQuantity: 0, permissions: allPermissions,
  },
  {
    id: 'PO003', orderNo: 'HT202608028', customerName: '深圳市拓维科技有限公司', productName: '自动锁螺丝机',
    contractQuantity: 40, executionQuantity: 40, technicalVersion: 'V1', technicalStatus: 'confirmed',
    material: { status: 'completed', updatedAt: '2026-08-09 17:40' },
    production: { status: 'pending', updatedAt: null }, inbound: { status: 'pending', updatedAt: null },
    exception: { status: 'none', updatedAt: null }, owner: '周磊', updatedAt: '2026-08-09 17:40', category: 'pendingProduction',
    producedQuantity: 0, producingQuantity: 0, inboundAppliedQuantity: 0, permissions: allPermissions,
  },
  {
    id: 'PO004', orderNo: 'HT202608030', customerName: '东莞市智造装备有限公司', productName: '高速分拣模块',
    contractQuantity: 90, executionQuantity: 90, technicalVersion: 'V1', technicalStatus: 'confirmed',
    material: { status: 'completed', updatedAt: '2026-08-07 15:20' },
    production: { status: 'completed', updatedAt: '2026-08-09 11:40' },
    inbound: { status: 'partial', updatedAt: '2026-08-09 14:10' }, exception: { status: 'none', updatedAt: null },
    owner: '陈浩', updatedAt: '2026-08-09 14:10', category: 'pendingInbound',
    producedQuantity: 90, producingQuantity: 0, inboundAppliedQuantity: 50, permissions: allPermissions,
  },
  {
    id: 'O005', orderNo: 'HT202607026', customerName: '珠海市新锐机电有限公司', productName: '电气控制模块',
    contractQuantity: 60, executionQuantity: 60, technicalVersion: 'V1', technicalStatus: 'reconfirm',
    material: { status: 'completed', updatedAt: '2026-07-23 09:30' },
    production: { status: 'paused', updatedAt: '2026-08-09 12:30' },
    inbound: { status: 'applied', updatedAt: '2026-07-30 10:20' },
    exception: { status: 'rework', updatedAt: '2026-08-09 12:30' }, owner: '赵峰', updatedAt: '2026-08-09 12:30', category: 'producing',
    producedQuantity: 60, producingQuantity: 0, inboundAppliedQuantity: 60, permissions: allPermissions,
  },
  {
    id: 'O006', orderNo: 'HT202607018', customerName: '中山市汇达装备有限公司', productName: '视觉检测工作站',
    contractQuantity: 30, executionQuantity: 30, technicalVersion: 'V1', technicalStatus: 'confirmed',
    material: { status: 'completed', updatedAt: '2026-07-16 09:15' },
    production: { status: 'completed', updatedAt: '2026-07-25 17:00' },
    inbound: { status: 'applied', updatedAt: '2026-07-26 09:40' }, exception: { status: 'none', updatedAt: null },
    owner: '孙杰', updatedAt: '2026-07-26 09:40', category: 'completed',
    producedQuantity: 30, producingQuantity: 0, inboundAppliedQuantity: 30, permissions: allPermissions,
  },
  {
    id: 'PO007', orderNo: 'HT202608032', customerName: '惠州市精工制造有限公司', productName: '伺服测试平台',
    contractQuantity: 70, executionQuantity: 70, technicalVersion: 'V1', technicalStatus: 'confirmed',
    material: { status: 'partial', updatedAt: '2026-08-10 09:10' },
    production: { status: 'producing', updatedAt: '2026-08-10 09:50' },
    inbound: { status: 'pending', updatedAt: null }, exception: { status: 'none', updatedAt: null },
    owner: '何斌', updatedAt: '2026-08-10 09:50', category: 'producing',
    producedQuantity: 20, producingQuantity: 15, inboundAppliedQuantity: 0, permissions: allPermissions,
  },
]

const materialApplications: Record<string, MaterialApplication[]> = {
  O001: [
    { id: 'MA001', orderId: 'O001', materialId: 'TM001', materialName: '工业铝型材', materialSpecification: '6063-T5 40×40', materialUnit: '米', applicationNo: 'LL20260803001', sequence: 1, requestedQuantity: 120, receivedQuantity: 120, status: 'received', requestTime: '2026-08-03 09:00', dispatchTime: '2026-08-03 10:10', receivedAt: '2026-08-03 10:30', applicant: '张伟', operator: '仓库 · 黄静', remark: '主框架首批材料' },
    { id: 'MA002', orderId: 'O001', materialId: 'TM002', materialName: '冷轧钢板', materialSpecification: 'Q235 2.0mm', materialUnit: '张', applicationNo: 'LL20260803002', sequence: 2, requestedQuantity: 24, receivedQuantity: 24, status: 'received', requestTime: '2026-08-03 09:05', dispatchTime: '2026-08-03 10:15', receivedAt: '2026-08-03 10:35', applicant: '张伟', operator: '仓库 · 黄静', remark: '防护罩材料' },
    { id: 'MA003', orderId: 'O001', materialId: 'TM003', materialName: '直线导轨', materialSpecification: 'HGR20-1200', materialUnit: '套', applicationNo: 'LL20260806002', sequence: 3, requestedQuantity: 80, receivedQuantity: 80, status: 'received', requestTime: '2026-08-06 08:40', dispatchTime: '2026-08-06 09:20', receivedAt: '2026-08-06 09:45', applicant: '张伟', operator: '仓库 · 黄静', remark: '前两批生产' },
    { id: 'MA004', orderId: 'O001', materialId: 'TM003', materialName: '直线导轨', materialSpecification: 'HGR20-1200', materialUnit: '套', applicationNo: 'LL20260809004', sequence: 4, requestedQuantity: 30, receivedQuantity: 0, status: 'shortage', requestTime: '2026-08-09 13:30', dispatchTime: null, receivedAt: null, applicant: '张伟', operator: null, remark: '原料不足，未能领取' },
  ],
  PO002: [{ id: 'MA005', orderId: 'PO002', materialId: 'TM-PO002', materialName: '主体结构材料', materialSpecification: '按BOM清单', materialUnit: '套', applicationNo: 'LL20260810001', sequence: 1, requestedQuantity: 60, receivedQuantity: 0, status: 'shortage', requestTime: '2026-08-10 08:30', dispatchTime: null, receivedAt: null, applicant: '李强', operator: null, remark: '原料不足，未能领取' }],
  PO003: [{ id: 'MA006', orderId: 'PO003', materialId: 'TM-PO003', materialName: '主体结构材料', materialSpecification: '按BOM清单', materialUnit: '套', applicationNo: 'LL20260809008', sequence: 1, requestedQuantity: 40, receivedQuantity: 40, status: 'received', requestTime: '2026-08-09 15:30', dispatchTime: '2026-08-09 17:10', receivedAt: '2026-08-09 17:40', applicant: '周磊', operator: '仓库 · 黄静', remark: '' }],
  PO004: [{ id: 'MA007', orderId: 'PO004', materialId: 'TM-PO004', materialName: '主体结构材料', materialSpecification: '按BOM清单', materialUnit: '套', applicationNo: 'LL20260807003', sequence: 1, requestedQuantity: 90, receivedQuantity: 90, status: 'received', requestTime: '2026-08-07 09:20', dispatchTime: '2026-08-07 14:30', receivedAt: '2026-08-07 15:20', applicant: '陈浩', operator: '仓库 · 黄静', remark: '' }],
  O005: [
    { id: 'MA008', orderId: 'O005', materialId: 'TM007', materialName: '连接器', materialSpecification: 'M12-8P 屏蔽型', materialUnit: '个', applicationNo: 'LL20260722001', sequence: 1, requestedQuantity: 120, receivedQuantity: 120, status: 'received', requestTime: '2026-07-22 15:10', dispatchTime: '2026-07-23 09:10', receivedAt: '2026-07-23 09:30', applicant: '赵峰', operator: '仓库 · 林海', remark: '' },
    { id: 'MA009', orderId: 'O005', materialId: 'TM008', materialName: '控制板', materialSpecification: 'PCB-A17', materialUnit: '块', applicationNo: 'LL20260722002', sequence: 2, requestedQuantity: 60, receivedQuantity: 60, status: 'received', requestTime: '2026-07-22 15:15', dispatchTime: '2026-07-23 09:15', receivedAt: '2026-07-23 09:35', applicant: '赵峰', operator: '仓库 · 林海', remark: '' },
  ],
  O006: [{ id: 'MA010', orderId: 'O006', materialId: 'TM009', materialName: '工业相机', materialSpecification: '500万像素 GigE', materialUnit: '台', applicationNo: 'LL20260716001', sequence: 1, requestedQuantity: 30, receivedQuantity: 30, status: 'received', requestTime: '2026-07-15 16:10', dispatchTime: '2026-07-16 08:50', receivedAt: '2026-07-16 09:15', applicant: '孙杰', operator: '仓库 · 林海', remark: '' }],
  PO007: [
    { id: 'MA011', orderId: 'PO007', materialId: 'TM-PO007', materialName: '主体结构材料', materialSpecification: '按BOM清单', materialUnit: '套', applicationNo: 'LL20260809011', sequence: 1, requestedQuantity: 20, receivedQuantity: 20, status: 'received', requestTime: '2026-08-09 15:10', dispatchTime: '2026-08-09 16:30', receivedAt: '2026-08-09 16:50', applicant: '何斌', operator: '仓库 · 黄静', remark: '' },
    { id: 'MA012', orderId: 'PO007', materialId: 'TM-PO007', materialName: '主体结构材料', materialSpecification: '按BOM清单', materialUnit: '套', applicationNo: 'LL20260810003', sequence: 2, requestedQuantity: 15, receivedQuantity: 15, status: 'received', requestTime: '2026-08-10 08:20', dispatchTime: '2026-08-10 08:50', receivedAt: '2026-08-10 09:10', applicant: '何斌', operator: '仓库 · 黄静', remark: '' },
  ],
}

const productionBatches: Record<string, ProductionBatch[]> = {
  O001: [
    { id: 'PB001', orderId: 'O001', batchNo: 'P001', quantity: 30, completedQuantity: 30, status: 'completed', startedAt: '2026-08-04 08:30', completedAt: '2026-08-05 17:20', owner: '张伟', remark: '' },
    { id: 'PB002', orderId: 'O001', batchNo: 'P002', quantity: 50, completedQuantity: 50, status: 'completed', startedAt: '2026-08-06 10:20', completedAt: '2026-08-08 16:40', owner: '张伟', remark: '' },
    { id: 'PB003', orderId: 'O001', batchNo: 'P003', quantity: 20, completedQuantity: 0, status: 'producing', startedAt: '2026-08-09 09:10', completedAt: null, owner: '张伟', remark: '当前批次' },
  ],
  PO002: [],
  PO003: [],
  PO004: [
    { id: 'PB004', orderId: 'PO004', batchNo: 'P001', quantity: 50, completedQuantity: 50, status: 'completed', startedAt: '2026-08-08 08:20', completedAt: '2026-08-08 17:10', owner: '陈浩', remark: '' },
    { id: 'PB005', orderId: 'PO004', batchNo: 'P002', quantity: 40, completedQuantity: 40, status: 'completed', startedAt: '2026-08-09 08:30', completedAt: '2026-08-09 11:40', owner: '陈浩', remark: '' },
  ],
  O005: [{ id: 'PB006', orderId: 'O005', batchNo: 'P001', quantity: 60, completedQuantity: 60, status: 'completed', startedAt: '2026-07-24 08:20', completedAt: '2026-07-29 17:40', owner: '赵峰', remark: '' }],
  O006: [{ id: 'PB007', orderId: 'O006', batchNo: 'P001', quantity: 30, completedQuantity: 30, status: 'completed', startedAt: '2026-07-17 08:30', completedAt: '2026-07-25 17:00', owner: '孙杰', remark: '' }],
  PO007: [
    { id: 'PB008', orderId: 'PO007', batchNo: 'P001', quantity: 20, completedQuantity: 20, status: 'completed', startedAt: '2026-08-09 17:10', completedAt: '2026-08-10 08:40', owner: '何斌', remark: '' },
    { id: 'PB009', orderId: 'PO007', batchNo: 'P002', quantity: 15, completedQuantity: 0, status: 'producing', startedAt: '2026-08-10 09:50', completedAt: null, owner: '何斌', remark: '' },
  ],
}

const productionExceptions: Record<string, ProductionExceptionRecord[]> = {
  O001: [], PO002: [], PO003: [], PO004: [], O006: [], PO007: [],
  O005: [{ id: 'PE001', orderId: 'O005', type: '外观异常', batchId: 'PB006', batchNo: 'P001', quantity: 5, occurredAt: '2026-08-09 11:50', description: '客户抽检发现5件外壳划伤', owner: '赵峰', status: 'processing', handling: 'rework', completedAt: null }],
}

const reworkRecords: Record<string, ReworkRecord[]> = {
  O001: [], PO002: [], PO003: [], PO004: [], O006: [], PO007: [],
  O005: [{ id: 'RW001', orderId: 'O005', reworkNo: 'RW20260809001', sourceBatchId: 'PB006', sourceBatchNo: 'P001', quantity: 5, reason: '外壳划伤返修', owner: '赵峰', startedAt: '2026-08-09 12:30', completedAt: null, status: 'producing' }],
}

const inboundApplications: Record<string, InboundApplication[]> = {
  O001: [], PO002: [], PO003: [], PO007: [],
  PO004: [{ id: 'IA001', orderId: 'PO004', applicationNo: 'RK20260809001', batchId: 'PB004', batchNo: 'P001', quantity: 50, status: 'pending', appliedAt: '2026-08-09 14:10', applicant: '陈浩', remark: '首批申请入库' }],
  O005: [{ id: 'IA002', orderId: 'O005', applicationNo: 'RK20260729006', batchId: 'PB006', batchNo: 'P001', quantity: 60, status: 'confirmed', appliedAt: '2026-07-29 18:10', applicant: '赵峰', remark: '' }],
  O006: [{ id: 'IA003', orderId: 'O006', applicationNo: 'RK20260725003', batchId: 'PB007', batchNo: 'P001', quantity: 30, status: 'confirmed', appliedAt: '2026-07-25 17:30', applicant: '孙杰', remark: '' }],
}

let sequence = 100

const warehouseMaterialStock: Record<string, number> = {
  TM001: 66,
  TM003: 0,
  'TM-PO002': 0,
}

const isAuthorized = (request: Request): boolean => request.headers.get('Authorization') === 'Bearer mock-admin-token'
const unauthorized = () => HttpResponse.json({ message: '登录状态已失效' }, { status: 401 })
const findOrder = (orderId: string) => productionOrders.find((item) => item.id === orderId)

const now = (): string => {
  const date = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const touch = (order: ProductionOrderState): string => {
  const time = now()
  order.updatedAt = time
  return time
}

const calculateProduced = (orderId: string): { produced: number; producing: number } => {
  const records = productionBatches[orderId] ?? []
  return {
    produced: records.reduce((total, item) => total + item.completedQuantity, 0),
    producing: records
      .filter((item) => item.status === 'producing')
      .reduce((total, item) => total + Math.max(0, item.quantity - item.completedQuantity), 0),
  }
}

const calculateInboundApplied = (orderId: string): number =>
  (inboundApplications[orderId] ?? [])
    .filter((item) => item.status !== 'rejected')
    .reduce((total, item) => total + item.quantity, 0)

const refreshCategory = (order: ProductionOrderState): void => {
  if (order.material.status !== 'completed' && order.production.status === 'pending') {
    order.category = 'pendingMaterial'
  } else if (order.production.status === 'pending') {
    order.category = 'pendingProduction'
  } else if (['producing', 'partial', 'paused'].includes(order.production.status)) {
    order.category = 'producing'
  } else if (order.inbound.status !== 'applied') {
    order.category = 'pendingInbound'
  } else {
    order.category = 'completed'
  }
}

const matchesCategory = (order: ProductionOrderState, category: ProductionFilterKey | null): boolean => {
  if (!category || category === 'all') return true
  if (category === 'pendingMaterial') return order.material.status !== 'completed'
  if (category === 'producing') return ['producing', 'partial', 'paused'].includes(order.production.status)
  if (category === 'pendingInbound') {
    return order.producedQuantity > order.inboundAppliedQuantity || order.inbound.status === 'rejected'
  }
  return order.production.status === 'completed'
}

const refreshMaterial = (orderId: string): void => {
  const order = findOrder(orderId)
  if (!order) return
  const records = materialApplications[orderId] ?? []
  const summaries = buildMaterialUsageSummaries(orderId)
  let status: ProductionMaterialStatus = 'pending'
  if (summaries.length > 0 && summaries.every((item) => item.status === 'completed')) status = 'completed'
  else if (summaries.some((item) => item.status === 'shortage')) status = 'shortage'
  else if (summaries.some((item) => item.receivedQuantity > 0)) status = 'partial'
  else if (records.some((item) => ['pending', 'approved', 'dispatched'].includes(item.status))) status = 'pendingApproval'
  order.material = { status, updatedAt: touch(order) }
  refreshCategory(order)
}

const refreshProduction = (orderId: string): void => {
  const order = findOrder(orderId)
  if (!order) return
  const records = productionBatches[orderId] ?? []
  const quantities = calculateProduced(orderId)
  order.producedQuantity = quantities.produced
  order.producingQuantity = quantities.producing
  if (order.technicalStatus === 'reconfirm' || records.some((item) => item.status === 'paused')) {
    order.production.status = 'paused'
  } else if (quantities.produced >= order.executionQuantity) {
    order.production.status = 'completed'
  } else if (records.some((item) => item.status === 'producing')) {
    order.production.status = 'producing'
  } else if (quantities.produced > 0) {
    order.production.status = 'partial'
  } else {
    order.production.status = 'pending'
  }
  order.production.updatedAt = touch(order)
  refreshCategory(order)
}

const refreshInbound = (orderId: string): void => {
  const order = findOrder(orderId)
  if (!order) return
  const applied = calculateInboundApplied(orderId)
  order.inboundAppliedQuantity = applied
  const records = inboundApplications[orderId] ?? []
  let status: ProductionInboundStatus = 'pending'
  if (records.some((item) => item.status === 'rejected')) status = 'rejected'
  else if (applied >= order.producedQuantity && order.producedQuantity >= order.executionQuantity) status = 'applied'
  else if (applied > 0) status = 'partial'
  order.inbound = { status, updatedAt: records.length ? touch(order) : null }
  refreshCategory(order)
}

export const getProductionMaterialRecords = (orderId: string): MaterialRecordsResponse | undefined => {
  const order = findOrder(orderId)
  if (!order) return undefined
  return {
    orderId,
    orderNo: order.orderNo,
    materials: buildMaterialUsageSummaries(orderId),
    records: materialApplications[orderId] ?? [],
  }
}

export const getProductionBatchRecords = (orderId: string): ProductionRecordsResponse | undefined => {
  const order = findOrder(orderId)
  if (!order) return undefined
  const quantities = calculateProduced(orderId)
  return { orderId, orderNo: order.orderNo, executionQuantity: order.executionQuantity, producedQuantity: quantities.produced, producingQuantity: quantities.producing, remainingQuantity: Math.max(0, order.executionQuantity - quantities.produced - quantities.producing), records: productionBatches[orderId] ?? [] }
}

const productionTechnicalDetails: Record<string, TechnicalPreparationDetail> = {}
const productionTechnicalMaterials: Record<string, TechnicalMaterial[]> = {}
const productionTechnicalDrawings: Record<string, TechnicalDrawing[]> = {}
const productionTechnicalVersions: Record<string, TechnicalVersion[]> = {}

for (const order of productionOrders.filter((item) => item.id.startsWith('PO'))) {
  productionTechnicalDetails[order.id] = {
    id: order.id, orderNo: order.orderNo, customerName: order.customerName, productName: order.productName,
    contractQuantity: order.contractQuantity, executionQuantity: order.executionQuantity,
    status: order.technicalStatus === 'confirmed' ? 'confirmed' : 'pending', technicalVersion: order.technicalVersion,
    owner: '技术部 · 刘工', materialVersion: 'M1', drawingVersion: 'D1',
    materialStatus: 'confirmed', materialUpdatedAt: '2026-08-08 15:30', drawingStatus: 'confirmed', drawingUpdatedAt: '2026-08-08 16:10',
    activities: [{ id: `TA-${order.id}`, time: '2026-08-08 16:30', operator: '刘工', content: `技术确认完成，生成 ${order.technicalVersion}` }],
  }
  productionTechnicalMaterials[order.id] = [{ id: `TM-${order.id}`, orderId: order.id, name: '主体结构材料', specification: '按BOM清单', unit: '套', requiredQuantity: order.executionQuantity, remark: '已确认', owner: '刘工', status: 'confirmed', updatedAt: '2026-08-08 15:30' }]
  productionTechnicalDrawings[order.id] = [{ id: `TD-${order.id}`, orderId: order.id, name: `${order.productName}-总装图.pdf`, version: 'D1.0', uploadedAt: '2026-08-08 16:10', uploader: '刘工', owner: '刘工', status: 'confirmed' }]
  productionTechnicalVersions[order.id] = [{ id: `TV-${order.id}`, orderId: order.id, version: order.technicalVersion, confirmedBy: '刘工', confirmedAt: '2026-08-08 16:30', materialVersion: 'M1', drawingVersion: 'D1' }]
}

const seededAfterSalesProduction = productionOrders.find((item) => item.id === 'ASPROD-AS202608004')
if (seededAfterSalesProduction) {
  productionTechnicalDetails[seededAfterSalesProduction.id] = {
    id: seededAfterSalesProduction.id,
    orderNo: seededAfterSalesProduction.orderNo,
    customerName: seededAfterSalesProduction.customerName,
    productName: seededAfterSalesProduction.productName,
    contractQuantity: 3,
    executionQuantity: 3,
    status: 'confirmed',
    technicalVersion: 'V2',
    owner: '张伟',
    materialVersion: 'M2',
    drawingVersion: 'D2',
    materialStatus: 'confirmed', materialUpdatedAt: '2026-08-11 10:20',
    drawingStatus: 'confirmed', drawingUpdatedAt: '2026-08-11 10:20',
    activities: [{ id: 'TA-AS202608004', time: '2026-08-11 10:20', operator: '张伟', content: '售后返修技术准备确认完成，生成 V2' }],
    sourceType: 'after_sales', sourceId: 'AS202608004', sourceLabel: '售后返修', afterSalesType: 'repair', originalOrderId: 'O005',
  }
  productionTechnicalMaterials[seededAfterSalesProduction.id] = [{
    id: 'TM-ASPROD-AS202608004-1', orderId: seededAfterSalesProduction.id, name: '铜芯控制线', specification: 'RVV 4×1.5mm²', unit: '米', requiredQuantity: 3,
    remark: '成品返修领料', owner: '张伟', status: 'confirmed', updatedAt: '2026-08-11 10:20',
  }]
  productionTechnicalDrawings[seededAfterSalesProduction.id] = [{
    id: 'TD-ASPROD-AS202608004-1', orderId: seededAfterSalesProduction.id, name: '电气控制模块-总装图.pdf', version: 'D2.0', uploadedAt: '2026-08-11 10:20', uploader: '张伟', owner: '张伟', status: 'confirmed',
  }]
  productionTechnicalVersions[seededAfterSalesProduction.id] = [{
    id: 'TV-ASPROD-AS202608004-1', orderId: seededAfterSalesProduction.id, version: 'V2', confirmedBy: '张伟', confirmedAt: '2026-08-11 10:20', materialVersion: 'M2', drawingVersion: 'D2',
  }]
}

export const appendAfterSalesProductionTask = (payload: {
  taskId: string
  taskNo: string
  orderNo: string
  customerName: string
  productName: string
  quantity: number
  technicalVersion: string
  owner: string
  createdAt: string
  sourceId: string
  kind: 'rework' | 'replenishment'
  reason: string
}): void => {
  if (productionOrders.some((item) => item.id === payload.taskId)) return

  const isRework = payload.kind === 'rework'
  const order: ProductionOrderState = {
    id: payload.taskId,
    orderNo: payload.orderNo,
    customerName: payload.customerName,
    productName: payload.productName,
    contractQuantity: payload.quantity,
    executionQuantity: payload.quantity,
    technicalVersion: payload.technicalVersion,
    technicalStatus: 'confirmed',
    material: { status: 'pending', updatedAt: null },
    production: { status: 'pending', updatedAt: null },
    inbound: { status: 'pending', updatedAt: null },
    exception: { status: 'none', updatedAt: null },
    owner: payload.owner,
    updatedAt: payload.createdAt,
    category: 'pendingMaterial',
    producedQuantity: 0,
    producingQuantity: 0,
    inboundAppliedQuantity: 0,
    permissions: allPermissions,
    sourceType: 'after_sales',
    sourceId: payload.sourceId,
    sourceLabel: getAfterSalesSourceLabel(isRework ? 'repair' : 'replenishment', payload.sourceId),
  }
  productionOrders.unshift(order)
  materialApplications[payload.taskId] = []
  productionBatches[payload.taskId] = []
  productionExceptions[payload.taskId] = []
  reworkRecords[payload.taskId] = []
  inboundApplications[payload.taskId] = []

  productionTechnicalDetails[payload.taskId] = {
    id: payload.taskId,
    orderNo: payload.orderNo,
    customerName: payload.customerName,
    productName: payload.productName,
    contractQuantity: payload.quantity,
    executionQuantity: payload.quantity,
    status: 'confirmed',
    technicalVersion: payload.technicalVersion,
    owner: '技术部 · 刘工',
    materialVersion: 'M1',
    drawingVersion: 'D1',
    materialStatus: 'confirmed',
    materialUpdatedAt: payload.createdAt,
    drawingStatus: 'confirmed',
    drawingUpdatedAt: payload.createdAt,
    activities: [{ id: `TA-${payload.taskId}`, time: payload.createdAt, operator: '售后服务', content: `读取原订单技术版本 ${payload.technicalVersion}` }],
  }
  productionTechnicalMaterials[payload.taskId] = [{ id: `TM-${payload.taskId}`, orderId: payload.taskId, name: '售后任务材料', specification: '按原技术版本执行', unit: '套', requiredQuantity: payload.quantity, remark: payload.reason, owner: payload.owner, status: 'confirmed', updatedAt: payload.createdAt }]
  productionTechnicalDrawings[payload.taskId] = []
  productionTechnicalVersions[payload.taskId] = [{ id: `TV-${payload.taskId}`, orderId: payload.taskId, version: payload.technicalVersion, confirmedBy: '售后服务', confirmedAt: payload.createdAt, materialVersion: 'M1', drawingVersion: 'D1' }]
}

onAfterSalesTechnicalConfirmed((event) => {
  if (productionOrders.some((item) => item.id === event.productionTaskId)) return
  const sourceLabel = getAfterSalesSourceLabel(event.afterSalesType, event.afterSalesNo)
  productionOrders.unshift({
    id: event.productionTaskId,
    orderNo: event.orderNo,
    customerName: event.customerName,
    productName: event.productName,
    contractQuantity: event.quantity,
    executionQuantity: event.quantity,
    technicalVersion: event.technicalVersion,
    technicalStatus: 'confirmed',
    material: { status: 'pending', updatedAt: null },
    production: { status: 'pending', updatedAt: null },
    inbound: { status: 'pending', updatedAt: null },
    exception: { status: 'none', updatedAt: null },
    owner: event.owner,
    updatedAt: event.confirmedAt,
    category: 'pendingMaterial',
    producedQuantity: 0,
    producingQuantity: 0,
    inboundAppliedQuantity: 0,
    permissions: allPermissions,
    sourceType: 'after_sales',
    sourceId: event.afterSalesNo,
    sourceLabel,
  })
  materialApplications[event.productionTaskId] = []
  productionBatches[event.productionTaskId] = []
  productionExceptions[event.productionTaskId] = []
  reworkRecords[event.productionTaskId] = []
  inboundApplications[event.productionTaskId] = []
  productionTechnicalDetails[event.productionTaskId] = {
    ...event.detail,
    id: event.productionTaskId,
    status: 'confirmed',
    technicalVersion: event.technicalVersion,
  }
  productionTechnicalMaterials[event.productionTaskId] = event.materials.map((material, index) => ({
    ...material,
    id: `TM-${event.productionTaskId}-${index + 1}`,
    orderId: event.productionTaskId,
    status: 'confirmed',
  }))
  productionTechnicalDrawings[event.productionTaskId] = event.drawings.map((drawing, index) => ({
    ...drawing,
    id: `TD-${event.productionTaskId}-${index + 1}`,
    orderId: event.productionTaskId,
    status: 'confirmed',
  }))
  productionTechnicalVersions[event.productionTaskId] = event.versions.map((version, index) => ({
    ...version,
    id: `TV-${event.productionTaskId}-${index + 1}`,
    orderId: event.productionTaskId,
  }))
  emitAfterSalesWorkflowStage({
    afterSalesNo: event.afterSalesNo,
    stage: 'waiting_material',
    operator: event.owner,
    operatedAt: event.confirmedAt,
    detail: `技术确认完成，生成 ${event.technicalVersion}，生产管理所有环节从待处理状态开始`,
  })
})

onAfterSalesMaterialDispatched((event) => {
  const order = productionOrders.find((item) => item.sourceId === event.afterSalesNo)
  if (!order) return
  const record = (materialApplications[order.id] ?? []).find((item) => item.applicationNo === event.applicationNo)
  if (!record) return
  record.status = 'received'
  record.receivedQuantity = record.requestedQuantity
  record.dispatchTime = event.operatedAt
  record.receivedAt = event.operatedAt
  record.operator = event.operator
  refreshMaterial(order.id)
  emitAfterSalesWorkflowStage({
    afterSalesNo: event.afterSalesNo,
    stage: 'waiting_production',
    operator: event.operator,
    operatedAt: event.operatedAt,
    detail: `仓库已完成领料审批和出库：${event.applicationNo}`,
  })
})

onWarehouseProductionRejected((event) => {
  const order = productionOrders.find((item) => item.orderNo === event.orderNo)
  if (!order) return

  if (event.stage === 'material') {
    const record = (materialApplications[order.id] ?? [])
      .find((item) => item.applicationNo === event.applicationNo)
    if (record) record.status = 'rejected'
    order.technicalStatus = 'reconfirm'
    order.material = { status: 'pending', updatedAt: event.rejectedAt }
    if (order.production.status !== 'pending') {
      order.production = { status: 'paused', updatedAt: event.rejectedAt }
    }
    const technicalDetail = productionTechnicalDetails[order.id]
    if (technicalDetail) {
      technicalDetail.status = 'pending'
      technicalDetail.materialStatus = 'pending'
      technicalDetail.materialUpdatedAt = event.rejectedAt
      technicalDetail.activities.unshift({
        id: `TA-REJECT-${Date.now()}`,
        time: event.rejectedAt,
        operator: '仓库 · 系统管理员',
        content: `领料申请被驳回，返回技术确认：${event.reason}`,
      })
    }
    returnTechnicalPreparationForConfirmation(order.orderNo, event.reason)
  } else {
    const record = (inboundApplications[order.id] ?? [])
      .find((item) => item.applicationNo === event.applicationNo)
    if (record) record.status = 'rejected'
    order.inbound = { status: 'rejected', updatedAt: event.rejectedAt }
  }

  order.updatedAt = event.rejectedAt
  refreshCategory(order)
})

export const completeAfterSalesProductionTask = (taskId: string, completedAt: string): void => {
  const order = findOrder(taskId)
  if (!order || order.sourceType !== 'after_sales') return
  const records = productionBatches[taskId] ?? []
  records.forEach((record) => {
    record.completedQuantity = record.quantity
    record.status = 'completed'
    record.completedAt = completedAt
    record.startedAt ??= completedAt
  })
  ;(reworkRecords[taskId] ?? []).forEach((record) => {
    record.status = 'completed'
    record.completedAt = completedAt
  })
  order.producedQuantity = order.executionQuantity
  order.producingQuantity = 0
  order.production = { status: 'completed', updatedAt: completedAt }
  order.exception = { status: 'none', updatedAt: completedAt }
  const isRepair = order.sourceLabel?.includes('售后返修')
  order.inbound = { status: isRepair ? 'applied' : 'pending', updatedAt: isRepair ? completedAt : null }
  order.inboundAppliedQuantity = isRepair ? order.executionQuantity : 0
  order.category = isRepair ? 'completed' : 'pendingInbound'
  order.updatedAt = completedAt
}

function getOrderTechnicalMaterials(orderId: string): TechnicalMaterial[] {
  return productionTechnicalMaterials[orderId] ?? getMockTechnicalMaterials(orderId) ?? []
}

function buildMaterialUsageSummaries(orderId: string): MaterialUsageSummary[] {
  const records = materialApplications[orderId] ?? []

  return getOrderTechnicalMaterials(orderId).map((material) => {
    const materialRecords = records.filter((record) => record.materialId === material.id)
    const appliedQuantity = materialRecords
      .filter((record) => !['rejected', 'shortage'].includes(record.status))
      .reduce((total, record) => total + record.requestedQuantity, 0)
    const receivedQuantity = materialRecords.reduce((total, record) => total + record.receivedQuantity, 0)
    const hasShortage = materialRecords.some((record) => record.status === 'shortage')
    const status: MaterialUsageSummary['status'] = receivedQuantity >= material.requiredQuantity
      ? 'completed'
      : hasShortage
        ? 'shortage'
        : appliedQuantity > 0 || receivedQuantity > 0 ? 'partial' : 'pending'

    return {
      materialId: material.id,
      materialName: material.name,
      materialSpecification: material.specification,
      materialUnit: material.unit,
      requiredQuantity: material.requiredQuantity,
      appliedQuantity,
      receivedQuantity,
      unappliedQuantity: Math.max(0, material.requiredQuantity - appliedQuantity),
      remainingQuantity: Math.max(0, material.requiredQuantity - receivedQuantity),
      status,
    }
  })
}

const productionTechnicalHandlers = Object.keys(productionTechnicalDetails).flatMap((orderId) => [
  http.get(`/api/orders/${orderId}/technical-preparation`, async ({ request }) => {
    await delay(260)
    if (!isAuthorized(request)) return unauthorized()
    return HttpResponse.json(productionTechnicalDetails[orderId])
  }),
  http.get(`/api/orders/${orderId}/materials`, async ({ request }) => {
    await delay(240)
    if (!isAuthorized(request)) return unauthorized()
    return HttpResponse.json(productionTechnicalMaterials[orderId])
  }),
  http.get(`/api/orders/${orderId}/drawings`, async ({ request }) => {
    await delay(240)
    if (!isAuthorized(request)) return unauthorized()
    return HttpResponse.json(productionTechnicalDrawings[orderId])
  }),
  http.get(`/api/orders/${orderId}/technical-versions`, async ({ request }) => {
    await delay(240)
    if (!isAuthorized(request)) return unauthorized()
    return HttpResponse.json(productionTechnicalVersions[orderId])
  }),
])

export const productionHandlers = [
  http.get('/api/orders/:id/technical-preparation', async ({ params, request }) => {
    const detail = productionTechnicalDetails[String(params.id)]
    if (!detail) return undefined
    await delay(260)
    if (!isAuthorized(request)) return unauthorized()
    return HttpResponse.json(detail)
  }),
  http.get('/api/orders/:id/materials', async ({ params, request }) => {
    const records = productionTechnicalMaterials[String(params.id)]
    if (!records) return undefined
    await delay(240)
    if (!isAuthorized(request)) return unauthorized()
    return HttpResponse.json(records)
  }),
  http.get('/api/orders/:id/drawings', async ({ params, request }) => {
    const records = productionTechnicalDrawings[String(params.id)]
    if (!records) return undefined
    await delay(240)
    if (!isAuthorized(request)) return unauthorized()
    return HttpResponse.json(records)
  }),
  http.get('/api/orders/:id/technical-versions', async ({ params, request }) => {
    const records = productionTechnicalVersions[String(params.id)]
    if (!records) return undefined
    await delay(240)
    if (!isAuthorized(request)) return unauthorized()
    return HttpResponse.json(records)
  }),
  ...productionTechnicalHandlers,
  http.get('/api/production/orders', async ({ request }) => {
    await delay(520)
    if (!isAuthorized(request)) return unauthorized()
    const url = new URL(request.url)
    const keyword = url.searchParams.get('keyword')?.trim().toLowerCase()
    const category = url.searchParams.get('category') as ProductionFilterKey | null
    const materialStatus = url.searchParams.get('materialStatus') as ProductionMaterialStatus | null
    const productionStatus = url.searchParams.get('productionStatus')
    const hasException = url.searchParams.get('hasException')
    const owner = url.searchParams.get('owner')
    const startDate = url.searchParams.get('startDate')
    const endDate = url.searchParams.get('endDate')
    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1))
    const pageSize = Math.max(1, Number(url.searchParams.get('pageSize') ?? 6))
    const filtered = productionOrders.filter((order) => {
      const matchesKeyword = !keyword || [order.orderNo, order.customerName, order.productName, order.sourceId ?? '', order.sourceLabel ?? ''].some((value) => value.toLowerCase().includes(keyword))
      const matchesSelectedCategory = matchesCategory(order, category)
      const matchesMaterial = !materialStatus || order.material.status === materialStatus
      const matchesProduction = !productionStatus || order.production.status === productionStatus
      const matchesException = hasException === null || (hasException === 'true' ? order.exception.status !== 'none' : order.exception.status === 'none')
      const matchesOwner = !owner || order.owner === owner
      const date = order.updatedAt.slice(0, 10)
      return matchesKeyword && matchesSelectedCategory && matchesMaterial && matchesProduction && matchesException && matchesOwner
        && (!startDate || date >= startDate) && (!endDate || date <= endDate)
    })
    const start = (page - 1) * pageSize
    const summary = productionOrders.reduce((result, order) => {
      result.all += 1
      if (matchesCategory(order, 'pendingMaterial')) result.pendingMaterial += 1
      if (matchesCategory(order, 'producing')) result.producing += 1
      if (matchesCategory(order, 'pendingInbound')) result.pendingInbound += 1
      if (matchesCategory(order, 'completed')) result.completed += 1
      return result
    }, { all: 0, pendingMaterial: 0, producing: 0, pendingInbound: 0, completed: 0 })
    const response: ProductionOrdersResponse = { summary, items: filtered.slice(start, start + pageSize), total: filtered.length, page, pageSize }
    return HttpResponse.json(response)
  }),
  http.get('/api/production/orders/:orderId', async ({ params, request }) => {
    await delay(320)
    if (!isAuthorized(request)) return unauthorized()
    const order = findOrder(String(params.orderId))
    return order ? HttpResponse.json(order) : HttpResponse.json({ message: '生产订单不存在' }, { status: 404 })
  }),
  http.post('/api/production/orders/:orderId/reject', async ({ params, request }) => {
    await delay(320)
    if (!isAuthorized(request)) return unauthorized()
    const order = findOrder(String(params.orderId))
    if (!order) return HttpResponse.json({ message: '生产订单不存在' }, { status: 404 })
    const payload = await request.json() as ProductionRejectPayload
    const rejectedAt = now()

    if (payload.stage === 'material') {
      order.technicalStatus = 'reconfirm'
      order.material = { status: 'pending', updatedAt: rejectedAt }
      if (order.production.status !== 'pending') {
        order.production = { status: 'paused', updatedAt: rejectedAt }
      }
      returnTechnicalPreparationForConfirmation(order.orderNo, payload.reason)
    } else if (payload.stage === 'production') {
      ;(productionBatches[order.id] ?? [])
        .filter((batch) => batch.status === 'producing')
        .forEach((batch) => { batch.status = 'paused' })
      order.production = { status: 'pending', updatedAt: rejectedAt }
    } else {
      const latestApplication = [...(inboundApplications[order.id] ?? [])]
        .reverse()
        .find((application) => application.status !== 'confirmed')
      if (latestApplication) latestApplication.status = 'rejected'
      order.inbound = { status: 'rejected', updatedAt: rejectedAt }
    }

    order.updatedAt = rejectedAt
    refreshCategory(order)
    return HttpResponse.json(order)
  }),
  http.post('/api/orders/:id/material-applications', async ({ params, request }) => {
    await delay(320)
    if (!isAuthorized(request)) return unauthorized()
    const orderId = String(params.id)
    const order = findOrder(orderId)
    if (!order) return HttpResponse.json({ message: '生产订单不存在' }, { status: 404 })
    const payload = await request.json() as MaterialApplicationPayload
    const material = getOrderTechnicalMaterials(orderId).find((item) => item.id === payload.materialId)
    if (!material) return HttpResponse.json({ message: '原材料不存在，请先在技术准备中配置' }, { status: 400 })
    const summary = buildMaterialUsageSummaries(orderId).find((item) => item.materialId === payload.materialId)
    if (!summary || payload.requestedQuantity > summary.unappliedQuantity) {
      return HttpResponse.json({ message: '申请数量超过该材料待申请数量' }, { status: 400 })
    }
    const actionTime = now()
    sequence += 1
    const record: MaterialApplication = { id: `MA${sequence}`, orderId, materialId: material.id, materialName: material.name, materialSpecification: material.specification, materialUnit: material.unit, applicationNo: `LL${Date.now()}`, sequence: (materialApplications[orderId]?.length ?? 0) + 1, requestedQuantity: payload.requestedQuantity, receivedQuantity: 0, status: 'pending', requestTime: actionTime, dispatchTime: null, receivedAt: null, applicant: payload.applicant?.trim() || '系统管理员', operator: null, remark: payload.remark, sourceType: order.sourceType, sourceId: order.sourceId, sourceLabel: order.sourceLabel }
    materialApplications[orderId] = [...(materialApplications[orderId] ?? []), record]
    if (order.sourceType === 'after_sales' && order.sourceId) {
      emitAfterSalesMaterialApplication({
        productionTaskId: order.id,
        afterSalesNo: order.sourceId,
        afterSalesType: order.sourceLabel?.includes('返修') ? 'repair' : 'replenishment',
        orderNo: order.orderNo,
        productName: order.productName,
        technicalVersion: order.technicalVersion,
        productionOwner: order.owner,
        applicationId: record.id,
        applicationNo: record.applicationNo,
        materialId: record.materialId,
        materialName: record.materialName,
        materialSpecification: record.materialSpecification,
        materialUnit: record.materialUnit,
        requestedQuantity: record.requestedQuantity,
        applicant: record.applicant,
        appliedAt: record.requestTime,
        remark: record.remark,
      })
    }
    refreshMaterial(orderId)
    return HttpResponse.json(record, { status: 201 })
  }),
  http.post('/api/material-applications/:id/:action', async ({ params, request }) => {
    await delay(280)
    if (!isAuthorized(request)) return unauthorized()
    const applicationId = String(params.id)
    const action = String(params.action)
    const orderId = Object.keys(materialApplications).find((id) => materialApplications[id].some((item) => item.id === applicationId))
    const record = orderId ? materialApplications[orderId].find((item) => item.id === applicationId) : undefined
    if (!orderId || !record) return HttpResponse.json({ message: '领料申请不存在' }, { status: 404 })
    if (action === 'approve') {
      const availableStock = warehouseMaterialStock[record.materialId] ?? record.requestedQuantity
      if (record.requestedQuantity > availableStock) {
        record.status = 'shortage'
        refreshMaterial(orderId)
        return HttpResponse.json({ message: '原料不足，无法审批出库' }, { status: 409 })
      }
      record.status = 'approved'
    }
    else if (action === 'reject') record.status = 'rejected'
    else if (action === 'dispatch') {
      if (record.status !== 'approved') return HttpResponse.json({ message: '领料申请审批通过后才能出库' }, { status: 409 })
      const availableStock = warehouseMaterialStock[record.materialId] ?? record.requestedQuantity
      if (record.requestedQuantity > availableStock) {
        record.status = 'shortage'
        refreshMaterial(orderId)
        return HttpResponse.json({ message: '原料不足，无法出库' }, { status: 409 })
      }
      record.status = 'dispatched'
      record.dispatchTime = now()
      record.operator = '仓库 · 系统管理员'
      warehouseMaterialStock[record.materialId] = Math.max(0, availableStock - record.requestedQuantity)
    }
    else if (action === 'receive') {
      if (record.status !== 'dispatched') return HttpResponse.json({ message: '仓库完成审批出库后才能领取' }, { status: 409 })
      record.status = 'received'
      record.receivedQuantity = record.requestedQuantity
      record.receivedAt = now()
      record.operator = record.operator ?? '生产 · 系统管理员'
      const order = findOrder(orderId)
      if (order?.sourceType === 'after_sales' && order.sourceId) {
        emitAfterSalesWorkflowStage({ afterSalesNo: order.sourceId, stage: 'waiting_production', operator: record.operator, operatedAt: record.receivedAt, detail: `已领取 ${record.materialName} ${record.receivedQuantity} ${record.materialUnit}` })
      }
    }
    else if (action === 'shortage') record.status = 'shortage'
    else return HttpResponse.json({ message: '不支持的领料操作' }, { status: 400 })
    refreshMaterial(orderId)
    return HttpResponse.json(record)
  }),
  http.post('/api/orders/:id/production-records', async ({ params, request }) => {
    await delay(320)
    if (!isAuthorized(request)) return unauthorized()
    const orderId = String(params.id)
    if (!findOrder(orderId)) return HttpResponse.json({ message: '生产订单不存在' }, { status: 404 })
    const payload = await request.json() as ProductionBatchPayload
    sequence += 1
    const record: ProductionBatch = { id: `PB${sequence}`, orderId, batchNo: `P${String((productionBatches[orderId]?.length ?? 0) + 1).padStart(3, '0')}`, quantity: payload.quantity, completedQuantity: 0, status: 'pending', startedAt: null, completedAt: null, owner: payload.owner?.trim() || '系统管理员', remark: payload.remark }
    productionBatches[orderId] = [...(productionBatches[orderId] ?? []), record]
    refreshProduction(orderId)
    return HttpResponse.json(record, { status: 201 })
  }),
  http.post('/api/production-records/:id/:action', async ({ params, request }) => {
    await delay(280)
    if (!isAuthorized(request)) return unauthorized()
    const batchId = String(params.id)
    const action = String(params.action)
    const orderId = Object.keys(productionBatches).find((id) => productionBatches[id].some((item) => item.id === batchId))
    const record = orderId ? productionBatches[orderId].find((item) => item.id === batchId) : undefined
    if (!orderId || !record) return HttpResponse.json({ message: '生产批次不存在' }, { status: 404 })
    if (action === 'start' || action === 'resume') { record.status = 'producing'; record.startedAt = record.startedAt ?? now() }
    else if (action === 'complete') { record.status = 'completed'; record.completedQuantity = record.quantity; record.completedAt = now() }
    else if (action === 'pause') record.status = 'paused'
    else if (action === 'record') { const payload = await request.json() as ProductionRecordPayload; record.completedQuantity = Math.min(record.quantity, payload.completedQuantity); record.status = record.completedQuantity >= record.quantity ? 'completed' : 'producing'; if (record.status === 'completed') record.completedAt = now() }
    else return HttpResponse.json({ message: '不支持的生产操作' }, { status: 400 })
    refreshProduction(orderId)
    const order = findOrder(orderId)
    if (order?.sourceType === 'after_sales' && order.sourceId) {
      emitAfterSalesWorkflowStage({
        afterSalesNo: order.sourceId,
        stage: order.production.status === 'completed' ? 'waiting_inbound' : 'waiting_production',
        operator: record.owner,
        operatedAt: order.updatedAt,
        detail: order.production.status === 'completed'
          ? `${order.sourceLabel?.includes('返修') ? '成品维修' : '补货生产'}完成，等待申请入库`
          : `${order.sourceLabel?.includes('返修') ? '成品维修' : '补货生产'}进行中`,
      })
    }
    return HttpResponse.json(record)
  }),
  http.get('/api/orders/:id/production-exceptions', async ({ params, request }) => {
    await delay(260)
    if (!isAuthorized(request)) return unauthorized()
    const orderId = String(params.id)
    return findOrder(orderId) ? HttpResponse.json(productionExceptions[orderId] ?? []) : HttpResponse.json({ message: '生产订单不存在' }, { status: 404 })
  }),
  http.post('/api/orders/:id/production-exceptions', async ({ params, request }) => {
    await delay(320)
    if (!isAuthorized(request)) return unauthorized()
    const orderId = String(params.id)
    const order = findOrder(orderId)
    if (!order) return HttpResponse.json({ message: '生产订单不存在' }, { status: 404 })
    const payload = await request.json() as ProductionExceptionPayload
    const batch = (productionBatches[orderId] ?? []).find((item) => item.id === payload.batchId)
    if (!batch) return HttpResponse.json({ message: '关联生产批次不存在' }, { status: 400 })
    if (payload.quantity <= 0 || payload.quantity > batch.quantity) {
      return HttpResponse.json({ message: '异常数量超过关联批次数量' }, { status: 400 })
    }
    sequence += 1
    const record: ProductionExceptionRecord = { id: `PE${sequence}`, orderId, type: payload.type, batchId: batch.id, batchNo: batch.batchNo, quantity: payload.quantity, occurredAt: now(), description: payload.description, owner: payload.owner?.trim() || '系统管理员', status: 'processing', handling: payload.handling, completedAt: null }
    productionExceptions[orderId] = [...(productionExceptions[orderId] ?? []), record]
    order.exception = { status: 'exists', updatedAt: touch(order) }
    if (payload.handling === 'pause' || payload.handling === 'rework') order.production = { status: 'paused', updatedAt: order.updatedAt }
    refreshCategory(order)
    return HttpResponse.json(record, { status: 201 })
  }),
  http.get('/api/orders/:id/rework-records', async ({ params, request }) => {
    await delay(260)
    if (!isAuthorized(request)) return unauthorized()
    const orderId = String(params.id)
    return findOrder(orderId) ? HttpResponse.json(reworkRecords[orderId] ?? []) : HttpResponse.json({ message: '生产订单不存在' }, { status: 404 })
  }),
  http.post('/api/orders/:id/rework-records', async ({ params, request }) => {
    await delay(320)
    if (!isAuthorized(request)) return unauthorized()
    const orderId = String(params.id)
    const order = findOrder(orderId)
    if (!order) return HttpResponse.json({ message: '生产订单不存在' }, { status: 404 })
    const payload = await request.json() as ReworkPayload
    const batch = (productionBatches[orderId] ?? []).find((item) => item.id === payload.sourceBatchId)
    if (!batch) return HttpResponse.json({ message: '原生产批次不存在' }, { status: 400 })
    sequence += 1
    const record: ReworkRecord = { id: `RW${sequence}`, orderId, reworkNo: `RW${Date.now()}`, sourceBatchId: batch.id, sourceBatchNo: batch.batchNo, quantity: payload.quantity, reason: payload.reason, owner: payload.owner, startedAt: now(), completedAt: null, status: 'producing' }
    reworkRecords[orderId] = [...(reworkRecords[orderId] ?? []), record]
    order.exception = { status: 'rework', updatedAt: touch(order) }
    order.production = { status: 'paused', updatedAt: order.updatedAt }
    refreshCategory(order)
    return HttpResponse.json(record, { status: 201 })
  }),
  http.get('/api/orders/:id/inbound-applications', async ({ params, request }) => {
    await delay(260)
    if (!isAuthorized(request)) return unauthorized()
    const orderId = String(params.id)
    const order = findOrder(orderId)
    if (!order) return HttpResponse.json({ message: '生产订单不存在' }, { status: 404 })
    const appliedQuantity = calculateInboundApplied(orderId)
    const response: InboundApplicationsResponse = { orderId, orderNo: order.orderNo, producedQuantity: order.producedQuantity, appliedQuantity, availableQuantity: Math.max(0, order.producedQuantity - appliedQuantity), records: inboundApplications[orderId] ?? [] }
    return HttpResponse.json(response)
  }),
  http.post('/api/orders/:id/inbound-applications', async ({ params, request }) => {
    await delay(320)
    if (!isAuthorized(request)) return unauthorized()
    const orderId = String(params.id)
    const order = findOrder(orderId)
    if (!order) return HttpResponse.json({ message: '生产订单不存在' }, { status: 404 })
    const payload = await request.json() as InboundApplicationPayload
    const batch = (productionBatches[orderId] ?? []).find((item) => item.id === payload.batchId)
    if (!batch) return HttpResponse.json({ message: '生产批次不存在' }, { status: 400 })
    const batchAppliedQuantity = (inboundApplications[orderId] ?? [])
      .filter((item) => item.batchId === batch.id && item.status !== 'rejected')
      .reduce((total, item) => total + item.quantity, 0)
    const availableQuantity = Math.max(0, batch.completedQuantity - batchAppliedQuantity)
    if (payload.quantity <= 0 || payload.quantity > availableQuantity) {
      return HttpResponse.json({ message: '申请数量超过该批次可申请入库数量' }, { status: 400 })
    }
    sequence += 1
    const record: InboundApplication = { id: `IA${sequence}`, orderId, applicationNo: `RK${Date.now()}`, batchId: batch.id, batchNo: batch.batchNo, quantity: payload.quantity, status: 'pending', appliedAt: now(), applicant: payload.applicant?.trim() || '系统管理员', remark: payload.remark, sourceType: order.sourceType, sourceId: order.sourceId, sourceLabel: order.sourceLabel }
    inboundApplications[orderId] = [...(inboundApplications[orderId] ?? []), record]
    appendWarehouseInboundApplication({
      applicationNo: record.applicationNo,
      orderNo: order.orderNo,
      productName: order.productName,
      productSpecification: '按已确认技术资料',
      productionBatchNo: record.batchNo,
      technicalVersion: order.technicalVersion,
      requestedQuantity: record.quantity,
      cumulativeProducedQuantity: order.producedQuantity,
      cumulativeInboundQuantity: order.inboundAppliedQuantity,
      applicant: record.applicant,
      appliedAt: record.appliedAt,
      remark: record.remark,
      sourceType: order.sourceType,
      sourceId: order.sourceId,
      sourceLabel: order.sourceLabel,
      productionTaskId: order.id,
      customerName: order.customerName,
      owner: order.owner,
    })
    refreshInbound(orderId)
    return HttpResponse.json(record, { status: 201 })
  }),
]
