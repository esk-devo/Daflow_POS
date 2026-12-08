import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../../context/AuthContext'
import { hasPermission } from '../../../utils/permissions'
import { CashMovementModal } from './CashMovementModal'

export function ShiftBar() {
  const { t, i18n } = useTranslation()
  const { session, logout } = useAuth()
  const navigate = useNavigate()
  const [showCash, setShowCash] = useState(false)

  const shift = session?.activeShift
  if (!shift) return null

  const isAr = i18n.language === 'ar'
  const openedAt = new Date(shift.openedAt).toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })

  async function handleLogout() {
    // The shift stays open; the cashier returns to it on the next sign-in
    if (!window.confirm(t('logout.confirm'))) return
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <>
      <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-surface border-b border-line px-4 py-3">
        <div className="space-y-0.5">
          <div className="font-semibold text-ink">
            {isAr ? shift.register?.nameAr : shift.register?.name}
          </div>
          <div className="text-xs text-muted">
            <span dir="ltr" className="font-mono">{shift.shiftNumber}</span>
            {' · '}
            {t('shift.openedAt')} <bdi>{openedAt}</bdi>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate('/orders')}
            className="min-h-11 px-4 rounded-control border border-line text-ink-soft font-medium"
          >
            {t('orders.nav')}
          </button>
          <button
            type="button"
            onClick={() => navigate('/returns/new')}
            className="min-h-11 px-4 rounded-control border border-line text-ink-soft font-medium"
          >
            {t('returns.nav')}
          </button>
          <button
            type="button"
            onClick={() => navigate('/expenses')}
            className="min-h-11 px-4 rounded-control border border-line text-ink-soft font-medium"
          >
            {t('expenses.nav')}
          </button>
          <button
            type="button"
            onClick={() => navigate('/transfers')}
            className="min-h-11 px-4 rounded-control border border-line text-ink-soft font-medium"
          >
            {t('transfers.nav')}
          </button>
          <button
            type="button"
            onClick={() => navigate('/customers')}
            className="min-h-11 px-4 rounded-control border border-line text-ink-soft font-medium"
          >
            {t('customers.nav')}
          </button>
          {hasPermission(session, 'pos_reports:read') && (
            <button
              type="button"
              onClick={() => navigate('/reports')}
              className="min-h-11 px-4 rounded-control border border-line text-ink-soft font-medium"
            >
              {t('reports.nav')}
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="min-h-11 px-4 rounded-control border border-line text-ink-soft font-medium"
          >
            {t('profile.nav')}
          </button>
          <button
            type="button"
            onClick={() => setShowCash(true)}
            className="min-h-11 px-4 rounded-control bg-primary-soft text-primary-ink font-medium"
          >
            {t('cash.button')}
          </button>
          <button
            type="button"
            onClick={() => navigate('/shift/close')}
            className="min-h-11 px-4 rounded-control border border-line text-ink-soft font-medium"
          >
            {t('shift.end')}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-11 px-4 rounded-control text-coral-600 font-medium"
          >
            {t('logout.button')}
          </button>
        </div>
      </div>

      {showCash && (
        <CashMovementModal
          onClose={() => {
            setShowCash(false)
            // Back to the scan input of the sell screen
            document.getElementById('scanCode')?.focus()
          }}
        />
      )}
    </>
  )
}