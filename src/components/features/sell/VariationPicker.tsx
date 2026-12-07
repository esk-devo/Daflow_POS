import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { PosProduct, PosVariation } from '../../../types'

interface Props {
  product: PosProduct
  onPick: (v: PosVariation) => void
  onClose: () => void
}

export function VariationPicker({ product, onPick, onClose }: Props) {
  const { i18n } = useTranslation()
  const isEn = i18n.language === 'en'
  const closeRef = useRef<HTMLButtonElement>(null)

  // Move focus into the dialog when it opens
  useEffect(() => {
    closeRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4"
      onClick={(e) => {
        // Only a click on the overlay itself closes the dialog
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="variation-picker-title"
        className="flex max-h-[80vh] w-full max-w-md flex-col gap-4 rounded-shell bg-surface p-6 shadow-pop"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="variation-picker-title" className="text-start text-xl font-display font-bold text-ink">
            {isEn ? product.name : product.nameAr}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'إغلاق'}
            className="size-11 shrink-0 rounded-control border border-line text-xl text-ink-soft"
          >
            ×
          </button>
        </div>

        <div className="space-y-2 overflow-y-auto">
          {product.variations
            .filter((v) => v.isActive)
            .map((v) => {
              const soldOut = v.stock <= 0
              return (
                <button
                  key={v._id}
                  type="button"
                  disabled={soldOut}
                  onClick={() => onPick(v)}
                  className="flex min-h-16 w-full items-center gap-3 rounded-control border border-line p-2 text-start disabled:opacity-50"
                >
                  {v.image && (
                    <img
                      src={`${import.meta.env.VITE_API_URL ?? 'http://localhost:5000'}${v.image}`}
                      alt=""
                      className="size-12 shrink-0 rounded-control object-cover"
                    />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-ink">
                      {v.attributes.map((a) => a.value).join(' / ') || v.sku}
                    </span>
                    <span className={`block text-xs ${soldOut ? 'text-coral-600' : 'text-muted'}`}>
                      {soldOut
                        ? isEn ? 'Sold out' : 'نفدت الكمية'
                        : isEn ? `Stock: ${v.stock}` : `المتاح: ${v.stock}`}
                    </span>
                  </span>
                  <span className="shrink-0 text-end">
                    <span className="block text-sm font-medium text-primary">{v.priceShown.toFixed(2)}</span>
                    {v.taxInPrice && (
                      <span className="block text-xs text-muted">{isEn ? '(incl. tax)' : '(شامل الضريبة)'}</span>
                    )}
                  </span>
                </button>
              )
            })}
        </div>
      </div>
    </div>
  )
}
