import type { AuthUser, LoginResponse } from '../types/auth'

const TOKEN_KEY = 'opm_token'
const USER_KEY = 'opm_user'

const parseUser = (value: string | null): AuthUser | null => {
  if (!value) {
    return null
  }

  try {
    return JSON.parse(value) as AuthUser
  } catch {
    return null
  }
}

export const getAuthToken = (): string | null =>
  localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY)

export const getAuthUser = (): AuthUser | null =>
  parseUser(localStorage.getItem(USER_KEY) ?? sessionStorage.getItem(USER_KEY))

export const saveAuth = (data: LoginResponse, remember: boolean): void => {
  clearAuth()
  const storage = remember ? localStorage : sessionStorage
  storage.setItem(TOKEN_KEY, data.token)
  storage.setItem(USER_KEY, JSON.stringify(data.user))
}

export const clearAuth = (): void => {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
  sessionStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(USER_KEY)
}

export const isAuthenticated = (): boolean => Boolean(getAuthToken())
