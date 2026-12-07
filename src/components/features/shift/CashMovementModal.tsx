import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { apiClient } from '../../../utils/apiClient'

type MovementType = 'cash_in' | 'cash_out'

interface Props {
  onClose: () => void
}

// Shows backend messages in the current language, with a generic fallback
function errorText(err: unknown, isAr: boolean, fallback: string): string {
  const data = (err as { response?: { data?: { message?: string; messageAr?: string } } }).response?.data
  return (isAr ? data?.messageAr : data?.message) ?? fallback
}

export function CashMovementModal({ onClose }: Props) {
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'

  const [type, setType] = useState<MovementType>('cash_in')
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()

    const value = Number(amount)
    if (!Number.isFinite(value) || value <= 0) {
      setError(t('cash.invalidAmount'))
      return
    }
    if (reason.trim().length < 3) {
      setError(t('cash.reasonTooShort'))
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      await apiClient.post('/shift/cash-movement', {
        type,
        amount: value,
        reason: reason.trim(),
      })
      onClose()
    } catch (err) {
      // Examples: not enough cash in the drawer (400), or no open shift (409)
      setError(errorText(err, isAr, t('cash.fallbackError')))
    } finally {
      setSubmitting(false)
    }
  }

  const typeButton = (value: MovementType, label: string) => (
    <button
      type="button"
      onClick={() => setType(value)}
      aria-pressed={type === value}
      className={`flex-1 min-h-12 rounded-control font-medium border-2 transition-colors ${
        type === value
          ? 'border-primary bg-primary-soft text-primary-ink'
          : 'border-line bg-surface text-ink-soft'
      }`}
    >
      {label}
    </button>
  )

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4">
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cash-modal-title"
        className="w-full max-w-md bg-surface rounded-shell shadow-pop p-6 space-y-5"
      >
        <h2 id="cash-modal-title" className="text-xl font-display font-bold text-ink">
          {t('cash.title')}
        </h2>

        {error && (
          <div role="alert" className="rounded-control bg-coral-50 text-coral-600 text-sm px-4 py-3">
            {error}
          </div>
        )}

        <div className="flex gap-3">
          {typeButton('cash_in', t('cash.in'))}
          {typeButton('cash_out', t('cash.out'))}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cashAmount" className="text-sm font-medium text-ink-soft">
            {t('cash.amount')}
          </label>
          <input
            id="cashAmount"
            type="number"
            min={0}
            step="0.01"
            dir="ltr"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full h-12 px-4 rounded-control border border-line bg-surface text-ink focus-visible:border-primary"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cashReason" className="text-sm font-medium text-ink-soft">
            {t('cash.reason')}
          </label>
          <input
            id="cashReason"
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full h-12 px-4 rounded-control border border-line bg-surface text-ink focus-visible:border-primary"
          />
          <p className="text-xs text-muted">{t('cash.reasonHelp')}</p>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-12 rounded-control border border-line text-ink-soft font-medium"
          >
            {t('cash.cancel')}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 min-h-12 rounded-control bg-primary text-on-primary font-medium disabled:opacity-50"
          >
            {submitting ? t('cash.saving') : t('cash.save')}
          </button>
        </div>
      </form>
    </div>
  )
}
