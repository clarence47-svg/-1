import type { BusinessStatusValue } from './orders'

export type ShippingStatus =
  | 'notShipped'
  | 'available'
  | 'pendingApproval'
  | 'pendingShipment'
  | 'partial'
  | 'shipped'
  | 'approvalRejected'
  | 'shippingException'
  | 'logisticsException'
  | 'cancelled'

export type ShippingApprovalStatus = 'none' | 'pending' | 'approved' | 'rejected' | 'cancelled'
export type ShippingApplicationStatus = 'pendingApproval' | 'pendingShipment' | 'shipped' | 'rejected' | 'cancelled'
export type ShippingFilterKey =
  | 'all'
  | 'available'
  | 'pendingApproval'
  | 'pendingShipment'
  | 'partial'
  | 'shipped'
  | 'exception'
  | 'availableGroup'
  | 'pendingShipmentGroup'
export type ShippingSummaryKey = 'available' | 'pendingApproval' | 'pendingShipment' | 'partial' | 'pendingShipmentGroup' | 'shipped' | 'exception'
export type ShippingDrawerSection = 'overview' | 'applications' | 'shipments' | 'exceptions' | 'activities'
export type ShippingExceptionType = 'quantity' | 'product' | 'logistics' | 'address' | 'other'
export type ShippingExceptionStatus = 'pending' | 'processing' | 'completed'

export interface ShippingPermissions {
  canApplyShipment: boolean
  canApproveShipment: boolean
  canRejectShipment: boolean
  canConfirmShipment: boolean
  canCancelShipment: boolean
  canHandleShipmentException: boolean
}

export interface ShippingOrderListItem {
  id: string
  orderNo: string
  customerName: string
  productId: string
  productCode: string
  productName: string
  productSpecification: string
  executionQuantity: number
  inboundQuantity: number
  shippedQuantity: number
  reservedQuantity: number
  availableQuantity: number
  shippingStatus: ShippingStatus
  approvalStatus: ShippingApprovalStatus
  latestApplicationId: string | null
  latestExceptionType: ShippingExceptionType | null
  latestExceptionStatus: ShippingExceptionStatus | null
  latestShipmentAt: string | null
  owner: string
  updatedAt: string
  hasException: boolean
  permissions: ShippingPermissions
  sourceType?: 'after_sales'
  sourceId?: string
  sourceLabel?: string
}

export type ShippingSummary = Record<ShippingSummaryKey, number>

export interface ShippingOrdersResponse {
  summary: ShippingSummary
  items: ShippingOrderListItem[]
  total: number
  page: number
  pageSize: number
}

export interface ShippingOrdersQueryParams {
  keyword?: string
  category?: ShippingFilterKey
  shippingStatus?: ShippingStatus
  approvalStatus?: ShippingApprovalStatus
  hasException?: boolean
  owner?: string
  startDate?: string
  endDate?: string
  page: number
  pageSize: number
}

export interface ShippingApplication {
  id: string
  applicationNo: string
  sequence: number
  orderId: string
  orderNo: string
  productName: string
  requestedQuantity: number
  approvedQuantity: number | null
  actualQuantity: number | null
  receivingCompany: string
  consignee: string
  phone: string
  address: string
  expectedShippingDate: string
  logisticsMethod: string
  remark: string
  applicant: string
  appliedAt: string
  status: ShippingApplicationStatus
  approver: string | null
  approvedAt: string | null
  rejectionReason: string | null
  approvalRemark: string | null
  cancelledBy: string | null
  cancelledAt: string | null
  cancellationReason: string | null
  cancellationRemark: string | null
  shipmentRecordId: string | null
}

export interface ShipmentRecord {
  id: string
  shipmentNo: string
  sequence: number
  orderId: string
  applicationId: string
  applicationNo: string
  requestedQuantity: number
  approvedQuantity: number
  actualQuantity: number
  differenceQuantity: number
  differenceReason: string | null
  shippedAt: string
  logisticsCompany: string
  logisticsNo: string
  transportMethod: string
  shipper: string
  logisticsStatus: string
  receivingCompany: string
  consignee: string
  phone: string
  address: string
  remark: string
}

export interface ShippingException {
  id: string
  orderId: string
  shipmentRecordId: string | null
  type: ShippingExceptionType
  description: string
  occurredAt: string
  owner: string
  status: ShippingExceptionStatus
  result: string | null
  completedAt: string | null
  remark: string
}

export interface ShippingActivity {
  id: string
  orderId: string
  time: string
  operator: string
  action: string
  detail: string
  tone: BusinessStatusValue
}

export interface ShippingProductSummary {
  productId: string
  productCode: string
  productName: string
  productSpecification: string
  executionQuantity: number
  inboundQuantity: number
  shippedQuantity: number
  reservedQuantity: number
  availableQuantity: number
  shippingStatus: ShippingStatus
  updatedAt: string
}

export interface ShippingOrderDetail extends ShippingOrderListItem {
  products: ShippingProductSummary[]
  applications: ShippingApplication[]
  shipmentRecords: ShipmentRecord[]
  exceptions: ShippingException[]
  activities: ShippingActivity[]
}

export interface CreateShippingApplicationPayload {
  requestedQuantity: number
  receivingCompany: string
  consignee: string
  phone: string
  address: string
  expectedShippingDate: string
  logisticsMethod: string
  remark: string
  applicant: string
}

export interface ApproveShippingApplicationPayload {
  approver: string
  remark?: string
}

export interface RejectShippingApplicationPayload {
  reason: string
  remark?: string
  operator: string
}

export interface CancelShippingApplicationPayload {
  reason: string
  operator: string
  operatedAt: string
  remark?: string
}

export interface ConfirmShipmentPayload {
  actualQuantity: number
  shippedAt: string
  logisticsCompany: string
  logisticsNo: string
  transportMethod: string
  shipper: string
  differenceReason?: string
  remark?: string
}

export interface CreateShippingExceptionPayload {
  shipmentRecordId?: string
  type: ShippingExceptionType
  description: string
  occurredAt: string
  owner: string
  status: ShippingExceptionStatus
  result?: string
  completedAt?: string
  remark?: string
}
