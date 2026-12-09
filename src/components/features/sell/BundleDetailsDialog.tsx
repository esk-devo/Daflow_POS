import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { imageUrl } from '../../../utils/imageUrl'
import { stockClass, stockText } from '../../../utils/stockText'
import type { CartBundleLine, PosBundle } from '../../../types'

interface Props {
  bundle: PosBundle
  onAdd: (choices: CartBundleLine['choices']) => void
  onClose: () => void
}

export function BundleDetailsDialog({ bundle, onAdd, onClose }: Props) {
  const { i18n } = useTranslation()
  const isEn = i18n.language === 'en'
  const dialogRef = useRef<HTMLDivElement>(null)
  // Chosen variation id by item index
  const [picked, setPicked] = useState<Record<number, string>>({})

  // "Any variation" items are the only ones the cashier picks for
  const needsChoice = (item: PosBundle['items'][number]) => item.variation === null && item.product.hasVariations
  const choiceItems = bundle.items.filter(needsChoice)
  const canAdd = bundle.available > 0 && choiceItems.every((i) => picked[i.index])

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

  return (
    <div
      className="dialog-overlay"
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
        aria-labelledby="bundle-details-title"
        className="dialog-panel flex max-w-md flex-col gap-4"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="bundle-details-title" className="text-start text-xl font-display font-bold text-ink">
            {isEn ? bundle.name : bundle.nameAr}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'إغلاق'}
            className="btn-icon"
          >
            ×
          </button>
        </div>

        <ul className="min-h-0 space-y-3 overflow-y-auto">
          {bundle.items.map((item) => {
            const name = isEn ? item.product.name : item.product.nameAr
            return (
              <li key={item.index} className="space-y-2 text-start">
                <p className="text-sm font-medium text-ink">
                  {name} <bdi dir="ltr">× {item.quantity}</bdi>
                </p>
                {needsChoice(item) && (
                  <div role="group" aria-label={name} className="flex flex-wrap gap-2">
                    {item.product.variations
                      .filter((v) => v.isActive)
                      .map((v) => (
                        <button
                          key={v._id}
                          type="button"
                          disabled={v.stock <= 0}
                          aria-pressed={picked[item.index] === v._id}
                          onClick={() => setPicked((prev) => ({ ...prev, [item.index]: v._id }))}
                          className={`flex min-h-12 items-center gap-2 rounded-control border px-3 py-1 text-start disabled:opacity-50 ${
                            picked[item.index] === v._id ? 'border-primary bg-primary-soft' : 'border-line'
                          }`}
                        >
                          {v.image && (
                            <img src={imageUrl(v.image)} alt="" className="size-8 rounded-control object-cover" />
                          )}
                          <span>
                            <span className="block text-sm text-ink">
                              {v.attributes.map((a) => a.value).join(' / ') || v.sku}
                            </span>
                            <span className={`block text-xs ${stockClass(v.stock)}`}>{stockText(v.stock, isEn)}</span>
                          </span>
                        </button>
                      ))}
                  </div>
                )}
              </li>
            )
          })}
        </ul>

        <button
          type="button"
          disabled={!canAdd}
          onClick={() => onAdd(choiceItems.map((i) => ({ itemIndex: i.index, variationId: picked[i.index] })))}
          className="btn btn-primary btn-lg shrink-0"
        >
          {isEn ? 'Add to cart' : 'أضف إلى العربة'}
        </button>
      </div>
    </div>
  )
}
