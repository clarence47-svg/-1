import type {
  OrderStageKey,
  OrdersQueryParams,
  OrdersResponse,
  QuantityChangesResponse,
  StageRecordsResponse,
} from '../types/orders'
import { apiClient } from './client'

const stageResourceMap: Record<OrderStageKey, string> = {
  order: 'order-records',
  technical: 'technical-records',
  material: 'material-records',
  production: 'production-records',
  inbound: 'inbound-records',
  outbound: 'outbound-records',
  payment: 'payment-records',
  invoice: 'invoice-records',
  afterSales: 'after-sales',
}

export const getOrders = async (params: OrdersQueryParams): Promise<OrdersResponse> => {
  const { data } = await apiClient.get<OrdersResponse>('/orders', { params })
  return data
}

export const getOrderStageRecords = async (
  orderId: string,
  stage: OrderStageKey,
): Promise<StageRecordsResponse> => {
  const { data } = await apiClient.get<StageRecordsResponse>(
    `/orders/${orderId}/${stageResourceMap[stage]}`,
  )
  return data
}

export const getQuantityChanges = async (
  orderId: string,
): Promise<QuantityChangesResponse> => {
  const { data } = await apiClient.get<QuantityChangesResponse>(
    `/orders/${orderId}/quantity-changes`,
  )
  return data
}
