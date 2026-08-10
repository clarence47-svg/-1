import type {
  InboundConfirmPayload,
  InventoryAdjustmentPayload,
  MaterialApplicationActionPayload,
  MaterialInboundPayload,
  MaterialShortage,
  MaterialShortagePayload,
  WarehouseInboundApplication,
  WarehouseListResponse,
  WarehouseMaterial,
  WarehouseMaterialApplication,
  WarehouseMaterialDetail,
  WarehouseMaterialQueryParams,
  WarehouseProduct,
  WarehouseProductDetail,
  WarehouseProductQueryParams,
  WarehouseSummary,
  WarehouseTask,
  WarehouseTaskQueryParams,
  WarehouseTaskRejectPayload,
  WarehouseTransaction,
  WarehouseTransactionQueryParams,
} from '../types/warehouse'
import { apiClient } from './client'

export const getWarehouseSummary = async (): Promise<WarehouseSummary> => {
  const { data } = await apiClient.get<WarehouseSummary>('/warehouse/summary')
  return data
}

export const getWarehouseTasks = async (
  params: WarehouseTaskQueryParams,
): Promise<WarehouseListResponse<WarehouseTask>> => {
  const { data } = await apiClient.get<WarehouseListResponse<WarehouseTask>>('/warehouse/tasks', { params })
  return data
}

export const approveWarehouseTask = async (taskId: string): Promise<WarehouseTask> => {
  const { data } = await apiClient.post<WarehouseTask>(`/warehouse/tasks/${taskId}/approve`)
  return data
}

export const rejectWarehouseTask = async (
  taskId: string,
  payload: WarehouseTaskRejectPayload,
): Promise<WarehouseTask> => {
  const { data } = await apiClient.post<WarehouseTask>(`/warehouse/tasks/${taskId}/reject`, payload)
  return data
}

export const getWarehouseMaterials = async (
  params: WarehouseMaterialQueryParams,
): Promise<WarehouseListResponse<WarehouseMaterial>> => {
  const { data } = await apiClient.get<WarehouseListResponse<WarehouseMaterial>>('/warehouse/materials', { params })
  return data
}

export const getWarehouseMaterialDetail = async (materialId: string): Promise<WarehouseMaterialDetail> => {
  const { data } = await apiClient.get<WarehouseMaterialDetail>(`/warehouse/materials/${materialId}`)
  return data
}

export const createMaterialInbound = async (
  materialId: string,
  payload: MaterialInboundPayload,
): Promise<WarehouseMaterialDetail> => {
  const { data } = await apiClient.post<WarehouseMaterialDetail>(`/warehouse/materials/${materialId}/inbounds`, payload)
  return data
}

export const getWarehouseMaterialApplications = async (): Promise<WarehouseMaterialApplication[]> => {
  const { data } = await apiClient.get<WarehouseMaterialApplication[]>('/material-applications')
  return data
}

const postMaterialApplicationAction = async (
  applicationId: string,
  action: 'approve' | 'reject' | 'dispatch',
  payload?: MaterialApplicationActionPayload,
): Promise<WarehouseMaterialApplication> => {
  const { data } = await apiClient.post<WarehouseMaterialApplication>(
    `/material-applications/${applicationId}/${action}`,
    payload,
  )
  return data
}

export const approveWarehouseMaterialApplication = (
  applicationId: string,
  payload?: MaterialApplicationActionPayload,
) => postMaterialApplicationAction(applicationId, 'approve', payload)

export const rejectWarehouseMaterialApplication = (applicationId: string) =>
  postMaterialApplicationAction(applicationId, 'reject')

export const dispatchWarehouseMaterialApplication = (
  applicationId: string,
  payload: MaterialApplicationActionPayload,
) => postMaterialApplicationAction(applicationId, 'dispatch', payload)

export const createMaterialShortage = async (payload: MaterialShortagePayload): Promise<MaterialShortage> => {
  const { data } = await apiClient.post<MaterialShortage>('/material-shortages', payload)
  return data
}

export const getWarehouseProducts = async (
  params: WarehouseProductQueryParams,
): Promise<WarehouseListResponse<WarehouseProduct>> => {
  const { data } = await apiClient.get<WarehouseListResponse<WarehouseProduct>>('/warehouse/products', { params })
  return data
}

export const getWarehouseProductDetail = async (productId: string): Promise<WarehouseProductDetail> => {
  const { data } = await apiClient.get<WarehouseProductDetail>(`/warehouse/products/${productId}`)
  return data
}

export const getWarehouseInboundApplications = async (): Promise<WarehouseInboundApplication[]> => {
  const { data } = await apiClient.get<WarehouseInboundApplication[]>('/inbound-applications')
  return data
}

const postInboundApplicationAction = async (
  applicationId: string,
  action: 'approve' | 'reject' | 'confirm',
  payload?: InboundConfirmPayload,
): Promise<WarehouseInboundApplication> => {
  const { data } = await apiClient.post<WarehouseInboundApplication>(
    `/inbound-applications/${applicationId}/${action}`,
    payload,
  )
  return data
}

export const approveWarehouseInboundApplication = (applicationId: string) =>
  postInboundApplicationAction(applicationId, 'approve')

export const rejectWarehouseInboundApplication = (applicationId: string) =>
  postInboundApplicationAction(applicationId, 'reject')

export const confirmWarehouseInboundApplication = (
  applicationId: string,
  payload: InboundConfirmPayload,
) => postInboundApplicationAction(applicationId, 'confirm', payload)

export const createInventoryAdjustment = async (
  payload: InventoryAdjustmentPayload,
): Promise<WarehouseTransaction> => {
  const { data } = await apiClient.post<WarehouseTransaction>('/warehouse/inventory-adjustments', payload)
  return data
}

export const getWarehouseTransactions = async (
  params: WarehouseTransactionQueryParams,
): Promise<WarehouseListResponse<WarehouseTransaction>> => {
  const { data } = await apiClient.get<WarehouseListResponse<WarehouseTransaction>>('/warehouse/transactions', { params })
  return data
}
