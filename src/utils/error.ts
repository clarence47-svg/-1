import axios from 'axios'

interface ApiErrorPayload {
  message?: string
}

export const getErrorMessage = (
  error: unknown,
  fallback = '请求失败，请稍后重试',
): string => {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    return error.response?.data?.message ?? fallback
  }

  if (error instanceof Error) {
    return error.message
  }

  return fallback
}
