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
    <div className="dialog-overlay">
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="transfer-done-title"
        className="dialog-panel max-w-sm space-y-4 overflow-y-auto text-center"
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
          className="btn btn-primary btn-lg w-full"
        >
          {t('transfers.new')}
        </button>
        <button
          type="button"
          onClick={onList}
          className="btn btn-secondary btn-lg w-full"
        >
          {t('orders.backToList')}
        </button>
      </div>
    </div>
  )
}
