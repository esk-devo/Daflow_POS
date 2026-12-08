import { cartLineKey, useCart } from '../../../context/CartContext'
import { useTranslation } from 'react-i18next'
import { imageUrl } from '../../../utils/imageUrl'
import type { CartLine, PosBundle } from '../../../types'

interface Props {
  // Names the variations chosen on a bundle line
  bundles: PosBundle[]
  // A scanned item may still be added, so checkout waits for it
  scanPending: boolean
  onCheckout: () => void
  onOpenDiscounts: () => void
  onOpenCustomers: () => void
}

export default function CartPanel({ bundles, scanPending, onCheckout, onOpenDiscounts, onOpenCustomers }: Props) {
  const {
    lines, quote, quoteLoading, quoteError, removeLine, changeQty, clearCart, catalogMeta,
    discountId, setDiscountId, customer, setCustomer, saleSent,
  } = useCart()
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const currency = (ar ? catalogMeta?.currency.symbolAr : catalogMeta?.currency.symbol) ?? ''
  // Not found when a restored cart's discount has ended; it can still be cleared
  const discount = catalogMeta?.discounts.find((d) => d._id === discountId)

  // The picked variations of a bundle cart line, in the order of the bundle's items
  const choiceLabels = (line: CartLine) => {
    if (line.type !== 'bundle') return []
    const bundle = bundles.find((b) => b._id === line.bundleId)
    if (!bundle) return []
    return [...line.choices]
      .sort((a, b) => a.itemIndex - b.itemIndex)
      .map((choice) => {
        const item = bundle.items.find((i) => i.index === choice.itemIndex)
        const v = item?.product.variations.find((x) => x._id === choice.variationId)
        // Sold out since it was picked: the branch no longer lists it
        const label = v
          ? v.attributes.map((a) => a.value).join(' / ') || v.sku
          : ar ? 'نوع غير متاح' : 'Unavailable choice'
        return { itemIndex: choice.itemIndex, label }
      })
  }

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
            {/* Decorative: the name is next to it */}
            {line.image ? (
              <img src={imageUrl(line.image)} alt="" className="size-10 shrink-0 rounded-control object-cover" />
            ) : (
              <div className="size-10 shrink-0 rounded-control bg-surface-3" />
            )}
            {/* Name + attributes */}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">
                {ar ? line.nameAr : line.name}
              </p>
              {line.attributes && (
                <p className="text-xs text-muted">{line.attributes}</p>
              )}
              {choiceLabels(cartLine).map((c) => (
                <p key={c.itemIndex} className="text-xs text-muted">
                  <bdi>{c.label}</bdi>
                </p>
              ))}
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

      {/* Customer of the sale; none for a walk-in */}
      <div className="border-t border-line px-3 py-2 shrink-0">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenCustomers}
            disabled={scanPending || saleSent}
            className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 text-sm disabled:opacity-40"
          >
            <span className="text-ink-soft">{t('customers.one')}</span>
            {customer ? (
              <span className="min-w-0 text-end">
                <bdi className="block truncate font-medium text-primary">{customer.name}</bdi>
                <bdi dir="ltr" className="block text-xs text-muted">{customer.phone}</bdi>
              </span>
            ) : (
              <span className="truncate font-medium text-primary">{t('customers.choose')}</span>
            )}
          </button>
          {customer && (
            <button
              type="button"
              onClick={() => setCustomer(undefined)}
              disabled={saleSent}
              aria-label={t('customers.clear')}
              className="size-11 shrink-0 text-xl text-coral-600 disabled:opacity-40"
            >
              ×
            </button>
          )}
        </div>
        {saleSent && <p role="status" className="text-xs text-coral-600">{t('customers.saleLocked')}</p>}
      </div>

      {/* Discount, with the quote's error (often about the discount) beside it */}
      <div className="border-t border-line px-3 py-2 shrink-0">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenDiscounts}
            disabled={!catalogMeta || scanPending}
            className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 text-sm disabled:opacity-40"
          >
            <span className="text-ink-soft">{ar ? 'الخصم' : 'Discount'}</span>
            <span className="truncate font-medium text-primary">
              {discount
                ? ar ? discount.nameAr : discount.name
                : discountId
                  ? ar ? 'خصم غير متاح' : 'Unavailable discount'
                  : ar ? 'اختيار' : 'Choose'}
            </span>
          </button>
          {discountId && (
            <button
              type="button"
              onClick={() => setDiscountId(undefined)}
              aria-label={ar ? 'إزالة الخصم' : 'Remove discount'}
              className="size-11 shrink-0 text-xl text-coral-600"
            >
              ×
            </button>
          )}
        </div>
        {quoteError && (
          <p role="alert" className="text-xs text-coral-600">{quoteError}</p>
        )}
      </div>

      {/* Totals; hidden on an error, as the last quote no longer matches the cart */}
      {quote && !quoteLoading && !quoteError && (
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
          disabled={!quote || quoteLoading || !!quoteError || scanPending}
          className="w-full min-h-12 rounded-control bg-primary text-on-primary font-medium disabled:opacity-40"
        >
          {ar ? 'الدفع' : 'Checkout'}
        </button>
      </div>
    </div>
  )
}
