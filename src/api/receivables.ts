import type {
  CollectionReminder,
  CreateCollectionReminderPayload,
  CreatePaymentRecordPayload,
  PaymentActivity,
  PaymentRecord,
  ReceivableDetail,
  ReceivableOrderQueryParams,
  ReceivableOrdersResponse,
  ReceivableSummary,
  UpdatePaymentRecordPayload,
} from '../types/receivables'
import { apiClient } from './client'

export const getReceivableSummary = async (): Promise<ReceivableSummary> => {
  const { data } = await apiClient.get<ReceivableSummary>('/receivables/summary')
  return data
}

export const getReceivableOrders = async (
  params: ReceivableOrderQueryParams,
): Promise<ReceivableOrdersResponse> => {
  const { data } = await apiClient.get<ReceivableOrdersResponse>('/receivables/orders', { params })
  return data
}

export const getReceivableDetail = async (orderId: string): Promise<ReceivableDetail> => {
  const { data } = await apiClient.get<ReceivableDetail>(`/orders/${orderId}/receivable`)
  return data
}

export const getPaymentRecords = async (orderId: string): Promise<PaymentRecord[]> => {
  const { data } = await apiClient.get<PaymentRecord[]>(`/orders/${orderId}/payment-records`)
  return data
}

export const createPaymentRecord = async (
  orderId: string,
  payload: CreatePaymentRecordPayload,
): Promise<PaymentRecord> => {
  const { data } = await apiClient.post<PaymentRecord>(`/orders/${orderId}/payment-records`, payload)
  return data
}

export const updatePaymentRecord = async (
  paymentRecordId: string,
  payload: UpdatePaymentRecordPayload,
): Promise<PaymentRecord> => {
  const { data } = await apiClient.patch<PaymentRecord>(
    `/payment-records/${paymentRecordId}`,
    payload,
  )
  return data
}

export const confirmPaymentRecord = async (paymentRecordId: string): Promise<PaymentRecord> => {
  const { data } = await apiClient.post<PaymentRecord>(
    `/payment-records/${paymentRecordId}/confirm`,
  )
  return data
}

export const cancelPaymentRecord = async (paymentRecordId: string): Promise<PaymentRecord> => {
  const { data } = await apiClient.post<PaymentRecord>(
    `/payment-records/${paymentRecordId}/cancel`,
  )
  return data
}

export const getCollectionReminders = async (orderId: string): Promise<CollectionReminder[]> => {
  const { data } = await apiClient.get<CollectionReminder[]>(
    `/orders/${orderId}/collection-reminders`,
  )
  return data
}

export const createCollectionReminder = async (
  orderId: string,
  payload: CreateCollectionReminderPayload,
): Promise<CollectionReminder> => {
  const { data } = await apiClient.post<CollectionReminder>(
    `/orders/${orderId}/collection-reminders`,
    payload,
  )
  return data
}

export const getPaymentActivities = async (orderId: string): Promise<PaymentActivity[]> => {
  const { data } = await apiClient.get<PaymentActivity[]>(
    `/orders/${orderId}/payment-activities`,
  )
  return data
}
