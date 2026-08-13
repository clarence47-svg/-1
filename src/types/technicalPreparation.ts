export type TechnicalPreparationStatus =
  | 'pending'
  | 'inProgress'
  | 'confirmed'

export type TechnicalSectionStatus =
  | 'pending'
  | 'partial'
  | 'confirmed'

export type TechnicalSectionKey = 'materials' | 'drawings'

export interface TechnicalPreparationListItem {
  id: string
  orderNo: string
  customerName: string
  productName: string
  contractQuantity: number
  executionQuantity: number
  materialStatus: TechnicalSectionStatus
  materialUpdatedAt: string | null
  drawingStatus: TechnicalSectionStatus
  drawingUpdatedAt: string | null
  status: TechnicalPreparationStatus
  technicalVersion: string | null
  owner: string
  updatedAt: string
  sourceType?: 'after_sales'
  sourceId?: string
  sourceLabel?: string
  afterSalesType?: 'repair' | 'replenishment'
  originalOrderId?: string
}

export interface TechnicalPreparationSummary {
  pending: number
  inProgress: number
  confirmed: number
}

export interface TechnicalPreparationListResponse {
  summary: TechnicalPreparationSummary
  items: TechnicalPreparationListItem[]
  total: number
  page: number
  pageSize: number
}

export interface TechnicalPreparationQueryParams {
  keyword?: string
  status?: TechnicalPreparationStatus
  owner?: string
  drawingStatus?: TechnicalSectionStatus
  startDate?: string
  endDate?: string
  page: number
  pageSize: number
}

export interface TechnicalActivity {
  id: string
  time: string
  operator: string
  content: string
}

export interface TechnicalPreparationDetail {
  id: string
  orderNo: string
  customerName: string
  productName: string
  contractQuantity: number
  executionQuantity: number
  status: TechnicalPreparationStatus
  technicalVersion: string | null
  owner: string
  materialVersion: string
  drawingVersion: string
  materialStatus: TechnicalSectionStatus
  materialUpdatedAt: string | null
  drawingStatus: TechnicalSectionStatus
  drawingUpdatedAt: string | null
  activities: TechnicalActivity[]
  sourceType?: 'after_sales'
  sourceId?: string
  sourceLabel?: string
  afterSalesType?: 'repair' | 'replenishment'
  originalOrderId?: string
}

export interface TechnicalMaterial {
  id: string
  orderId: string
  name: string
  specification: string
  unit: string
  requiredQuantity: number
  remark: string
  owner: string
  status: TechnicalSectionStatus
  updatedAt: string
}

export interface TechnicalDrawing {
  id: string
  orderId: string
  name: string
  version: string
  uploadedAt: string
  uploader: string
  owner: string
  status: TechnicalSectionStatus
  materialIds?: string[]
}

export interface TechnicalVersion {
  id: string
  orderId: string
  version: string
  confirmedBy: string
  confirmedAt: string
  materialVersion: string
  drawingVersion: string
}

export interface MaterialPayload {
  name: string
  specification: string
  unit: string
  requiredQuantity: number
  remark: string
  owner: string
  status?: TechnicalSectionStatus
}

export interface DrawingPayload {
  action: 'upload' | 'update' | 'confirm'
  drawingId?: string
  name?: string
  version?: string
  owner?: string
  materialIds?: string[]
}

export interface TechnicalConfirmResponse {
  version: TechnicalVersion
  detail: TechnicalPreparationDetail
}
