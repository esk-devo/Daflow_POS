import { useTranslation } from 'react-i18next'
import type { PosProduct } from '../../../types'

interface Props {
  product: PosProduct
  onOpen: (p: PosProduct) => void
}

export function ProductCard({ product, onOpen }: Props) {
  const { i18n } = useTranslation()
  const isEn = i18n.language === 'en'
  const name = isEn ? product.name : product.nameAr

  return (
    <button
      type="button"
      onClick={() => onOpen(product)}
      className="flex flex-col min-h-36 overflow-hidden rounded-card bg-surface text-start transition-shadow hover:shadow-[var(--shadow-pop)]"
    >
      {product.mainImage ? (
        <img src={`${import.meta.env.VITE_API_URL}${product.mainImage}`} alt="" className="h-24 w-full object-cover" />
      ) : (
        <div className="h-24 w-full bg-surface-3" />
      )}

      <div className="w-full p-2">
        <div className="truncate text-sm font-medium text-ink">{name}</div>
        <div className="text-sm text-primary">{product.priceShown.toFixed(2)}</div>
        {product.taxInPrice && (
          <div className="text-xs text-muted">{isEn ? '(incl. tax)' : '(شامل الضريبة)'}</div>
        )}
        {product.stock > 0 && product.stock <= 5 && (
          <div className="text-xs text-muted">
            {isEn ? `${product.stock} left` : `متبقي ${product.stock}`}
          </div>
        )}
      </div>
    </button>
  )
}
