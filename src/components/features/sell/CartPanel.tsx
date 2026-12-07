import { cartLineKey, useCart } from '../../../context/CartContext'
import { useTranslation } from 'react-i18next'

export default function CartPanel({ onCheckout }: { onCheckout: () => void }) {
  const { lines, quote, quoteLoading, quoteError, removeLine, changeQty, clearCart, catalogMeta } = useCart()
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const currency = catalogMeta?.currency?.symbolAr ?? 'ج.م'

  // Empty cart
  if (lines.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted text-sm">
        {ar ? 'العربة فارغة' : 'Cart is empty'}
      </div>
    )
  }

  // False when the quote failed or hasn't arrived, so no line can be removed
  const hasRows = quote?.lines.some((q) => lines.some((l) => cartLineKey(l) === cartLineKey(q))) ?? false

  return (
    <div className="flex flex-col h-full">
      {/* Lines */}
      <div className="flex-1 overflow-y-auto divide-y divide-line">
        {quote?.lines.map((line) => {
          const key = cartLineKey(line)
          const cartLine = lines.find((l) => cartLineKey(l) === key)
          // Removed since this quote was made: hide it at once
          if (!cartLine) return null
          return (
          <div key={line.kind === 'product' ? key : line.key} className="p-3 flex gap-2 items-start">
            {/* Name + attributes */}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">
                {ar ? line.nameAr : line.name}
              </p>
              {line.attributes && (
                <p className="text-xs text-muted">{line.attributes}</p>
              )}
              {/* Qty controls */}
              <div className="flex items-center gap-2 mt-1">
                <button
                  onClick={() => changeQty(key, -1)}
                  className="w-6 h-6 rounded-full border border-line text-ink text-sm flex items-center justify-center"
                >−</button>
                <span className="text-sm w-5 text-center">
                  {line.kind === 'product' ? cartLine.quantity : line.quantity}
                </span>
                <button
                  onClick={() => changeQty(key, 1)}
                  className="w-6 h-6 rounded-full border border-line text-ink text-sm flex items-center justify-center"
                >+</button>
              </div>
            </div>
            {/* Price + remove */}
            <div className="flex flex-col items-end gap-1 shrink-0">
              <span className="text-sm font-medium text-primary">
                {line.lineNoAddedTax.toFixed(2)}
              </span>
              {line.taxInPrice && (
                <span className="text-[10px] text-muted">{ar ? '(شامل الضريبة)' : '(incl. tax)'}</span>
              )}
              <button
                onClick={() => removeLine(key)}
                className="text-[10px] text-coral-600 mt-1"
              >
                {ar ? 'حذف' : 'Remove'}
              </button>
            </div>
          </div>
          )
        })}

        {/* Show cart lines while quote is loading */}
        {quoteLoading && (
          <div className="p-3 text-center text-xs text-muted">
            {ar ? 'جارٍ الحساب...' : 'Calculating...'}
          </div>
        )}
        {quoteError && (
          <div className="p-3 text-center text-xs text-coral-600">{quoteError}</div>
        )}
        {/* Only after a failed quote, never while one is on its way */}
        {!hasRows && !quoteLoading && quoteError && (
          <div className="p-3 text-center">
            <button
              type="button"
              onClick={() => {
                if (window.confirm(t('cart.clearConfirm'))) clearCart()
              }}
              className="min-h-11 px-4 rounded-control border border-line text-sm text-coral-600 font-medium"
            >
              {ar ? 'إفراغ العربة' : 'Clear cart'}
            </button>
          </div>
        )}
      </div>

      {/* Totals */}
      {quote && !quoteLoading && (
        <div className="border-t border-line p-3 space-y-1 text-sm shrink-0">
          <div className="flex justify-between text-muted">
            <span>{ar ? 'المجموع' : 'Items'}</span>
            <span>{quote.totals.itemsNoAddedTax.toFixed(2)} {currency}</span>
          </div>
          {quote.totals.taxShown > 0 && (
            <div className="flex justify-between text-muted">
              <span>{ar ? 'الضريبة' : 'Tax'}</span>
              <span>+{quote.totals.taxShown.toFixed(2)} {currency}</span>
            </div>
          )}
          {quote.totals.discountNoAddedTax > 0 && (
            <div className="flex justify-between text-mango-600">
              <span>{ar ? 'الخصم' : 'Discount'}</span>
              <span>−{quote.totals.discountNoAddedTax.toFixed(2)} {currency}</span>
            </div>
          )}
          <div className="flex justify-between font-semibold text-base pt-1 border-t border-line">
            <span>{ar ? 'الإجمالي' : 'Total'}</span>
            <span className="text-primary">{quote.totals.grandTotal.toFixed(2)} {currency}</span>
          </div>
        </div>
      )}

      {/* Checkout button */}
      <div className="p-3 shrink-0">
        <button
          type="button"
          onClick={onCheckout}
          disabled={!quote || quoteLoading || !!quoteError}
          className="w-full min-h-12 rounded-control bg-primary text-on-primary font-medium disabled:opacity-40"
        >
          {ar ? 'الدفع' : 'Checkout'}
        </button>
      </div>
    </div>
  )
}
