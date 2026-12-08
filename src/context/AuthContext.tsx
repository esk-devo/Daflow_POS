import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { apiClient, refreshSession, setAccessToken } from '../utils/apiClient'
import { loadCart, removeStoredCart } from '../utils/cartStorage'
import { loadPendingExpense, removePendingExpense } from '../utils/expenseStorage'
import { loadReturnDraft, removeReturnDraft } from '../utils/returnStorage'
import { loadTransferDraft, removeTransferDraft } from '../utils/transferStorage'
import type { PosSession } from '../types'

type AuthStatus = 'loading' | 'signedOut' | 'signedIn' | 'unreachable'

interface AuthContextValue {
  status: AuthStatus
  session: PosSession | null
  login: (email: string, password: string) => Promise<PosSession>
  logout: () => Promise<void>
  setActiveShift: (shift: PosSession['activeShift']) => void
  setUserNames: (names: Pick<PosSession['user'], 'name' | 'nameAr'>) => void
  retry: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [session, setSession] = useState<PosSession | null>(null)

  const restore = useCallback(() => {
    refreshSession().then(
      (s) => {
        setSession(s)
        setStatus(s ? 'signedIn' : 'signedOut')
      },
      () => setStatus('unreachable'),
    )
  }, [])

  useEffect(() => {
    restore()
  }, [restore])

  function retry() {
    setStatus('loading')
    restore()
  }

  async function login(email: string, password: string) {
    const res = await apiClient.post('/auth/login', { email, password })
    const data: PosSession = res.data.data
    setAccessToken(data.accessToken)
    // Never inherit another cashier's cart; the same cashier keeps cart and key
    if (loadCart()?.userId !== data.user._id) removeStoredCart()
    // Same rule for an unfinished return
    if (loadReturnDraft()?.userId !== data.user._id) removeReturnDraft()
    if (loadPendingExpense()?.userId !== data.user._id) removePendingExpense()
    if (loadTransferDraft()?.userId !== data.user._id) removeTransferDraft()
    setSession(data)
    setStatus('signedIn')
    return data
  }

  async function logout() {
    await apiClient.post('/auth/logout').catch(() => {})
    setAccessToken(null)
    setSession(null)
    setStatus('signedOut')
  }

  function setActiveShift(shift: PosSession['activeShift']) {
    setSession((prev) => (prev ? { ...prev, activeShift: shift } : prev))
  }

  // After the profile is edited
  function setUserNames(names: Pick<PosSession['user'], 'name' | 'nameAr'>) {
    setSession((prev) => (prev ? { ...prev, user: { ...prev.user, ...names } } : prev))
  }

  return (
    <AuthContext.Provider value={{ status, session, login, logout, setActiveShift, setUserNames, retry }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}