import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiClient } from '../../../utils/apiClient'
import type { PosCustomer } from '../../../types'

interface Props {
  customer: PosCustomer
  onDeleted: () => void
  onClose: () => void
}

type Body = { message?: string; messageAr?: string }

export function CustomerDeleteDialog({ customer, onDeleted, onClose }: Props) {
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const dialogRef = useRef<HTMLDivElement>(null)
  const [pending, setPending] = useState(false)
  const pendingRef = useRef(false)
  const [failure, setFailure] = useState<Body | null>(null)

  const close = useCallback(() => {
    if (!pendingRef.current) onClose()
  }, [onClose])

  // The dialog itself takes focus, so a stray Enter deletes nothing
  useEffect(() => {
    dialogRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [close])

  async function remove() {
    if (pendingRef.current) return
    pendingRef.current = true
    setPending(true)
    setFailure(null)
    try {
      await apiClient.delete(`/customers/${customer._id}`, { timeout: 15_000 })
      onDeleted()
    } catch (err) {
      setFailure((err as { response?: { data?: Body } }).response?.data ?? {})
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4">
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-delete-title"
        className="w-full max-w-sm space-y-4 rounded-shell bg-surface p-6 shadow-pop outline-none"
      >
        <h2 id="customer-delete-title" className="text-xl font-display font-bold text-ink">
          {t('customers.deleteTitle')}
        </h2>
        <p className="text-sm text-ink-soft">
          <bdi>{customer.name}</bdi> — <bdi dir="ltr">{customer.phone}</bdi>
        </p>
        {failure && (
          <p role="alert" className="rounded-control bg-coral-50 px-4 py-3 text-sm text-coral-600">
            {(isAr ? failure.messageAr : failure.message) ?? t('customers.deleteError')}
          </p>
        )}
        <button
          type="button"
          onClick={remove}
          disabled={pending}
          className="w-full min-h-12 rounded-control border border-line text-coral-600 font-medium disabled:opacity-40"
        >
          {t('customers.delete')}
        </button>
        <button
          type="button"
          onClick={close}
          disabled={pending}
          className="w-full min-h-12 rounded-control bg-primary text-on-primary font-medium disabled:opacity-40"
        >
          {t('customers.cancel')}
        </button>
      </div>
    </div>
  )
}
