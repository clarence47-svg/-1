import type {
  DrawingPayload,
  MaterialPayload,
  SupplementRequestPayload,
  TechnicalConfirmResponse,
  TechnicalDrawing,
  TechnicalMaterial,
  TechnicalPreparationDetail,
  TechnicalPreparationListResponse,
  TechnicalPreparationQueryParams,
  TechnicalVersion,
} from '../types/technicalPreparation'
import { apiClient } from './client'

export const getTechnicalPreparations = async (
  params: TechnicalPreparationQueryParams,
): Promise<TechnicalPreparationListResponse> => {
  const { data } = await apiClient.get<TechnicalPreparationListResponse>(
    '/technical-preparations',
    { params },
  )
  return data
}

export const getTechnicalPreparationDetail = async (
  orderId: string,
): Promise<TechnicalPreparationDetail> => {
  const { data } = await apiClient.get<TechnicalPreparationDetail>(
    `/orders/${orderId}/technical-preparation`,
  )
  return data
}

export const getTechnicalMaterials = async (orderId: string): Promise<TechnicalMaterial[]> => {
  const { data } = await apiClient.get<TechnicalMaterial[]>(`/orders/${orderId}/materials`)
  return data
}

export const createTechnicalMaterial = async (
  orderId: string,
  payload: MaterialPayload,
): Promise<TechnicalMaterial> => {
  const { data } = await apiClient.post<TechnicalMaterial>(
    `/orders/${orderId}/materials`,
    payload,
  )
  return data
}

export const updateTechnicalMaterial = async (
  materialId: string,
  payload: Partial<MaterialPayload>,
): Promise<TechnicalMaterial> => {
  const { data } = await apiClient.patch<TechnicalMaterial>(
    `/materials/${materialId}`,
    payload,
  )
  return data
}

export const deleteTechnicalMaterial = async (materialId: string): Promise<void> => {
  await apiClient.delete(`/materials/${materialId}`)
}

export const getTechnicalDrawings = async (orderId: string): Promise<TechnicalDrawing[]> => {
  const { data } = await apiClient.get<TechnicalDrawing[]>(`/orders/${orderId}/drawings`)
  return data
}

export const submitTechnicalDrawing = async (
  orderId: string,
  payload: DrawingPayload,
): Promise<TechnicalDrawing> => {
  const { data } = await apiClient.post<TechnicalDrawing>(
    `/orders/${orderId}/drawings`,
    payload,
  )
  return data
}

export const requestTechnicalSupplement = async (
  orderId: string,
  payload: SupplementRequestPayload,
): Promise<TechnicalPreparationDetail> => {
  const { data } = await apiClient.post<TechnicalPreparationDetail>(
    `/orders/${orderId}/technical-supplement-request`,
    payload,
  )
  return data
}

export const confirmTechnicalPreparation = async (
  orderId: string,
): Promise<TechnicalConfirmResponse> => {
  const { data } = await apiClient.post<TechnicalConfirmResponse>(
    `/orders/${orderId}/technical-confirm`,
  )
  return data
}

export const getTechnicalVersions = async (orderId: string): Promise<TechnicalVersion[]> => {
  const { data } = await apiClient.get<TechnicalVersion[]>(
    `/orders/${orderId}/technical-versions`,
  )
  return data
}
