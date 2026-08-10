import type { LoginRequest, LoginResponse } from '../types/auth'
import { apiClient } from './client'

export const login = async (payload: LoginRequest): Promise<LoginResponse> => {
  const { data } = await apiClient.post<LoginResponse>('/auth/login', payload)
  return data
}
