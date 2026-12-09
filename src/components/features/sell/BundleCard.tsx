import { useTranslation } from 'react-i18next'
import { imageUrl } from '../../../utils/imageUrl'
import { stockClass, stockText } from '../../../utils/stockText'
import type { PosBundle } from '../../../types'

interface Props {
  bundle: PosBundle
  onOpen: (b: PosBundle) => void
}

export function BundleCard({ bundle, onOpen }: Props) {
  const { i18n } = useTranslation()
  const isEn = i18n.language === 'en'

  return (
    <button
      type="button"
      onClick={() => onOpen(bundle)}
      className="flex w-40 shrink-0 flex-col sm:w-44 overflow-hidden rounded-card bg-surface text-start transition-shadow hover:shadow-[var(--shadow-pop)]"
    >
      {bundle.image ? (
        <img src={imageUrl(bundle.image)} alt="" className="h-24 w-full object-cover" />
      ) : (
        <div className="h-24 w-full bg-surface-3" />
      )}

      <div className="w-full space-y-0.5 p-2.5">
        <div className="line-clamp-2 min-h-10 text-sm font-medium leading-5 text-ink">{isEn ? bundle.name : bundle.nameAr}</div>
        {/* A flex gap, as a margin lands on the wrong side between two numbers in Arabic */}
        <div className="flex items-baseline gap-2 text-sm font-semibold text-primary">
          <span>{bundle.priceShown.toFixed(2)}</span>
          {bundle.originalPriceShown > bundle.priceShown && (
            <s className="text-xs text-muted">{bundle.originalPriceShown.toFixed(2)}</s>
          )}
        </div>
        {bundle.taxInPrice && (
          <div className="text-xs text-muted">{isEn ? '(incl. tax)' : '(شامل الضريبة)'}</div>
        )}
        <div className={`text-xs ${stockClass(bundle.available)}`}>{stockText(bundle.available, isEn)}</div>
      </div>
    </button>
  )
}
