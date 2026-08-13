import type {
  AfterSalesActivity,
  AfterSalesApprovePayload,
  AfterSalesCancelPayload,
  AfterSalesDetail,
  AfterSalesException,
  AfterSalesExceptionPayload,
  AfterSalesListResponse,
  AfterSalesProductionPayload,
  AfterSalesQueryParams,
  AfterSalesRejectPayload,
  AfterSalesReplenishmentRecord,
  AfterSalesShipment,
  AfterSalesShipmentPayload,
  AfterSalesSummary,
  CompleteAfterSalesPayload,
  CreateAfterSalesPayload,
  InspectionPayload,
  InventoryAvailability,
  ReplenishmentPayload,
  ReworkPayload,
  ReturnReceiptPayload,
  TechnicalReconfirmationPayload,
} from '../types/afterSales'
import { apiClient } from './client'

export const getAfterSalesSummary = async (): Promise<AfterSalesSummary> => {
  const { data } = await apiClient.get<AfterSalesSummary>('/after-sales/summary')
  return data
}

export const getAfterSales = async (params: AfterSalesQueryParams): Promise<AfterSalesListResponse> => {
  const { data } = await apiClient.get<AfterSalesListResponse>('/after-sales', { params })
  return data
}

export const getAfterSalesDetail = async (id: string): Promise<AfterSalesDetail> => {
  const { data } = await apiClient.get<AfterSalesDetail>(`/after-sales/${id}`)
  return data
}

export const createAfterSales = async (orderId: string, payload: CreateAfterSalesPayload): Promise<AfterSalesDetail> => {
  const { data } = await apiClient.post<AfterSalesDetail>(`/orders/${orderId}/after-sales`, payload)
  return data
}

export const approveAfterSales = async (id: string, payload: AfterSalesApprovePayload): Promise<AfterSalesDetail> => {
  const { data } = await apiClient.post<AfterSalesDetail>(`/after-sales/${id}/approve`, payload)
  return data
}

export const rejectAfterSales = async (id: string, payload: AfterSalesRejectPayload): Promise<AfterSalesDetail> => {
  const { data } = await apiClient.post<AfterSalesDetail>(`/after-sales/${id}/reject`, payload)
  return data
}

export const createReturnReceipt = async (id: string, payload: ReturnReceiptPayload): Promise<AfterSalesDetail> => {
  const { data } = await apiClient.post<AfterSalesDetail>(`/after-sales/${id}/return-receipts`, payload)
  return data
}

export const createInspection = async (id: string, payload: InspectionPayload): Promise<AfterSalesDetail> => {
  const { data } = await apiClient.post<AfterSalesDetail>(`/after-sales/${id}/inspections`, payload)
  return data
}

export const requestTechnicalReconfirmation = async (
  id: string,
  payload: TechnicalReconfirmationPayload,
): Promise<AfterSalesDetail> => {
  const { data } = await apiClient.post<AfterSalesDetail>(`/after-sales/${id}/technical-reconfirmation`, payload)
  return data
}

export const createAfterSalesRework = async (id: string, payload: ReworkPayload): Promise<AfterSalesDetail> => {
  const { data } = await apiClient.post<AfterSalesDetail>(`/after-sales/${id}/reworks`, payload)
  return data
}

export const createReplenishment = async (
  id: string,
  payload: ReplenishmentPayload,
): Promise<AfterSalesReplenishmentRecord> => {
  const { data } = await apiClient.post<AfterSalesReplenishmentRecord>(`/after-sales/${id}/replenishments`, payload)
  return data
}

export const getAfterSalesInventoryAvailability = async (id: string): Promise<InventoryAvailability> => {
  const { data } = await apiClient.get<InventoryAvailability>(`/after-sales/${id}/inventory-availability`)
  return data
}

export const createAfterSalesProductionTask = async (
  id: string,
  payload: AfterSalesProductionPayload,
): Promise<AfterSalesReplenishmentRecord> => {
  const { data } = await apiClient.post<AfterSalesReplenishmentRecord>(`/after-sales/${id}/production-tasks`, payload)
  return data
}

export const createAfterSalesShipment = async (
  id: string,
  payload: AfterSalesShipmentPayload,
): Promise<AfterSalesShipment> => {
  const { data } = await apiClient.post<AfterSalesShipment>(`/after-sales/${id}/shipments`, payload)
  return data
}

export const createAfterSalesException = async (
  id: string,
  payload: AfterSalesExceptionPayload,
): Promise<AfterSalesException> => {
  const { data } = await apiClient.post<AfterSalesException>(`/after-sales/${id}/exceptions`, payload)
  return data
}

export const completeAfterSales = async (
  id: string,
  payload: CompleteAfterSalesPayload,
): Promise<AfterSalesDetail> => {
  const { data } = await apiClient.post<AfterSalesDetail>(`/after-sales/${id}/complete`, payload)
  return data
}

export const cancelAfterSales = async (id: string, payload: AfterSalesCancelPayload): Promise<AfterSalesDetail> => {
  const { data } = await apiClient.post<AfterSalesDetail>(`/after-sales/${id}/cancel`, payload)
  return data
}

export const getAfterSalesActivities = async (id: string): Promise<AfterSalesActivity[]> => {
  const { data } = await apiClient.get<AfterSalesActivity[]>(`/after-sales/${id}/activities`)
  return data
}
