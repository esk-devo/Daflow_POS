import axios, { type InternalAxiosRequestConfig } from 'axios'
import type { PosSession } from '../types'

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:5000'

let accessToken: string | null = null

export function setAccessToken(token: string | null) {
  accessToken = token
}

export const apiClient = axios.create({
  baseURL: `${API_BASE}/api/pos`,
  withCredentials: true,
})

apiClient.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

let refreshPromise: Promise<PosSession | null> | null = null

// Resolves null only when the server says the session is over (401/403).
// Rejects when the server can't be reached, so the saved cart is kept.
export function refreshSession(): Promise<PosSession | null> {
  if (!refreshPromise) {
    refreshPromise = apiClient
      .post('/auth/refresh', undefined, { timeout: 15_000 })
      .then((res) => {
        const session = res.data.data as PosSession
        setAccessToken(session.accessToken)
        return session
      })
      .catch((error) => {
        const status = (error as { response?: { status?: number } }).response?.status
        if (status !== 401 && status !== 403) throw error
        setAccessToken(null)
        return null
      })
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean
}

apiClient.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config as RetryableConfig | undefined
    const url = original?.url ?? ''
    const isAuthRoute =
      url.includes('/auth/login') || url.includes('/auth/refresh') || url.includes('/auth/logout')

    if (error.response?.status === 401 && original && !original._retry && !isAuthRoute) {
      original._retry = true
      // If the refresh can't reach the server, the original error is returned
      const session = await refreshSession().catch(() => null)
      if (session) {
        original.headers.Authorization = `Bearer ${session.accessToken}`
        return apiClient(original)
      }
    }
    return Promise.reject(error)
  }
)