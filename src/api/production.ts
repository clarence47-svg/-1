import type {
  InboundApplication,
  InboundApplicationPayload,
  InboundApplicationsResponse,
  MaterialApplication,
  MaterialApplicationPayload,
  MaterialRecordsResponse,
  ProductionBatch,
  ProductionBatchPayload,
  ProductionExceptionPayload,
  ProductionExceptionRecord,
  ProductionOrderDetail,
  ProductionOrdersQueryParams,
  ProductionOrdersResponse,
  ProductionRecordPayload,
  ProductionRecordsResponse,
  ProductionRejectPayload,
  ReworkPayload,
  ReworkRecord,
} from '../types/production'
import { apiClient } from './client'

export const getProductionOrders = async (
  params: ProductionOrdersQueryParams,
): Promise<ProductionOrdersResponse> => {
  const { data } = await apiClient.get<ProductionOrdersResponse>('/production/orders', { params })
  return data
}

export const getProductionOrderDetail = async (orderId: string): Promise<ProductionOrderDetail> => {
  const { data } = await apiClient.get<ProductionOrderDetail>(`/production/orders/${orderId}`)
  return data
}

export const rejectProductionStage = async (
  orderId: string,
  payload: ProductionRejectPayload,
): Promise<ProductionOrderDetail> => {
  const { data } = await apiClient.post<ProductionOrderDetail>(
    `/production/orders/${orderId}/reject`,
    payload,
  )
  return data
}

export const getMaterialApplications = async (orderId: string): Promise<MaterialRecordsResponse> => {
  const { data } = await apiClient.get<MaterialRecordsResponse>(`/orders/${orderId}/material-records`, {
    headers: { 'X-Production-Management': 'true' },
  })
  return data
}

export const createMaterialApplication = async (
  orderId: string,
  payload: MaterialApplicationPayload,
): Promise<MaterialApplication> => {
  const { data } = await apiClient.post<MaterialApplication>(`/orders/${orderId}/material-applications`, payload)
  return data
}

const postMaterialAction = async (applicationId: string, action: string): Promise<MaterialApplication> => {
  const { data } = await apiClient.post<MaterialApplication>(`/material-applications/${applicationId}/${action}`)
  return data
}

export const approveMaterialApplication = (applicationId: string) => postMaterialAction(applicationId, 'approve')
export const rejectMaterialApplication = (applicationId: string) => postMaterialAction(applicationId, 'reject')
export const dispatchMaterialApplication = (applicationId: string) => postMaterialAction(applicationId, 'dispatch')
export const receiveMaterialApplication = (applicationId: string) => postMaterialAction(applicationId, 'receive')
export const markMaterialShortage = (applicationId: string) => postMaterialAction(applicationId, 'shortage')

export const getProductionRecords = async (orderId: string): Promise<ProductionRecordsResponse> => {
  const { data } = await apiClient.get<ProductionRecordsResponse>(`/orders/${orderId}/production-records`, {
    headers: { 'X-Production-Management': 'true' },
  })
  return data
}

export const createProductionBatch = async (
  orderId: string,
  payload: ProductionBatchPayload,
): Promise<ProductionBatch> => {
  const { data } = await apiClient.post<ProductionBatch>(`/orders/${orderId}/production-records`, payload)
  return data
}

const postProductionAction = async (
  batchId: string,
  action: string,
  payload?: ProductionRecordPayload,
): Promise<ProductionBatch> => {
  const { data } = await apiClient.post<ProductionBatch>(`/production-records/${batchId}/${action}`, payload)
  return data
}

export const startProductionBatch = (batchId: string) => postProductionAction(batchId, 'start')
export const completeProductionBatch = (batchId: string) => postProductionAction(batchId, 'complete')
export const pauseProductionBatch = (batchId: string) => postProductionAction(batchId, 'pause')
export const resumeProductionBatch = (batchId: string) => postProductionAction(batchId, 'resume')
export const recordProductionBatch = (batchId: string, payload: ProductionRecordPayload) =>
  postProductionAction(batchId, 'record', payload)

export const getProductionExceptions = async (orderId: string): Promise<ProductionExceptionRecord[]> => {
  const { data } = await apiClient.get<ProductionExceptionRecord[]>(`/orders/${orderId}/production-exceptions`)
  return data
}

export const createProductionException = async (
  orderId: string,
  payload: ProductionExceptionPayload,
): Promise<ProductionExceptionRecord> => {
  const { data } = await apiClient.post<ProductionExceptionRecord>(`/orders/${orderId}/production-exceptions`, payload)
  return data
}

export const getReworkRecords = async (orderId: string): Promise<ReworkRecord[]> => {
  const { data } = await apiClient.get<ReworkRecord[]>(`/orders/${orderId}/rework-records`)
  return data
}

export const createReworkRecord = async (
  orderId: string,
  payload: ReworkPayload,
): Promise<ReworkRecord> => {
  const { data } = await apiClient.post<ReworkRecord>(`/orders/${orderId}/rework-records`, payload)
  return data
}

export const getInboundApplications = async (orderId: string): Promise<InboundApplicationsResponse> => {
  const { data } = await apiClient.get<InboundApplicationsResponse>(`/orders/${orderId}/inbound-applications`)
  return data
}

export const createInboundApplication = async (
  orderId: string,
  payload: InboundApplicationPayload,
): Promise<InboundApplication> => {
  const { data } = await apiClient.post<InboundApplication>(`/orders/${orderId}/inbound-applications`, payload)
  return data
}
