import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../context/AuthContext'
import { apiClient } from '../../utils/apiClient'
import { hasPermission } from '../../utils/permissions'
import type { PosRegister, PosShift } from '../../types'

interface ApiErrorShape {
  response?: { status?: number; data?: { message?: string; messageAr?: string } }
}

// Picks the backend message in the current language, with a generic fallback
function errorText(err: unknown, isAr: boolean): string {
  const data = (err as ApiErrorShape).response?.data
  return (isAr ? data?.messageAr : data?.message) ?? (isAr ? 'حدث خطأ غير متوقع' : 'Unexpected error')
}

export function OpenShiftPage() {
  const { t, i18n } = useTranslation()
  const { session, setActiveShift } = useAuth()
  const navigate = useNavigate()
  const isAr = i18n.language === 'ar'

  const [registers, setRegisters] = useState<PosRegister[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<string | null>(null)
  const [openingCash, setOpeningCash] = useState('0')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Fetches the free registers of the user's branch (GET /registers)
  const loadRegisters = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiClient.get('/registers')
      setRegisters(res.data.data.registers as PosRegister[])
    } catch (err) {
      setError(errorText(err, isAr))
    } finally {
      setLoading(false)
    }
  }, [isAr])

  useEffect(() => {
    loadRegisters()
  }, [loadRegisters])

  // If the user already has an open shift, skip this page and go straight to selling
  if (session?.activeShift) return <Navigate to="/sell" replace />

  // Opens the shift on the selected register (POST /shift/open)
  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!selected) return

    const cash = Number(openingCash)
    if (!Number.isFinite(cash) || cash < 0) {
      setError(t('shift.invalidCash'))
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      const res = await apiClient.post('/shift/open', {
        registerId: selected,
        openingBalance: cash,
        notes: notes.trim() || undefined,
      })
      const shift = res.data.data.shift as PosShift
      setActiveShift(shift)
      navigate('/sell', { replace: true })
    } catch (err) {
      const status = (err as ApiErrorShape).response?.status
      setError(errorText(err, isAr))
      setSelected(null)
      // 409: the register was just taken by someone else, or the user already has an open shift.
      // Reload the list so the taken register disappears.
      if (status === 409) loadRegisters()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-canvas px-4 py-8">
      <form onSubmit={handleSubmit} className="mx-auto w-full max-w-2xl space-y-6">
        {/* Header: cashier name and branch */}
        <header className="space-y-1">
          <h1 className="text-2xl font-display font-bold text-ink">{t('shift.title')}</h1>
          <p className="text-sm text-muted">
            {(isAr && session?.user.nameAr) || session?.user.name}
            {' · '}
            {(isAr ? session?.branch?.nameAr : session?.branch?.name) ?? ''}
          </p>
          <button
            type="button"
            onClick={() => navigate('/orders')}
            className="min-h-11 px-4 rounded-control border border-line text-ink-soft font-medium"
          >
            {t('orders.nav')}
          </button>
          <button
            type="button"
            onClick={() => navigate('/returns')}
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
        </header>

        {/* Error message from the backend or the form validation */}
        {error && (
          <div role="alert" className="rounded-control bg-coral-50 text-coral-600 text-sm px-4 py-3">
            {error}
          </div>
        )}

        {/* Register picker */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-medium text-ink-soft">{t('shift.chooseRegister')}</h2>
            <button
              type="button"
              onClick={loadRegisters}
              disabled={loading}
              className="min-h-11 px-4 rounded-control text-primary-ink font-medium disabled:opacity-60"
            >
              {t('shift.refresh')}
            </button>
          </div>

          {loading ? (
            <div className="h-24 rounded-card skeleton" />
          ) : registers.length === 0 ? (
            <div className="rounded-card bg-surface border border-line p-6 text-center text-muted">
              {t('shift.noRegisters')}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {registers.map((reg) => {
                const active = selected === reg._id
                return (
                  <button
                    key={reg._id}
                    type="button"
                    onClick={() => setSelected(reg._id)}
                    aria-pressed={active}
                    className={`min-h-20 text-start rounded-card border-2 p-4 bg-surface transition-colors ${
                      active ? 'border-primary bg-primary-soft' : 'border-line hover:border-line-strong'
                    }`}
                  >
                    <div className="font-semibold text-ink">{isAr ? reg.nameAr : reg.name}</div>
                    <div dir="ltr" className="text-xs text-muted font-mono">{reg.code}</div>
                  </button>
                )
              })}
            </div>
          )}
        </section>

        {/* Opening cash and optional notes */}
        <section className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="openingCash" className="text-sm font-medium text-ink-soft">
              {t('shift.openingCash')}
            </label>
            <input
              id="openingCash"
              type="number"
              min={0}
              step="0.01"
              dir="ltr"
              inputMode="decimal"
              value={openingCash}
              onChange={(e) => setOpeningCash(e.target.value)}
              className="w-full h-12 px-4 rounded-control border border-line bg-surface text-ink focus-visible:border-primary"
            />
            <p className="text-xs text-muted">{t('shift.openingCashHelp')}</p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="shiftNotes" className="text-sm font-medium text-ink-soft">
              {t('shift.notes')}
            </label>
            <input
              id="shiftNotes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full h-12 px-4 rounded-control border border-line bg-surface text-ink focus-visible:border-primary"
            />
          </div>
        </section>

        {/* Submit: disabled until a register is picked, and while the request is running */}
        <button
          type="submit"
          disabled={!selected || submitting}
          className="w-full min-h-12 rounded-control bg-primary text-on-primary font-medium disabled:opacity-50"
        >
          {submitting ? t('shift.opening') : t('shift.open')}
        </button>
      </form>
    </div>
  )
}