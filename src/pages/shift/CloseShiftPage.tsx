import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../context/AuthContext'
import { apiClient } from '../../utils/apiClient'

interface ApiErrorShape {
  response?: { data?: { message?: string; messageAr?: string } }
}

export function CloseShiftPage() {
  const { t, i18n } = useTranslation()
  const { session } = useAuth()
  const navigate = useNavigate()
  const isAr = i18n.language === 'ar'

  const [actualCash, setActualCash] = useState('')
  const [notes, setNotes] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // No open shift: nothing to close
  const shift = session?.activeShift
  if (!shift) return <Navigate to="/shift/open" replace />

  // Step 1: check the typed amount, then ask for confirmation
  function handleReview(e: FormEvent) {
    e.preventDefault()
    const value = Number(actualCash)
    if (actualCash === '' || !Number.isFinite(value) || value < 0) {
      setError(t('close.invalidCash'))
      return
    }
    setError(null)
    setConfirming(true)
  }

  // Step 2: close the shift (POST /shift/close), then open the Z-report
  async function handleConfirm() {
    setSubmitting(true)
    setError(null)
    try {
      const res = await apiClient.post('/shift/close', {
        actualCash: Number(actualCash),
        closingNotes: notes.trim() || undefined,
      })
      const closedId = res.data.data.shift._id as string
      // Clear shift in ZReportPage when user presses Done
      navigate(`/shift/report/${closedId}`, { replace: true })
    } catch (err) {
      const data = (err as ApiErrorShape).response?.data
      setError((isAr ? data?.messageAr : data?.message) ?? t('close.fallbackError'))
      setConfirming(false)
    } finally {
      setSubmitting(false)
    }
  }

  if (confirming) {
    return (
      <div className="min-h-screen grid place-items-center bg-canvas p-4">
        <div className="w-full max-w-md bg-surface rounded-shell shadow-pop p-6 space-y-5">
          <h1 className="text-xl font-display font-bold text-ink">{t('close.confirmTitle')}</h1>
          <p className="text-sm text-muted">{t('close.confirmText')}</p>

          {error && (
            <div role="alert" className="rounded-control bg-coral-50 text-coral-600 text-sm px-4 py-3">
              {error}
            </div>
          )}

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={submitting}
              className="flex-1 min-h-12 rounded-control border border-line text-ink-soft font-medium"
            >
              {t('close.back')}
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={submitting}
              className="flex-1 min-h-12 rounded-control bg-primary text-on-primary font-medium disabled:opacity-50"
            >
              {submitting ? t('close.closing') : t('close.confirm')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-canvas px-4 py-8">
      <form onSubmit={handleReview} className="mx-auto w-full max-w-md bg-surface rounded-shell shadow-float p-6 space-y-5">
        <header className="space-y-1">
          <h1 className="text-xl font-display font-bold text-ink">{t('close.title')}</h1>
          <p className="text-sm text-muted">{t('close.help')}</p>
          <div dir="ltr" className="font-mono text-xs text-muted">{shift.shiftNumber}</div>
        </header>

        {error && (
          <div role="alert" className="rounded-control bg-coral-50 text-coral-600 text-sm px-4 py-3">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="actualCash" className="text-sm font-medium text-ink-soft">
            {t('close.cash')}
          </label>
          <input
            id="actualCash"
            type="number"
            min={0}
            step="0.01"
            dir="ltr"
            inputMode="decimal"
            value={actualCash}
            onChange={(e) => setActualCash(e.target.value)}
            className="w-full h-14 px-4 text-xl rounded-control border border-line bg-surface text-ink focus-visible:border-primary"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="closeNotes" className="text-sm font-medium text-ink-soft">
            {t('close.notes')}
          </label>
          <input
            id="closeNotes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full h-12 px-4 rounded-control border border-line bg-surface text-ink focus-visible:border-primary"
          />
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => navigate('/sell')}
            className="flex-1 min-h-12 rounded-control border border-line text-ink-soft font-medium"
          >
            {t('close.cancel')}
          </button>
          <button
            type="submit"
            className="flex-1 min-h-12 rounded-control bg-primary text-on-primary font-medium"
          >
            {t('close.review')}
          </button>
        </div>
      </form>
    </div>
  )
}