import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { apiClient } from '../../../utils/apiClient'
import type { PosReturnReceipt } from '../../../types'
import { ReturnReceiptView } from './ReturnReceiptView'

type ApiError = { response?: { data?: { message?: string; messageAr?: string } } }

// Shows the receipt of an old return, for reprinting
export function ReturnReceiptDialog({ returnId, onClose }: { returnId: string; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const [receipt, setReceipt] = useState<PosReturnReceipt | null>(null)
  // The failure itself, so the text follows the screen language
  const [error, setError] = useState<ApiError | null>(null)
  const [retry, setRetry] = useState(0)
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    setError(null)
    apiClient
      .get(`/returns/${returnId}/receipt`, { signal: controller.signal, timeout: 15_000 })
      .then((res) => setReceipt(res.data.data.receipt))
      .catch((err) => {
        if (!controller.signal.aborted) setError(err as ApiError)
      })
    return () => controller.abort()
  }, [returnId, retry])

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

  const body = error?.response?.data

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={t('returns.receipt')}
        className="flex max-h-[90vh] w-full max-w-sm flex-col gap-3 rounded-shell bg-surface p-6 shadow-pop outline-none"
      >
        <div className="min-h-0 overflow-y-auto">
          {error ? (
            <div className="space-y-3 text-center">
              <p role="alert" className="text-coral-600">
                {(isAr ? body?.messageAr : body?.message) ?? t('orders.receiptError')}
              </p>
              <button type="button" onClick={() => setRetry((n) => n + 1)} className="px-4 py-2 rounded-control bg-primary text-on-primary">
                {t('server.retry')}
              </button>
            </div>
          ) : receipt ? (
            <ReturnReceiptView receipt={receipt} />
          ) : (
            <p className="py-8 text-center text-sm text-muted">{t('orders.loading')}</p>
          )}
        </div>

        {receipt && (
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-12 shrink-0 rounded-control bg-primary text-on-primary font-medium"
          >
            {t('orders.printReceipt')}
          </button>
        )}
        <button type="button" onClick={onClose} className="min-h-12 shrink-0 rounded-control border border-line text-ink-soft font-medium">
          {t('returns.close')}
        </button>
      </div>
      {/* Print only. Placed in body so the fixed dialog does not position or repeat it on paper */}
      {receipt &&
        createPortal(
          <div className="hidden print:block">
            <ReturnReceiptView receipt={receipt} />
          </div>,
          document.body,
        )}
    </div>
  )
}
