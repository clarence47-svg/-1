export interface LoginRequest {
  username: string
  password: string
}

export interface AuthUser {
  id: string
  name: string
  role: 'admin'
}

export interface LoginResponse {
  token: string
  user: AuthUser
}
