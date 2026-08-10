import type {
  ApproveShippingApplicationPayload,
  CancelShippingApplicationPayload,
  ConfirmShipmentPayload,
  CreateShippingApplicationPayload,
  CreateShippingExceptionPayload,
  RejectShippingApplicationPayload,
  ShipmentRecord,
  ShippingActivity,
  ShippingApplication,
  ShippingException,
  ShippingOrderDetail,
  ShippingOrdersQueryParams,
  ShippingOrdersResponse,
} from '../types/shipping'
import { apiClient } from './client'

export const getShippingOrders = async (params: ShippingOrdersQueryParams): Promise<ShippingOrdersResponse> => {
  const { data } = await apiClient.get<ShippingOrdersResponse>('/shipping/orders', { params })
  return data
}

export const getShippingOrderDetail = async (orderId: string): Promise<ShippingOrderDetail> => {
  const { data } = await apiClient.get<ShippingOrderDetail>(`/orders/${orderId}/shipping`)
  return data
}

export const getShippingApplications = async (orderId: string): Promise<ShippingApplication[]> => {
  const { data } = await apiClient.get<ShippingApplication[]>(`/orders/${orderId}/shipping-applications`)
  return data
}

export const createShippingApplication = async (
  orderId: string,
  payload: CreateShippingApplicationPayload,
): Promise<ShippingApplication> => {
  const { data } = await apiClient.post<ShippingApplication>(`/orders/${orderId}/shipping-applications`, payload)
  return data
}

export const approveShippingApplication = async (
  applicationId: string,
  payload: ApproveShippingApplicationPayload,
): Promise<ShippingApplication> => {
  const { data } = await apiClient.post<ShippingApplication>(`/shipping-applications/${applicationId}/approve`, payload)
  return data
}

export const rejectShippingApplication = async (
  applicationId: string,
  payload: RejectShippingApplicationPayload,
): Promise<ShippingApplication> => {
  const { data } = await apiClient.post<ShippingApplication>(`/shipping-applications/${applicationId}/reject`, payload)
  return data
}

export const cancelShippingApplication = async (
  applicationId: string,
  payload: CancelShippingApplicationPayload,
): Promise<ShippingApplication> => {
  const { data } = await apiClient.post<ShippingApplication>(`/shipping-applications/${applicationId}/cancel`, payload)
  return data
}

export const confirmShipment = async (
  applicationId: string,
  payload: ConfirmShipmentPayload,
): Promise<ShipmentRecord> => {
  const { data } = await apiClient.post<ShipmentRecord>(`/shipping-applications/${applicationId}/ship`, payload)
  return data
}

export const getShipmentRecords = async (orderId: string): Promise<ShipmentRecord[]> => {
  const { data } = await apiClient.get<ShipmentRecord[]>(`/orders/${orderId}/shipment-records`)
  return data
}

export const getShippingExceptions = async (orderId: string): Promise<ShippingException[]> => {
  const { data } = await apiClient.get<ShippingException[]>(`/orders/${orderId}/shipping-exceptions`)
  return data
}

export const createShippingException = async (
  orderId: string,
  payload: CreateShippingExceptionPayload,
): Promise<ShippingException> => {
  const { data } = await apiClient.post<ShippingException>(`/orders/${orderId}/shipping-exceptions`, payload)
  return data
}

export const getShippingActivities = async (orderId: string): Promise<ShippingActivity[]> => {
  const { data } = await apiClient.get<ShippingActivity[]>(`/orders/${orderId}/shipping-activities`)
  return data
}
