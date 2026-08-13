import { apiClient } from './client'
import type {
  SalaryActionInput,
  SalaryAdjustment,
  SalaryAdjustmentInput,
  SalaryConfirmationInput,
  SalaryEditableFields,
  SalaryMeta,
  SalaryPaymentInput,
  SalaryQueryParams,
  SalaryRecordDetail,
  SalaryRejectInput,
  SalaryReviewInput,
  SalaryRecordListResponse,
  SalarySummary,
} from '../types/salary'

export const getSalarySummary = async (salaryMonth: string): Promise<SalarySummary> => {
  const { data } = await apiClient.get<SalarySummary>('/salaries/summary', {
    params: { salaryMonth },
  })
  return data
}

export const getSalaryMeta = async (): Promise<SalaryMeta> => {
  const { data } = await apiClient.get<SalaryMeta>('/salaries/meta')
  return data
}

export const getSalaryRecords = async (
  params: SalaryQueryParams,
): Promise<SalaryRecordListResponse> => {
  const { data } = await apiClient.get<SalaryRecordListResponse>('/salaries', { params })
  return data
}

export const getSalaryRecord = async (id: string): Promise<SalaryRecordDetail> => {
  const { data } = await apiClient.get<SalaryRecordDetail>(`/salaries/${id}`)
  return data
}

export const updateSalaryRecord = async (
  id: string,
  payload: SalaryEditableFields,
): Promise<SalaryRecordDetail> => {
  const { data } = await apiClient.patch<SalaryRecordDetail>(`/salaries/${id}`, payload)
  return data
}

export const createSalaryAdjustment = async (
  id: string,
  payload: SalaryAdjustmentInput,
): Promise<SalaryAdjustment> => {
  const { data } = await apiClient.post<SalaryAdjustment>(`/salaries/${id}/adjustments`, payload)
  return data
}

export const recalculateSalaryRecord = async (
  id: string,
  payload: SalaryActionInput,
): Promise<SalaryRecordDetail> => {
  const { data } = await apiClient.post<SalaryRecordDetail>(`/salaries/${id}/recalculate`, payload)
  return data
}

export const reviewSalaryRecord = async (
  id: string,
  payload: SalaryReviewInput,
): Promise<SalaryRecordDetail> => {
  const { data } = await apiClient.post<SalaryRecordDetail>(`/salaries/${id}/review`, payload)
  return data
}

export const confirmSalaryRecord = async (
  id: string,
  payload: SalaryConfirmationInput,
): Promise<SalaryRecordDetail> => {
  const { data } = await apiClient.post<SalaryRecordDetail>(`/salaries/${id}/confirm`, payload)
  return data
}

export const rejectSalaryRecord = async (
  id: string,
  payload: SalaryRejectInput,
): Promise<SalaryRecordDetail> => {
  const { data } = await apiClient.post<SalaryRecordDetail>(`/salaries/${id}/reject`, payload)
  return data
}

export const paySalaryRecord = async (
  id: string,
  payload: SalaryPaymentInput,
): Promise<SalaryRecordDetail> => {
  const { data } = await apiClient.post<SalaryRecordDetail>(`/salaries/${id}/pay`, payload)
  return data
}
