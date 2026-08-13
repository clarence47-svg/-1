import type { BusinessStatusValue } from './orders'

export type ProductionFilterKey =
  | 'all'
  | 'pendingMaterial'
  | 'producing'
  | 'pendingInbound'
  | 'completed'

export type ProductionOverallCategory =
  | 'pendingMaterial'
  | 'pendingProduction'
  | 'producing'
  | 'pendingInbound'
  | 'completed'

export type ProductionMaterialStatus =
  | 'pending'
  | 'pendingApproval'
  | 'partial'
  | 'completed'
  | 'shortage'

export type ProductionExecutionStatus =
  | 'pending'
  | 'producing'
  | 'partial'
  | 'completed'
  | 'paused'

export type ProductionInboundStatus = 'pending' | 'partial' | 'applied' | 'rejected'
export type ProductionExceptionStatus = 'none' | 'exists' | 'rework'
export type ProductionTechnicalStatus = 'confirmed' | 'reconfirm'

export interface ProductionStageSummary<TStatus> {
  status: TStatus
  updatedAt: string | null
}

export interface ProductionOrderListItem {
  id: string
  orderNo: string
  customerName: string
  productName: string
  executionQuantity: number
  technicalVersion: string
  technicalStatus: ProductionTechnicalStatus
  material: ProductionStageSummary<ProductionMaterialStatus>
  production: ProductionStageSummary<ProductionExecutionStatus>
  inbound: ProductionStageSummary<ProductionInboundStatus>
  exception: ProductionStageSummary<ProductionExceptionStatus>
  owner: string
  updatedAt: string
  category: ProductionOverallCategory
  sourceType?: 'after_sales'
  sourceId?: string
  sourceLabel?: string
}

export type ProductionSummary = Record<ProductionFilterKey, number>

export interface ProductionOrdersResponse {
  summary: ProductionSummary
  items: ProductionOrderListItem[]
  total: number
  page: number
  pageSize: number
}

export interface ProductionOrdersQueryParams {
  keyword?: string
  category?: ProductionFilterKey
  materialStatus?: ProductionMaterialStatus
  productionStatus?: ProductionExecutionStatus
  hasException?: boolean
  owner?: string
  startDate?: string
  endDate?: string
  page: number
  pageSize: number
}

export type ProductionRejectStage = 'material' | 'production' | 'inbound'

export interface ProductionRejectPayload {
  stage: ProductionRejectStage
  reason: string
}

export interface ProductionPermissions {
  canApplyMaterial: boolean
  canApproveMaterial: boolean
  canStartProduction: boolean
  canRecordProduction: boolean
  canHandleException: boolean
  canCreateRework: boolean
  canApplyInbound: boolean
}

export interface ProductionOrderDetail extends ProductionOrderListItem {
  contractQuantity: number
  producedQuantity: number
  producingQuantity: number
  inboundAppliedQuantity: number
  permissions: ProductionPermissions
}

export type MaterialApplicationStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'dispatched'
  | 'received'
  | 'shortage'

export interface MaterialApplication {
  id: string
  orderId: string
  materialId: string
  materialName: string
  materialSpecification: string
  materialUnit: string
  applicationNo: string
  sequence: number
  requestedQuantity: number
  receivedQuantity: number
  status: MaterialApplicationStatus
  requestTime: string
  dispatchTime: string | null
  receivedAt: string | null
  applicant: string
  operator: string | null
  remark: string
  sourceType?: 'after_sales'
  sourceId?: string
  sourceLabel?: string
}

export interface MaterialUsageSummary {
  materialId: string
  materialName: string
  materialSpecification: string
  materialUnit: string
  requiredQuantity: number
  appliedQuantity: number
  receivedQuantity: number
  unappliedQuantity: number
  remainingQuantity: number
  status: 'pending' | 'partial' | 'completed' | 'shortage'
}

export interface MaterialRecordsResponse {
  orderId: string
  orderNo: string
  materials: MaterialUsageSummary[]
  records: MaterialApplication[]
}

export interface MaterialApplicationPayload {
  materialId: string
  requestedQuantity: number
  applicant: string
  remark: string
}

export type ProductionBatchStatus = 'pending' | 'producing' | 'completed' | 'paused'

export interface ProductionBatch {
  id: string
  orderId: string
  batchNo: string
  quantity: number
  completedQuantity: number
  status: ProductionBatchStatus
  startedAt: string | null
  completedAt: string | null
  owner: string
  remark: string
}

export interface ProductionRecordsResponse {
  orderId: string
  orderNo: string
  executionQuantity: number
  producedQuantity: number
  producingQuantity: number
  remainingQuantity: number
  records: ProductionBatch[]
}

export interface ProductionBatchPayload {
  quantity: number
  owner: string
  remark: string
}

export interface ProductionRecordPayload {
  completedQuantity: number
}

export type ProductionExceptionHandling = 'continue' | 'pause' | 'rework' | 'scrap' | 'other'
export type ProductionExceptionHandleStatus = 'pending' | 'processing' | 'completed'

export interface ProductionExceptionRecord {
  id: string
  orderId: string
  type: string
  batchId: string
  batchNo: string
  quantity: number
  occurredAt: string
  description: string
  owner: string
  status: ProductionExceptionHandleStatus
  handling: ProductionExceptionHandling
  completedAt: string | null
}

export interface ProductionExceptionPayload {
  type: string
  batchId: string
  quantity: number
  description: string
  owner: string
  handling: ProductionExceptionHandling
}

export type ReworkStatus = 'pending' | 'producing' | 'completed' | 'paused'

export interface ReworkRecord {
  id: string
  orderId: string
  reworkNo: string
  sourceBatchId: string
  sourceBatchNo: string
  quantity: number
  reason: string
  owner: string
  startedAt: string | null
  completedAt: string | null
  status: ReworkStatus
}

export interface ReworkPayload {
  sourceBatchId: string
  quantity: number
  reason: string
  owner: string
}

export type InboundApplicationStatus = 'pending' | 'confirmed' | 'rejected'

export interface InboundApplication {
  id: string
  orderId: string
  applicationNo: string
  batchId: string
  batchNo: string
  quantity: number
  status: InboundApplicationStatus
  appliedAt: string
  applicant: string
  remark: string
  sourceType?: 'after_sales'
  sourceId?: string
  sourceLabel?: string
}

export interface InboundApplicationsResponse {
  orderId: string
  orderNo: string
  producedQuantity: number
  appliedQuantity: number
  availableQuantity: number
  records: InboundApplication[]
}

export interface InboundApplicationPayload {
  batchId: string
  quantity: number
  applicant: string
  remark: string
}

export interface ProductionStatusPresentation {
  status: BusinessStatusValue
  label: string
}
