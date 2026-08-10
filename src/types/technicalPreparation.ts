export type TechnicalPreparationStatus =
  | 'pending'
  | 'inProgress'
  | 'supplement'
  | 'confirmed'
  | 'reconfirm'

export type TechnicalSectionStatus =
  | 'pending'
  | 'partial'
  | 'confirmed'
  | 'supplement'
  | 'reconfirm'

export type TechnicalSectionKey = 'materials' | 'drawings' | 'requirements'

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
  requirementStatus: TechnicalSectionStatus
  requirementUpdatedAt: string | null
  status: TechnicalPreparationStatus
  technicalVersion: string | null
  owner: string
  updatedAt: string
}

export interface TechnicalPreparationSummary {
  pending: number
  inProgress: number
  supplement: number
  confirmed: number
  reconfirm: number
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
  requirementStatus: TechnicalSectionStatus
  requirementUpdatedAt: string | null
  requirements: TechnicalRequirements
  activities: TechnicalActivity[]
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
}

export interface TechnicalRequirements {
  processingRequirement: string
  dimensionRequirement: string
  qualityRequirement: string
  specialProcess: string
  technicalRemark: string
  updatedAt: string | null
}

export interface TechnicalVersion {
  id: string
  orderId: string
  version: string
  confirmedBy: string
  confirmedAt: string
  materialVersion: string
  drawingVersion: string
  requirementsSnapshot: TechnicalRequirements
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
  action: 'upload' | 'replace' | 'confirm'
  drawingId?: string
  name?: string
  version?: string
  uploader?: string
  owner?: string
}

export interface SupplementRequestPayload {
  missingItems: string[]
  description: string
}

export interface TechnicalConfirmResponse {
  version: TechnicalVersion
  detail: TechnicalPreparationDetail
}
