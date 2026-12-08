import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { imageUrl } from '../../../utils/imageUrl'
import { stockClass, stockText } from '../../../utils/stockText'
import type { PosProduct } from '../../../types'

interface Props {
  product: PosProduct
  // Text of the add button, when the item does not go to the cart
  addLabel?: string
  // The server decides on stock: sold out items can be picked too
  ignoreStock?: boolean
  onAdd: (variationId?: string) => void
  onClose: () => void
}

export function ProductDetailsDialog({ product, addLabel, ignoreStock = false, onAdd, onClose }: Props) {
  const { i18n } = useTranslation()
  const isEn = i18n.language === 'en'
  const nameOf = (item: { name: string; nameAr: string }) => (isEn ? item.name : item.nameAr)
  const dialogRef = useRef<HTMLDivElement>(null)

  const [selectedId, setSelectedId] = useState<string | undefined>()
  const selected = product.variations.find((v) => v._id === selectedId)
  // The chosen variation's price replaces the product's
  const priced = selected ?? product
  const canAdd = product.hasVariations ? !!selected : ignoreStock || product.stock > 0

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

  const taxNote = isEn ? '(incl. tax)' : '(شامل الضريبة)'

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
        aria-labelledby="product-details-title"
        className="flex max-h-[90vh] w-full max-w-md flex-col gap-4 rounded-shell bg-surface p-6 shadow-pop outline-none"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="product-details-title" className="text-start text-xl font-display font-bold text-ink">
            {nameOf(product)}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'إغلاق'}
            className="size-11 shrink-0 rounded-control border border-line text-xl text-ink-soft"
          >
            ×
          </button>
        </div>

        <div className="flex gap-4">
          {product.mainImage ? (
            <img src={imageUrl(product.mainImage)} alt="" className="size-32 shrink-0 rounded-card object-cover" />
          ) : (
            <div className="size-32 shrink-0 rounded-card bg-surface-3" />
          )}
          <div className="min-w-0 flex-1 space-y-1 text-start text-sm text-ink-soft">
            <p>
              {isEn ? 'Code' : 'الكود'}: <bdi>{product.code}</bdi>
            </p>
            {product.category && (
              <p>
                {isEn ? 'Category' : 'التصنيف'}: {nameOf(product.category)}
              </p>
            )}
            {product.brand && (
              <p>
                {isEn ? 'Brand' : 'الماركة'}: {nameOf(product.brand)}
              </p>
            )}
            <p className={stockClass(product.stock)}>{stockText(product.stock, isEn)}</p>
            <p aria-live="polite" className="text-xl font-bold text-primary">
              {priced.priceShown.toFixed(2)}
              {priced.taxInPrice && <span className="ms-1 text-xs font-normal text-muted">{taxNote}</span>}
            </p>
          </div>
        </div>

        {product.hasVariations && (
          <div
            role="group"
            aria-label={isEn ? 'Choose a variation' : 'اختر النوع'}
            className="min-h-0 space-y-2 overflow-y-auto"
          >
            {product.variations
              .filter((v) => v.isActive)
              .map((v) => (
                <button
                  key={v._id}
                  type="button"
                  disabled={!ignoreStock && v.stock <= 0}
                  aria-pressed={v._id === selectedId}
                  onClick={() => setSelectedId(v._id)}
                  className={`flex min-h-16 w-full items-center gap-3 rounded-control border p-2 text-start disabled:opacity-50 ${
                    v._id === selectedId ? 'border-primary bg-primary-soft' : 'border-line'
                  }`}
                >
                  {v.image && (
                    <img src={imageUrl(v.image)} alt="" className="size-12 shrink-0 rounded-control object-cover" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-ink">
                      {v.attributes.map((a) => a.value).join(' / ') || v.sku}
                    </span>
                    {/* Without attributes the SKU is already the label */}
                    {v.attributes.length > 0 && (
                      <span className="block text-xs text-muted">
                        <bdi>{v.sku}</bdi>
                      </span>
                    )}
                    <span className={`block text-xs ${stockClass(v.stock)}`}>{stockText(v.stock, isEn)}</span>
                  </span>
                  <span className="shrink-0 text-end">
                    <span className="block text-sm font-medium text-primary">{v.priceShown.toFixed(2)}</span>
                    {v.taxInPrice && <span className="block text-xs text-muted">{taxNote}</span>}
                  </span>
                </button>
              ))}
          </div>
        )}

        <button
          type="button"
          disabled={!canAdd}
          onClick={() => onAdd(selectedId)}
          className="min-h-12 shrink-0 rounded-control bg-primary text-on-primary font-medium disabled:opacity-40"
        >
          {addLabel ?? (isEn ? 'Add to cart' : 'أضف إلى العربة')}
        </button>
      </div>
    </div>
  )
}
