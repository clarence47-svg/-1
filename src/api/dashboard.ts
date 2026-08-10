import type { DashboardResponse } from '../types/dashboard'
import { apiClient } from './client'

export const getDashboard = async (): Promise<DashboardResponse> => {
  const { data } = await apiClient.get<DashboardResponse>('/dashboard')
  return data
}
