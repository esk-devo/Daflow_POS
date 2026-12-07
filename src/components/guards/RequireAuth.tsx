import { Navigate, Outlet } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../context/AuthContext'

export function RequireAuth() {
  const { status, retry } = useAuth()
  const { t } = useTranslation()

  if (status === 'loading') {
    return (
      <div className="min-h-screen grid place-items-center bg-canvas">
        <div className="size-8 rounded-full border-2 border-line-strong border-t-primary animate-spin" />
      </div>
    )
  }

  // The server did not answer: stay here, the saved cart is untouched
  if (status === 'unreachable') {
    return (
      <div className="min-h-screen grid place-items-center bg-canvas p-4">
        <div role="alert" className="w-full max-w-sm space-y-4 rounded-shell bg-surface p-6 text-center shadow-float">
          <h1 className="text-xl font-display font-bold text-ink">{t('server.unreachable')}</h1>
          <p className="text-sm text-muted">{t('server.unreachableHelp')}</p>
          <button
            type="button"
            onClick={retry}
            className="w-full min-h-12 rounded-control bg-primary text-on-primary font-medium"
          >
            {t('server.retry')}
          </button>
        </div>
      </div>
    )
  }

  if (status === 'signedOut') return <Navigate to="/login" replace />

  return <Outlet />
}