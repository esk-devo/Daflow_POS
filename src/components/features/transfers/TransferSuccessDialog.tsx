import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { PosTransfer } from '../../../types'

interface Props {
  transfer: PosTransfer
  onNew: () => void
  onList: () => void
}

export function TransferSuccessDialog({ transfer, onNew, onList }: Props) {
  const { t } = useTranslation()
  const dialogRef = useRef<HTMLDivElement>(null)

  // The dialog itself takes focus, so a scanner's Enter presses nothing
  useEffect(() => {
    dialogRef.current?.focus()
  }, [])

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4">
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="transfer-done-title"
        className="w-full max-w-sm space-y-4 rounded-shell bg-surface p-6 text-center shadow-pop outline-none"
      >
        <h2 id="transfer-done-title" className="text-xl font-display font-bold text-ink">
          {t('transfers.done')}
        </h2>
        <p className="text-sm text-muted">
          {t('transfers.transferNumber')}: <bdi dir="ltr">{transfer.transferNumber}</bdi>
        </p>
        <p className="text-sm text-muted">
          {t('transfers.lines')}: {transfer.lines}
        </p>
        <button
          type="button"
          onClick={onNew}
          className="w-full min-h-12 rounded-control bg-primary text-on-primary font-medium"
        >
          {t('transfers.new')}
        </button>
        <button
          type="button"
          onClick={onList}
          className="w-full min-h-12 rounded-control border border-line text-ink-soft font-medium"
        >
          {t('orders.backToList')}
        </button>
      </div>
    </div>
  )
}
