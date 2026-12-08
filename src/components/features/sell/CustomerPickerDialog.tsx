import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiClient } from '../../../utils/apiClient'
import type { CartCustomer, PosCustomer } from '../../../types'

interface Props {
  selectedId?: string
  // Undefined means a walk-in sale
  onPick: (customer?: CartCustomer) => void
  onClose: () => void
}

export function CustomerPickerDialog({ selectedId, onPick, onClose }: Props) {
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const dialogRef = useRef<HTMLDivElement>(null)
  const [search, setSearch] = useState('')
  // Undefined while loading
  const [customers, setCustomers] = useState<PosCustomer[]>()
  const [error, setError] = useState<{ message?: string; messageAr?: string } | null>(null)

  // Focus the dialog itself, not a button, so the Enter of a scan presses nothing
  useEffect(() => {
    dialogRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  useEffect(() => {
    const controller = new AbortController()
    setCustomers(undefined)
    setError(null)
    // 300ms after the last key
    const timer = setTimeout(() => {
      apiClient
        .get('/customers', { params: { search: search.trim() || undefined }, signal: controller.signal })
        .then((res) => setCustomers(res.data.data.customers))
        .catch((err) => {
          if (controller.signal.aborted) return
          setError((err as { response?: { data?: { message?: string; messageAr?: string } } }).response?.data ?? {})
        })
    }, 300)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [search])

  const optionClass = (selected: boolean) =>
    `flex min-h-12 w-full flex-col justify-center rounded-control border px-3 py-2 text-start ${
      selected ? 'border-primary bg-primary-soft' : 'border-line'
    }`

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4"
      onClick={(e) => {
        // Only a click on the overlay itself closes the dialog
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-picker-title"
        className="flex max-h-[80vh] w-full max-w-sm flex-col gap-4 rounded-shell bg-surface p-6 shadow-pop outline-none"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="customer-picker-title" className="text-start text-xl font-display font-bold text-ink">
            {t('customers.choose')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('returns.close')}
            className="size-11 shrink-0 rounded-control border border-line text-xl text-ink-soft"
          >
            ×
          </button>
        </div>

        <input
          type="text"
          maxLength={60}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label={t('customers.search')}
          placeholder={t('customers.search')}
          className="h-11 w-full shrink-0 rounded-control border border-line bg-surface px-3 text-sm text-ink focus-visible:border-primary"
        />

        <div className="min-h-0 space-y-2 overflow-y-auto">
          <button type="button" aria-pressed={!selectedId} onClick={() => onPick()} className={optionClass(!selectedId)}>
            <span className="text-sm font-medium text-ink">{t('customers.walkIn')}</span>
          </button>
          {error ? (
            <p role="alert" className="text-center text-sm text-coral-600">
              {(isAr ? error.messageAr : error.message) ?? t('orders.loadError')}
            </p>
          ) : !customers ? (
            <p className="text-center text-sm text-muted">{t('orders.loading')}</p>
          ) : customers.length === 0 ? (
            <p className="text-center text-sm text-muted">{t('customers.empty')}</p>
          ) : (
            customers.map((c) => (
              <button
                key={c._id}
                type="button"
                aria-pressed={c._id === selectedId}
                onClick={() => onPick({ _id: c._id, name: c.name, phone: c.phone })}
                className={optionClass(c._id === selectedId)}
              >
                <bdi className="text-sm font-medium text-ink">{c.name}</bdi>
                <bdi dir="ltr" className="text-xs text-muted">{c.phone}</bdi>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
