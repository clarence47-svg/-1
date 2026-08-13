export type WarehouseTabKey = 'tasks' | 'materials' | 'products' | 'transactions'

export type WarehouseOperationType =
  | 'materialInbound'
  | 'materialOutbound'
  | 'productInbound'
  | 'productOutbound'

export type WarehouseSummaryFilter = 'all' | WarehouseOperationType

export type WarehouseTaskType =
  | 'materialApplication'
  | 'materialInbound'
  | 'productInbound'
  | 'productOutbound'
  | 'shortage'
  | 'inventoryAdjustment'

export type WarehouseTaskStatus =
  | 'pendingApproval'
  | 'approved'
  | 'partiallyApproved'
  | 'processing'
  | 'completed'
  | 'rejected'
  | 'shortage'

export type InventoryStatus = 'shortage' | 'warning' | 'sufficient'

export type TransactionType = WarehouseOperationType

export type InventoryObjectType = 'material' | 'product'

export interface WarehouseSummary {
  pendingApproval: number
  shortage: number
  materialCount: number
  productCount: number
  transactionCount: number
}

export interface WarehouseTask {
  id: string
  businessNo: string
  orderNo: string | null
  type: WarehouseTaskType
  operationType: WarehouseOperationType
  objectName: string
  requestedQuantity: number
  applicant: string
  appliedAt: string
  updatedAt: string
  status: WarehouseTaskStatus
  relatedId: string
  materialId?: string
  productId?: string
  specification?: string
  expectedArrivalAt?: string
  owner?: string
  rejectionReason?: string
  remark: string
  sourceType?: 'after_sales'
  sourceId?: string
  sourceLabel?: string
}

export interface WarehouseListResponse<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface WarehouseTaskQueryParams {
  keyword?: string
  operationType?: WarehouseOperationType
  summaryFilter?: WarehouseSummaryFilter
  page: number
  pageSize: number
}

export interface WarehouseMaterialBatch {
  id: string
  batchNo: string
  inboundQuantity: number
  remainingQuantity: number
  inboundAt: string
  location: string
  operator: string
  remark: string
}

export interface WarehouseMaterial {
  id: string
  code: string
  name: string
  specification: string
  unit: string
  category: string
  totalQuantity: number
  availableQuantity: number
  reservedQuantity: number
  status: InventoryStatus
  updatedAt: string
  latestOperationType: WarehouseOperationType
  latestOperationAt: string
}

export interface WarehouseMaterialDetail extends WarehouseMaterial {
  batches: WarehouseMaterialBatch[]
  recentTransactions: WarehouseTransaction[]
}

export interface WarehouseMaterialQueryParams {
  keyword?: string
  status?: InventoryStatus
  category?: string
  page: number
  pageSize: number
}

export interface MaterialRequirement {
  id: string
  materialId: string
  materialName: string
  specification: string
  unit: string
  requestedQuantity: number
  availableQuantity: number
  approvedQuantity: number
  dispatchedQuantity: number
}

export interface WarehouseMaterialApplication {
  id: string
  applicationNo: string
  orderNo: string
  productName: string
  technicalVersion: string
  productionOwner: string
  applicant: string
  requestTime: string
  status: WarehouseTaskStatus
  requirements: MaterialRequirement[]
  remark: string
  sourceType?: 'after_sales'
  sourceId?: string
  sourceLabel?: string
}

export interface MaterialApplicationActionPayload {
  approvedQuantities?: Record<string, number>
  dispatchQuantities?: Record<string, number>
  operator?: string
  remark?: string
}

export interface MaterialShortage {
  id: string
  shortageNo: string
  materialId: string
  materialName: string
  specification: string
  orderNo: string | null
  missingQuantity: number
  reason: string
  expectedArrivalAt: string
  owner: string
  remark: string
  createdAt: string
  status: 'pending' | 'completed'
  sourceApplicationId?: string
  sourceType?: 'after_sales'
  sourceId?: string
  sourceLabel?: string
}

export interface MaterialShortagePayload {
  materialId: string
  materialName: string
  specification: string
  orderNo?: string | null
  missingQuantity: number
  reason: string
  expectedArrivalAt: string
  owner: string
  remark: string
  sourceApplicationId?: string
  sourceType?: 'after_sales'
  sourceId?: string
  sourceLabel?: string
}

export interface MaterialInboundPayload {
  quantity: number
  batchNo: string
  location: string
  inboundAt: string
  operator: string
  remark: string
}

export interface WarehouseProductBatch {
  id: string
  productionOrderNo: string
  productionBatchNo: string
  technicalVersion: string
  inboundQuantity: number
  remainingQuantity: number
  inboundAt: string
  location: string
  operator: string
  sourceType?: 'after_sales'
  sourceId?: string
  sourceLabel?: string
}

export interface WarehouseProduct {
  id: string
  code: string
  name: string
  specification: string
  totalQuantity: number
  availableQuantity: number
  reservedQuantity: number
  latestInboundAt: string | null
  status: InventoryStatus
  updatedAt: string
  latestOperationType: WarehouseOperationType
  latestOperationAt: string
}

export interface WarehouseProductDetail extends WarehouseProduct {
  batches: WarehouseProductBatch[]
  recentTransactions: WarehouseTransaction[]
}

export interface WarehouseProductQueryParams {
  keyword?: string
  status?: InventoryStatus
  page: number
  pageSize: number
}

export interface WarehouseInboundApplication {
  id: string
  applicationNo: string
  orderNo: string
  productId: string
  productCode: string
  productName: string
  productSpecification: string
  productionBatchNo: string
  technicalVersion: string
  requestedQuantity: number
  cumulativeProducedQuantity: number
  cumulativeInboundQuantity: number
  applicant: string
  appliedAt: string
  status: WarehouseTaskStatus
  remark: string
  sourceType?: 'after_sales'
  sourceId?: string
  sourceLabel?: string
  productionTaskId?: string
  customerName?: string
  owner?: string
}

export interface InboundConfirmPayload {
  actualQuantity: number
  inboundBatchNo: string
  location: string
  inboundAt: string
  operator: string
  remark: string
  differenceReason?: string
}

export type InventoryAdjustmentType = 'surplus' | 'loss' | 'correction' | 'other'

export interface InventoryAdjustmentPayload {
  objectType: InventoryObjectType
  objectId: string
  adjustmentType: InventoryAdjustmentType
  quantity: number
  reason: string
  operator: string
  adjustedAt: string
  remark: string
  taskId?: string
}

export interface WarehouseTaskRejectPayload {
  reason: string
}

export interface WarehouseTransaction {
  id: string
  transactionNo: string
  type: TransactionType
  objectType: InventoryObjectType
  objectId: string
  objectCode: string
  objectName: string
  specification: string
  quantityChange: number
  balanceAfter: number
  orderNo: string | null
  businessNo: string | null
  operator: string
  operatedAt: string
  remark: string
  sourceType?: 'after_sales'
  sourceId?: string
  sourceLabel?: string
}

export interface WarehouseTransactionQueryParams {
  keyword?: string
  orderNo?: string
  type?: TransactionType
  startDate?: string
  endDate?: string
  objectId?: string
  page: number
  pageSize: number
}
