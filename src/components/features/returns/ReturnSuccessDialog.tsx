import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { formatMoney } from '../../../utils/orderFormat'
import type { ReturnResult } from '../../../types'
import { ReturnReceiptView } from './ReturnReceiptView'

export function ReturnSuccessDialog({ result, onDone }: { result: ReturnResult; onDone: () => void }) {
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const dialogRef = useRef<HTMLDivElement>(null)

  // The dialog itself takes focus, so a scanner's Enter presses nothing
  useEffect(() => {
    dialogRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDone()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onDone])

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4">
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="return-done-title"
        className="w-full max-w-sm space-y-4 rounded-shell bg-surface p-6 text-center shadow-pop outline-none"
      >
        <h2 id="return-done-title" className="text-xl font-display font-bold text-ink">
          {t('returns.done')}
        </h2>
        <p className="text-sm text-muted">
          {t('returns.returnNumber')}: <bdi dir="ltr">{result.return.returnNumber}</bdi>
        </p>
        <p className="text-sm text-muted">{t('returns.totalRefunded')}</p>
        <p className="text-2xl font-bold text-primary">
          <bdi>{formatMoney(result.receipt.total, result.receipt.currency, isAr)}</bdi>
        </p>
        <button
          type="button"
          onClick={() => window.print()}
          className="w-full min-h-12 rounded-control border border-line text-ink-soft font-medium"
        >
          {t('orders.printReceipt')}
        </button>
        <button
          type="button"
          onClick={onDone}
          className="w-full min-h-12 rounded-control bg-primary text-on-primary font-medium"
        >
          {t('returns.finish')}
        </button>
      </div>
      {/* Print only. Placed in body so the fixed dialog does not position or repeat it on paper */}
      {createPortal(
        <div className="hidden print:block">
          <ReturnReceiptView receipt={result.receipt} />
        </div>,
        document.body,
      )}
    </div>
  )
}
