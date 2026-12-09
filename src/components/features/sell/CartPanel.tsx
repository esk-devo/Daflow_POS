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
      <div className="flex flex-1 items-center justify-between gap-3 p-3 text-sm text-muted lg:justify-center">
        <span>{ar ? 'العربة فارغة' : 'Cart is empty'}</span>
        {/* Below lg the bottom sheet keeps its checkout button, disabled until there is something to pay */}
        <button type="button" disabled className="btn btn-primary btn-lg lg:hidden">
          {ar ? 'الدفع' : 'Checkout'}
        </button>
      </div>
    )
  }

  // False when the quote failed or hasn't arrived, so no line can be removed
  const hasRows = quote?.lines.some((q) => lines.some((l) => cartLineKey(l) === cartLineKey(q))) ?? false

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Lines; folded away while the bottom sheet is collapsed */}
      <div className="min-h-0 flex-1 divide-y divide-line overflow-y-auto max-lg:group-data-[collapsed=true]/sheet:hidden">
        {quote?.lines.map((line) => {
          const key = cartLineKey(line)
          const cartLine = lines.find((l) => cartLineKey(l) === key)
          // Removed since this quote was made: hide it at once
          if (!cartLine) return null
          return (
          <div key={line.kind === 'product' ? key : line.key} className="flex items-start gap-3 p-3">
            {/* Decorative: the name is next to it */}
            {line.image ? (
              <img src={imageUrl(line.image)} alt="" className="size-12 shrink-0 rounded-control object-cover" />
            ) : (
              <div className="size-12 shrink-0 rounded-control bg-surface-3" />
            )}
            {/* Name + attributes */}
            <div className="flex-1 min-w-0">
              <p className="line-clamp-2 text-sm font-medium leading-snug">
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
              <div className="mt-1 flex items-center gap-1">
                {/* 32px to look at, 44px to tap */}
                <button
                  onClick={() => changeQty(key, -1)}
                  className="group/qty flex size-11 items-center justify-center"
                >
                  <span className="flex size-8 items-center justify-center rounded-full border border-line text-lg text-ink group-hover/qty:bg-surface-2">−</span>
                </button>
                <span className="w-7 text-center text-sm font-medium">
                  {line.kind === 'product' ? cartLine.quantity : line.quantity}
                </span>
                <button
                  onClick={() => changeQty(key, 1)}
                  className="group/qty flex size-11 items-center justify-center"
                >
                  <span className="flex size-8 items-center justify-center rounded-full border border-line text-lg text-ink group-hover/qty:bg-surface-2">+</span>
                </button>
              </div>
            </div>
            {/* Remove, with the line total under it */}
            <div className="flex shrink-0 flex-col items-end">
              <button
                type="button"
                onClick={() => removeLine(key)}
                aria-label={t('sell.removeItem')}
                title={t('sell.removeItem')}
                className="flex size-11 items-center justify-center rounded-control text-coral-600 hover:bg-surface-2"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-5">
                  <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
                </svg>
              </button>
              <span className="text-sm font-semibold text-primary">
                {line.lineNoAddedTax.toFixed(2)}
              </span>
              {line.taxInPrice && (
                <span className="text-xs text-muted">{ar ? '(شامل الضريبة)' : '(incl. tax)'}</span>
              )}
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
              className="btn btn-secondary text-coral-600"
            >
              {ar ? 'إفراغ العربة' : 'Clear cart'}
            </button>
          </div>
        )}
      </div>

      {/* Customer of the sale; none for a walk-in */}
      <div className="shrink-0 border-t border-line px-3 py-1 max-lg:group-data-[collapsed=true]/sheet:hidden">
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
                <bdi className="block truncate font-semibold text-primary">{customer.name}</bdi>
                <bdi dir="ltr" className="block text-xs text-muted">{customer.phone}</bdi>
              </span>
            ) : (
              <span className="truncate font-semibold text-primary">{t('customers.choose')}</span>
            )}
          </button>
          {customer && (
            <button
              type="button"
              onClick={() => setCustomer(undefined)}
              disabled={saleSent}
              aria-label={t('customers.clear')}
              className="btn-icon border-0 text-coral-600 disabled:opacity-40"
            >
              ×
            </button>
          )}
        </div>
        {saleSent && <p role="status" className="text-xs text-coral-600">{t('customers.saleLocked')}</p>}
      </div>

      {/* Discount, with the quote's error (often about the discount) beside it */}
      <div
        className={`shrink-0 border-t border-line px-3 py-1 ${
          quoteError ? '' : 'max-lg:group-data-[collapsed=true]/sheet:hidden'
        }`}
      >
        <div className="flex items-center gap-1 max-lg:group-data-[collapsed=true]/sheet:hidden">
          <button
            type="button"
            onClick={onOpenDiscounts}
            disabled={!catalogMeta || scanPending}
            className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 text-sm disabled:opacity-40"
          >
            <span className="text-ink-soft">{ar ? 'الخصم' : 'Discount'}</span>
            <span className="truncate font-semibold text-primary">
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
              className="btn-icon border-0 text-coral-600"
            >
              ×
            </button>
          )}
        </div>
        {quoteError && (
          <p role="alert" className="py-1 text-sm text-coral-600">{quoteError}</p>
        )}
      </div>

      {/* Totals and checkout. Below lg this is the bottom bar: the total and the button stay visible */}
      <div className="shrink-0 space-y-2 border-t border-line bg-surface p-3">
        {/* Totals; hidden on an error, as the last quote no longer matches the cart */}
        {quote && !quoteLoading && !quoteError && (
          <div className="space-y-2 text-sm max-lg:group-data-[collapsed=true]/sheet:hidden">
            <div className="flex justify-between text-ink-soft">
              <span>{ar ? 'المجموع' : 'Items'}</span>
              <span>{quote.totals.itemsNoAddedTax.toFixed(2)} {currency}</span>
            </div>
            {quote.totals.taxShown > 0 && (
              <div className="flex justify-between text-ink-soft">
                <span>{ar ? 'الضريبة' : 'Tax'}</span>
                <span>+{quote.totals.taxShown.toFixed(2)} {currency}</span>
              </div>
            )}
            {quote.totals.discountNoAddedTax > 0 && (
              <div className="flex justify-between font-medium text-primary-ink">
                <span>{ar ? 'الخصم' : 'Discount'}</span>
                <span>−{quote.totals.discountNoAddedTax.toFixed(2)} {currency}</span>
              </div>
            )}
          </div>
        )}
        <div className="flex flex-col gap-2 max-lg:flex-row max-lg:items-center max-lg:gap-3">
          {quote && !quoteLoading && !quoteError && (
            <div className="flex items-baseline justify-between gap-2 border-t border-line pt-3 text-lg font-bold max-lg:flex-col max-lg:items-start max-lg:justify-center max-lg:gap-0 max-lg:border-t-0 max-lg:pt-0">
              <span>{ar ? 'الإجمالي' : 'Total'}</span>
              <span className="text-xl text-primary lg:text-2xl">{quote.totals.grandTotal.toFixed(2)} {currency}</span>
            </div>
          )}
          {/* Checkout button */}
          <button
            type="button"
            onClick={onCheckout}
            disabled={!quote || quoteLoading || !!quoteError || scanPending}
            className="btn btn-primary btn-lg w-full max-lg:flex-1"
          >
            {ar ? 'الدفع' : 'Checkout'}
          </button>
        </div>
      </div>
    </div>
  )
}
