import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../../context/AuthContext'
import { hasPermission } from '../../../utils/permissions'
import { CashMovementModal } from './CashMovementModal'
import { isCoarsePointer } from '../../../utils/pointer'
import { isDark, setDark, setLanguage } from '../../../utils/preferences'

// Line icons, 24px grid
const ICONS = {
  orders: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  returns: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  expenses: 'M3 7h18v12H3zM3 11h18M16 15h2',
  transfers: 'M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7',
  customers: 'M16 20v-1a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v1M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM20 20v-1a4 4 0 0 0-3-3.9M16 4.1a3.5 3.5 0 0 1 0 6.8',
  reports: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  cash: 'M12 3v18M16 7.5C16 6 14.2 5 12 5s-4 1-4 2.5S9.8 10 12 10s4 1 4 2.5S14.2 15 12 15s-4-1-4-2.5',
  end: 'M12 3v9M6.3 6.8a8 8 0 1 0 11.4 0',
  logout: 'M9 4H5v16h4M16 8l4 4-4 4M20 12H9',
} as const

interface NavItemProps {
  icon: keyof typeof ICONS
  label: string
  onClick: () => void
  active?: boolean
  tone?: 'default' | 'soft'
}

// One item of the bar: icon + label, at least 44px tall; the current section is marked
function NavItem({ icon, label, onClick, active = false, tone = 'default' }: NavItemProps) {
  const style = active
    ? 'border-primary bg-primary-soft text-primary-ink font-semibold'
    : tone === 'soft'
      ? 'btn-soft border-transparent'
      : 'border-line bg-surface text-ink hover:bg-surface-2'
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`btn shrink-0 gap-2 whitespace-nowrap border px-3 ${style}`}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-5 shrink-0">
        <path d={ICONS[icon]} />
      </svg>
      {label}
    </button>
  )
}

export function ShiftBar() {
  const { t, i18n } = useTranslation()
  const { session, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const at = (prefix: string) => pathname === prefix || pathname.startsWith(prefix + '/')
  const [showCash, setShowCash] = useState(false)
  const [dark, setDarkState] = useState(isDark)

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
      <header className="no-print shrink-0 border-b border-line bg-surface">
        <div className="flex items-center justify-between gap-3 px-3 pt-2 sm:px-4 sm:pt-3">
          <div className="min-w-0">
            <div className="truncate font-semibold text-ink">
              {isAr ? shift.register?.nameAr : shift.register?.name}
            </div>
            <div className="text-xs font-medium text-muted">
              <span dir="ltr" className="font-mono">{shift.shiftNumber}</span>
              {' · '}
              {t('shift.openedAt')} <bdi>{openedAt}</bdi>
            </div>
          </div>
          {/* Language and theme; both are full-height touch targets */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setLanguage(isAr ? 'en' : 'ar')}
              lang={isAr ? 'en' : 'ar'}
              className="btn btn-secondary px-3"
            >
              {isAr ? 'English' : 'العربية'}
            </button>
            <button
              type="button"
              onClick={() => {
                setDark(!dark)
                setDarkState(!dark)
              }}
              aria-pressed={dark}
              aria-label={dark ? t('sell.themeToLight') : t('sell.themeToDark')}
              title={dark ? t('sell.themeToLight') : t('sell.themeToDark')}
              className="btn-icon"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-5">
                {dark ? (
                  <path d="M12 3v2M12 19v2M5 12H3M21 12h-2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" />
                ) : (
                  <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />
                )}
              </svg>
            </button>
            {/* Sign out: apart from the sections, at the end of the bar. The label folds away on phones */}
            <button
              type="button"
              onClick={handleLogout}
              aria-label={t('logout.button')}
              title={t('logout.button')}
              className="btn btn-danger-ghost ms-1 gap-2 px-3 font-medium"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-5 shrink-0">
                <path d={ICONS.logout} />
              </svg>
              <span className="max-sm:sr-only">{t('logout.button')}</span>
            </button>
          </div>
        </div>

        {/* One row of icon + label items. It scrolls below lg, with a fade at both edges; wraps when there is room */}
        <nav
          aria-label={t('sell.navLabel')}
          className="flex gap-1.5 overflow-x-auto px-3 py-2 scrollbar-none [mask-image:linear-gradient(to_right,transparent,#000_12px,#000_calc(100%-12px),transparent)] sm:px-4 lg:flex-wrap lg:overflow-visible lg:[mask-image:none]"
        >
          <NavItem icon="orders" label={t('orders.nav')} active={at('/orders')} onClick={() => navigate('/orders')} />
          <NavItem icon="returns" label={t('returns.nav')} active={at('/returns')} onClick={() => navigate('/returns/new')} />
          <NavItem icon="expenses" label={t('expenses.nav')} active={at('/expenses')} onClick={() => navigate('/expenses')} />
          <NavItem icon="transfers" label={t('transfers.nav')} active={at('/transfers')} onClick={() => navigate('/transfers')} />
          <NavItem icon="customers" label={t('customers.nav')} active={at('/customers')} onClick={() => navigate('/customers')} />
          {hasPermission(session, 'pos_reports:read') && (
            <NavItem icon="reports" label={t('reports.nav')} active={at('/reports')} onClick={() => navigate('/reports')} />
          )}
          <NavItem icon="profile" label={t('profile.nav')} active={at('/profile')} onClick={() => navigate('/profile')} />
          <NavItem icon="cash" label={t('cash.button')} tone="soft" onClick={() => setShowCash(true)} />
          <NavItem icon="end" label={t('shift.end')} active={at('/shift')} onClick={() => navigate('/shift/close')} />
        </nav>
      </header>

      {showCash && (
        <CashMovementModal
          onClose={() => {
            setShowCash(false)
            // Back to the scan input of the sell screen
            if (!isCoarsePointer()) document.getElementById('scanCode')?.focus()
          }}
        />
      )}
    </>
  )
}