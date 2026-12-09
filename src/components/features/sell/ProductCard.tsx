import { useTranslation } from 'react-i18next'
import { Badge } from '../../ui/Badge'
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
      className="product-card flex flex-col overflow-hidden rounded-[20px] border border-line bg-surface text-start shadow-[var(--shadow-float)]"
    >
      {/* The wrapper clips the zoomed image; the transition is on the image only */}
      <div className="aspect-[4/4.2] w-full overflow-hidden bg-surface-3">
        {product.mainImage && (
          <img
            src={`${import.meta.env.VITE_API_URL}${product.mainImage}`}
            alt=""
            className="product-card-img size-full object-cover"
          />
        )}
      </div>

      <div className="w-full space-y-0.5 p-3">
        {/* Two lines, so a long name is not cut to a few letters */}
        <div className="line-clamp-2 min-h-10 text-sm font-medium leading-5 text-ink">{name}</div>
        <div className="text-sm font-semibold text-primary">{product.priceShown.toFixed(2)}</div>
        {product.taxInPrice && (
          <div className="text-xs text-muted">{isEn ? '(incl. tax)' : '(شامل الضريبة)'}</div>
        )}
        {product.stock > 0 && product.stock <= 5 && (
          <Badge>{isEn ? `${product.stock} left` : `متبقي ${product.stock}`}</Badge>
        )}
      </div>
    </button>
  )
}
