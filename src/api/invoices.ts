import type {
  CreateInvoiceRecordPayload,
  InvoiceActivity,
  InvoiceDetail,
  InvoiceOrderQueryParams,
  InvoiceOrdersResponse,
  InvoiceRecord,
  InvoiceSummary,
  ReverseInvoicePayload,
  UpdateInvoiceDraftPayload,
  VoidInvoicePayload,
} from '../types/invoices'
import { apiClient } from './client'

export const getInvoiceSummary = async (): Promise<InvoiceSummary> => {
  const { data } = await apiClient.get<InvoiceSummary>('/invoices/summary')
  return data
}

export const getInvoiceOrders = async (
  params: InvoiceOrderQueryParams,
): Promise<InvoiceOrdersResponse> => {
  const { data } = await apiClient.get<InvoiceOrdersResponse>('/invoices/orders', { params })
  return data
}

export const getInvoiceDetail = async (orderId: string): Promise<InvoiceDetail> => {
  const { data } = await apiClient.get<InvoiceDetail>(`/orders/${orderId}/invoice`)
  return data
}

export const getInvoiceRecords = async (orderId: string): Promise<InvoiceRecord[]> => {
  const { data } = await apiClient.get<InvoiceRecord[]>(`/orders/${orderId}/invoice-records`)
  return data
}

export const createInvoiceRecord = async (
  orderId: string,
  payload: CreateInvoiceRecordPayload,
): Promise<InvoiceRecord> => {
  const { data } = await apiClient.post<InvoiceRecord>(`/orders/${orderId}/invoice-records`, payload)
  return data
}

export const updateInvoiceDraft = async (
  recordId: string,
  payload: UpdateInvoiceDraftPayload,
): Promise<InvoiceRecord> => {
  const { data } = await apiClient.patch<InvoiceRecord>(`/invoice-records/${recordId}`, payload)
  return data
}

export const deleteInvoiceDraft = async (recordId: string): Promise<void> => {
  await apiClient.delete(`/invoice-records/${recordId}`)
}

export const issueInvoiceRecord = async (recordId: string): Promise<InvoiceRecord> => {
  const { data } = await apiClient.post<InvoiceRecord>(`/invoice-records/${recordId}/issue`)
  return data
}

export const voidInvoiceRecord = async (
  recordId: string,
  payload: VoidInvoicePayload,
): Promise<InvoiceRecord> => {
  const { data } = await apiClient.post<InvoiceRecord>(`/invoice-records/${recordId}/void`, payload)
  return data
}

export const reverseInvoiceRecord = async (
  recordId: string,
  payload: ReverseInvoicePayload,
): Promise<InvoiceRecord> => {
  const { data } = await apiClient.post<InvoiceRecord>(`/invoice-records/${recordId}/reverse`, payload)
  return data
}

export const getInvoiceActivities = async (orderId: string): Promise<InvoiceActivity[]> => {
  const { data } = await apiClient.get<InvoiceActivity[]>(`/orders/${orderId}/invoice-activities`)
  return data
}
