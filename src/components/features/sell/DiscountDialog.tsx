import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { PosDiscount } from '../../../types'

interface Props {
  discounts: PosDiscount[]
  selectedId?: string
  currency: string
  // Undefined means no discount
  onPick: (id?: string) => void
  onClose: () => void
}

export function DiscountDialog({ discounts, selectedId, currency, onPick, onClose }: Props) {
  const { i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const dialogRef = useRef<HTMLDivElement>(null)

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

  const option = (id: string | undefined, label: string, value?: string, note?: string) => (
    <button
      key={id ?? 'none'}
      type="button"
      aria-pressed={id === selectedId}
      onClick={() => onPick(id)}
      className={`flex min-h-12 w-full items-center gap-3 rounded-control border px-3 py-2 text-start ${
        id === selectedId ? 'border-primary bg-primary-soft' : 'border-line'
      }`}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-ink">{label}</span>
        {note && <span className="block text-xs text-muted">{note}</span>}
      </span>
      {value && <span className="shrink-0 text-sm font-medium text-primary">{value}</span>}
    </button>
  )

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
        aria-labelledby="discount-title"
        className="flex max-h-[80vh] w-full max-w-sm flex-col gap-4 rounded-shell bg-surface p-6 shadow-pop outline-none"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="discount-title" className="text-start text-xl font-display font-bold text-ink">
            {ar ? 'الخصم' : 'Discount'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={ar ? 'إغلاق' : 'Close'}
            className="size-11 shrink-0 rounded-control border border-line text-xl text-ink-soft"
          >
            ×
          </button>
        </div>

        <div className="min-h-0 space-y-2 overflow-y-auto">
          {option(undefined, ar ? 'بدون خصم' : 'No discount')}
          {discounts.map((d) =>
            option(
              d._id,
              ar ? d.nameAr : d.name,
              d.type === 'percentage' ? `${d.value}%` : `${d.value.toFixed(2)} ${currency}`,
              // Information only: the server checks the minimum
              d.minOrderAmount > 0
                ? `${ar ? 'الحد الأدنى للطلب' : 'Min. order'} ${d.minOrderAmount.toFixed(2)} ${currency}`
                : undefined,
            ),
          )}
        </div>
      </div>
    </div>
  )
}
