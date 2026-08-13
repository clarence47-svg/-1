export type AfterSalesType = 'repair' | 'replenishment'

export type AfterSalesStatus =
  | 'pending_approval'
  | 'waiting_return'
  | 'waiting_inspection'
  | 'processing'
  | 'waiting_shipping'
  | 'completed'
  | 'rejected'
  | 'cancelled'
  | 'exception'

export type AfterSalesStage =
  | 'waiting_approval'
  | 'waiting_return_receipt'
  | 'waiting_technical_inspection'
  | 'waiting_technical_confirmation'
  | 'waiting_material'
  | 'waiting_production'
  | 'waiting_inventory_assessment'
  | 'waiting_replenishment_production'
  | 'waiting_inbound'
  | 'reworking'
  | 'repairing'
  | 'waiting_shipping'
  | 'shipping'
  | 'completed'
  | 'rejected'
  | 'cancelled'
  | 'exception_handling'

export type AfterSalesExceptionStatus = 'pending' | 'processing' | 'completed'

export interface AfterSalesPermissions {
  canCreateAfterSales: boolean
  canApproveAfterSales: boolean
  canRejectAfterSales: boolean
  canReceiveReturn: boolean
  canInspectAfterSales: boolean
  canRequestTechnicalReconfirmation: boolean
  canCreateRework: boolean
  canCreateReplenishment: boolean
  canCreateAfterSalesProduction: boolean
  canCreateAfterSalesShipment: boolean
  canHandleAfterSalesException: boolean
  canCompleteAfterSales: boolean
  canCancelAfterSales: boolean
}

export interface AfterSalesListItem {
  id: string
  afterSalesNo: string
  orderId: string
  orderNo: string
  customerName: string
  productName: string
  type: AfterSalesType
  quantity: number
  status: AfterSalesStatus
  currentStage: AfterSalesStage
  owner: string
  createdAt: string
  updatedAt: string
  expectedCompletionDate: string
  isOverdue: boolean
}

export interface AfterSalesSummary {
  pendingApproval: number
  waitingReturn: number
  waitingInspection: number
  processing: number
  waitingShipping: number
  completed: number
  exceptionOrOverdue: number
}

export interface AfterSalesListResponse {
  items: AfterSalesListItem[]
  total: number
  page: number
  pageSize: number
}

export interface AfterSalesQueryParams {
  keyword?: string
  type?: AfterSalesType
  status?: AfterSalesStatus
  currentStage?: AfterSalesStage
  owner?: string
  isOverdue?: boolean
  startDate?: string
  endDate?: string
  page: number
  pageSize: number
}

export interface AfterSalesApplication {
  issueType: string
  issueDescription: string
  customerFeedbackAt: string
  customerContact: string
  contactPhone: string
  attachments: string[]
  applicant: string
  appliedAt: string
  remark: string
}

export interface AfterSalesApprovalRecord {
  id: string
  result: 'approved' | 'rejected'
  operator: string
  operatedAt: string
  reason: string
  remark: string
}

export interface AfterSalesReturnReceipt {
  id: string
  requestedQuantity: number
  actualQuantity: number
  receivedAt: string
  receiver: string
  appearanceStatus: string
  packageStatus: string
  attachments: string[]
  differenceDescription: string
  remark: string
}

export interface AfterSalesInspection {
  id: string
  inspectedQuantity: number
  issueType: string
  issueCause: string
  repairable: boolean
  needsRework: boolean
  needsReplenishment: boolean
  involvesTechnicalChange: boolean
  handlingMethod: 'repair' | 'rework' | 'replenishment' | 'scrap' | 'other'
  inspector: string
  inspectedAt: string
  description: string
  attachments: string[]
}

export interface AfterSalesTechnicalRecord {
  id: string
  previousVersion: string
  newVersion: string
  taskNo: string
  status: 'waiting' | 'completed'
  operator: string
  operatedAt: string
  remark: string
}

export interface AfterSalesReworkRecord {
  id: string
  reworkNo: string
  sourceBatchNo: string
  quantity: number
  reason: string
  technicalVersion: string
  owner: string
  startedAt: string
  completedAt: string | null
  status: 'pending' | 'producing' | 'completed'
  remark: string
  sourceType: 'after_sales'
  sourceId: string
}

export interface AfterSalesReplenishmentRecord {
  id: string
  mode: 'inventory' | 'production'
  quantity: number
  availableQuantity: number
  taskNo: string
  technicalVersion: string
  status: 'created' | 'producing' | 'waiting_inbound' | 'ready'
  createdAt: string
  owner: string
  remark: string
  sourceType: 'after_sales'
  sourceId: string
}

export interface InventoryAvailability {
  afterSalesId: string
  productName: string
  requiredQuantity: number
  availableProductQuantity: number
  sufficient: boolean
  checkedAt: string
}

export interface AfterSalesShipment {
  id: string
  shipmentNo: string
  quantity: number
  receivingCompany: string
  consignee: string
  phone: string
  address: string
  logisticsCompany: string
  logisticsNo: string
  shippedAt: string
  shipper: string
  remark: string
  businessSource: 'after_sales'
  afterSalesId: string
}

export interface AfterSalesException {
  id: string
  type: string
  relatedBusiness: string
  description: string
  occurredAt: string
  owner: string
  status: AfterSalesExceptionStatus
  result: string
  completedAt: string | null
}

export interface AfterSalesActivity {
  id: string
  time: string
  operator: string
  action: string
  detail: string
  tone: 'default' | 'success' | 'warning' | 'danger'
}

export interface AfterSalesDetail extends AfterSalesListItem {
  contractQuantity: number
  executionQuantity: number
  shippedQuantity: number
  technicalVersion: string
  completionResult: string
  completedAt: string | null
  application: AfterSalesApplication
  approvals: AfterSalesApprovalRecord[]
  returnReceipts: AfterSalesReturnReceipt[]
  inspections: AfterSalesInspection[]
  technicalRecords: AfterSalesTechnicalRecord[]
  reworks: AfterSalesReworkRecord[]
  replenishments: AfterSalesReplenishmentRecord[]
  shipments: AfterSalesShipment[]
  exceptions: AfterSalesException[]
  activities: AfterSalesActivity[]
  inventoryAvailability: InventoryAvailability
  permissions: AfterSalesPermissions
}

export interface CreateAfterSalesPayload {
  type: AfterSalesType
  quantity: number
  issueType: string
  issueDescription: string
  customerFeedbackAt: string
  customerContact: string
  contactPhone: string
  attachments: string[]
  expectedCompletionDate: string
  owner: string
  applicant: string
  remark: string
}

export interface AfterSalesApprovePayload { operator: string; remark?: string }
export interface AfterSalesRejectPayload { reason: string; operator: string; remark?: string }
export interface AfterSalesCancelPayload { reason: string; operator: string; operatedAt: string; remark?: string }

export interface ReturnReceiptPayload {
  actualQuantity: number
  receivedAt: string
  receiver: string
  appearanceStatus: string
  packageStatus: string
  attachments: string[]
  differenceDescription?: string
  remark?: string
}

export interface InspectionPayload {
  inspectedQuantity: number
  issueType: string
  issueCause: string
  repairable: boolean
  needsRework: boolean
  needsReplenishment: boolean
  involvesTechnicalChange: boolean
  handlingMethod: AfterSalesInspection['handlingMethod']
  inspector: string
  inspectedAt: string
  description: string
  attachments: string[]
}

export interface TechnicalReconfirmationPayload { operator: string; remark?: string }
export interface ReworkPayload { quantity: number; reason: string; owner: string; technicalVersion: string; remark?: string; markCompleted?: boolean }
export interface ReplenishmentPayload { mode: 'inventory'; quantity: number; owner: string; remark?: string }
export interface AfterSalesProductionPayload { quantity: number; owner: string; technicalVersion: string; remark?: string; markCompleted?: boolean }

export interface AfterSalesShipmentPayload {
  quantity: number
  receivingCompany: string
  consignee: string
  phone: string
  address: string
  logisticsCompany: string
  logisticsNo: string
  shippedAt: string
  shipper: string
  remark?: string
}

export interface AfterSalesExceptionPayload {
  type: string
  relatedBusiness: string
  description: string
  occurredAt: string
  owner: string
  status: AfterSalesExceptionStatus
  result?: string
  completedAt?: string
}

export interface CompleteAfterSalesPayload { result: string; completedAt: string; operator: string; remark?: string }
