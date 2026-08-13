export type BusinessStatusValue = 'pending' | 'partial' | 'completed' | 'overdue'

export type OrderOverallStatus = 'pending' | 'partial' | 'completed'

export type OrderStageKey =
  | 'order'
  | 'technical'
  | 'material'
  | 'production'
  | 'inbound'
  | 'outbound'
  | 'payment'
  | 'invoice'
  | 'afterSales'

export interface OrderStageSummary {
  status: BusinessStatusValue
  updatedAt: string | null
}

export type OrderStages = Record<OrderStageKey, OrderStageSummary>

export interface OrderProductLine {
  id?: string
  nameModel: string
  specification: string
  unitPrice: number
  quantity: number
  amount: number
}

export interface OrderListItem {
  id: string
  orderNo: string
  customerName: string
  contractNo: string
  productName: string
  contractQuantity: number
  executionQuantity: number
  salesOwner: string
  createdAt: string
  deliveryDate: string
  overallStatus: OrderOverallStatus
  updatedAt: string
  stages: OrderStages
  products?: OrderProductLine[]
  totalPrice?: number
  settlementMethod?: string
}

export interface OrdersSummary {
  all: number
  pending: number
  partial: number
  completed: number
}

export interface OrdersResponse {
  summary: OrdersSummary
  items: OrderListItem[]
}

export interface OrdersQueryParams {
  keyword?: string
  status?: OrderOverallStatus
  owner?: string
  startDate?: string
  endDate?: string
}

export interface CreateOrderPayload {
  contractNo: string
  buyerName: string
  products: OrderProductLine[]
  totalPrice: number
  settlementMethod: string
  deliveryDate: string
}

export interface ContractDetail {
  contractNo: string
  buyerName: string
  products: OrderProductLine[]
  totalPrice: number
  settlementMethod: string
  deliveryDate: string
}

export interface StageRecordField {
  label: string
  value: string
}

export interface StageRecordItem {
  id: string
  title: string
  time: string
  operator: string
  status: string
  fields: StageRecordField[]
  sourceLabel?: string
}

export interface StageProgress {
  label: string
  current: string
  total: string
  prefix?: string
  suffix?: string
}

export interface StageRecordsResponse {
  orderId: string
  orderNo: string
  stage: OrderStageKey
  currentStatus: BusinessStatusValue
  progress?: StageProgress
  records: StageRecordItem[]
}

export interface QuantityChangeRecord {
  id: string
  beforeQuantity: number
  afterQuantity: number
  reason: string
  operator: string
  time: string
}

export interface QuantityChangesResponse {
  orderId: string
  orderNo: string
  records: QuantityChangeRecord[]
}
