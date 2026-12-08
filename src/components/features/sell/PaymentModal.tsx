import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { toSaleBody, useCart } from '../../../context/CartContext'
import { apiClient } from '../../../utils/apiClient'
import type { PosPaymentMethod, PosReceipt } from '../../../types'
import { ReceiptView } from './ReceiptView'
import '../../../styles/print.css'

export interface SaleResult {
  order: unknown
  receipt: PosReceipt
}

interface Props {
  paymentMethods: PosPaymentMethod[]
  onSuccess: (sale: SaleResult) => void
  onClose: () => void
}

interface PaymentRow {
  id: number
  methodId: string
  amount: string
  reference: string
}

const MAX_ROWS = 10
// Without a timeout a lost request would leave the confirm button disabled forever
const SALE_TIMEOUT_MS = 30_000

// Money is compared in whole piastres to avoid floating point errors
const toPiastres = (value: string | number) => Math.round(Number(value) * 100) || 0
const money = (piastres: number) => (piastres / 100).toFixed(2)

const inputClass =
  'w-full h-11 px-3 rounded-control border border-line bg-surface text-ink focus-visible:border-primary'

// Moves focus into the dialog on open and handles Escape
function useDialog(focusRef: RefObject<HTMLButtonElement | null>, onEscape: () => void) {
  useEffect(() => {
    focusRef.current?.focus()
  }, [focusRef])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onEscape()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onEscape])
}

export function PaymentModal({ paymentMethods, onSuccess, onClose }: Props) {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const { lines, discountId, customer, setSaleSent, idempKey, regenerateKey, quote, quoteLoading, quoteError, refreshQuote, catalogMeta } =
    useCart()
  const currency = (ar ? catalogMeta?.currency.symbolAr : catalogMeta?.currency.symbol) ?? ''

  const totalP = toPiastres(quote?.totals.grandTotal ?? 0)
  const nextId = useRef(1)
  const [storedRows, setRows] = useState<PaymentRow[]>(() => {
    const method = paymentMethods.find((m) => m.isDefault) ?? paymentMethods[0]
    return method ? [{ id: 0, methodId: method._id, amount: money(totalP), reference: '' }] : []
  })
  // A single row always pays the full total, even if the quote changes
  const withFullAmount = (list: PaymentRow[]) =>
    list.length === 1 ? [{ ...list[0], amount: money(totalP) }] : list
  const rows = withFullAmount(storedRows)
  // null means "same as the cash amount"
  const [received, setReceived] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const pendingRef = useRef(false)
  const [error, setError] = useState<string | null>(null)

  const closeRef = useRef<HTMLButtonElement>(null)
  // The modal stays open while the sale is being sent
  const close = () => {
    if (!pendingRef.current) onClose()
  }
  useDialog(closeRef, close)

  const methodOf = (row: PaymentRow) => paymentMethods.find((m) => m._id === row.methodId)
  const paidP = rows.reduce((sum, r) => sum + toPiastres(r.amount), 0)
  const remainingP = totalP - paidP
  const hasCash = rows.some((r) => methodOf(r)?.type === 'cash')
  const cashP = rows.reduce((sum, r) => sum + (methodOf(r)?.type === 'cash' ? toPiastres(r.amount) : 0), 0)
  const receivedValue = received ?? money(cashP)
  const receivedP = toPiastres(receivedValue)

  const rowsValid = rows.every((r) => {
    const method = methodOf(r)
    if (!method || toPiastres(r.amount) <= 0) return false
    return !method.requiresReferenceNumber || r.reference.trim() !== ''
  })
  const canConfirm =
    !!quote && !quoteLoading && !quoteError && !pending &&
    rows.length > 0 && rowsValid && paidP === totalP &&
    (!hasCash || receivedP >= cashP)

  const updateRow = (id: number, patch: Partial<PaymentRow>) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)))

  const addRow = () =>
    setRows((prev) => [
      // Keep the amount shown so far when the single row becomes editable
      ...withFullAmount(prev),
      {
        id: nextId.current++,
        methodId: paymentMethods[0]._id,
        amount: money(Math.max(0, remainingP)),
        reference: '',
      },
    ])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!canConfirm || !quote || pendingRef.current) return
    pendingRef.current = true
    setPending(true)
    setError(null)
    // Set before sending, so a reload during the request keeps the lock; a success clears the cart
    setSaleSent(true)
    try {
      const res = await apiClient.post(
        '/sales',
        {
          ...toSaleBody(lines, discountId),
          customerId: customer?._id,
          payments: rows.map((r) => ({
            methodId: r.methodId,
            amount: toPiastres(r.amount) / 100,
            reference: methodOf(r)?.requiresReferenceNumber ? r.reference.trim() : undefined,
          })),
          cashReceived: hasCash ? receivedP / 100 : undefined,
          expectedTotal: quote.totals.grandTotal,
        },
        // The same key is sent on every retry of this cart
        { headers: { 'Idempotency-Key': idempKey }, timeout: SALE_TIMEOUT_MS },
      )
      const { order, receipt } = res.data.data
      onSuccess({ order, receipt })
    } catch (err) {
      const response = (err as { response?: { status?: number; data?: { message?: string; messageAr?: string } } })
        .response
      const messageAr = response?.data?.messageAr
      // A clear refusal: nothing was recorded. No answer or a server error keeps the lock
      if (response?.status && response.status >= 400 && response.status < 500) setSaleSent(false)

      // Prices or cart changed: nothing was charged, so close and quote again
      if (response?.status === 409 && (messageAr?.startsWith('تغيرت الأسعار') || messageAr?.startsWith('تغيرت السلة'))) {
        refreshQuote()
        onClose()
        return
      }

      // The key belongs to another cashier's sale: the next confirm uses a new one
      if (response?.status === 409 && messageAr?.startsWith('هذا المفتاح مستخدم من قبل')) regenerateKey()

      // No answer at all: the sale may be recorded, so retry with the same key
      if (!response) {
        setError(t('payment.unknownResult'))
        return
      }

      setError(
        (ar ? messageAr : response.data?.message) ??
          (ar ? 'تعذّر تأكيد العملية، اضغط تأكيد مرة أخرى' : 'Could not confirm the sale. Press confirm again.'),
      )
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4">
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-title"
        className="flex max-h-[90vh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-shell bg-surface p-6 shadow-pop"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="payment-title" className="text-start text-xl font-display font-bold text-ink">
            {ar ? 'الدفع' : 'Payment'}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            disabled={pending}
            aria-label={ar ? 'إغلاق' : 'Close'}
            className="size-11 shrink-0 rounded-control border border-line text-xl text-ink-soft disabled:opacity-40"
          >
            ×
          </button>
        </div>

        {error && (
          <div role="alert" className="rounded-control bg-coral-50 text-coral-600 text-sm px-4 py-3">
            {error}
          </div>
        )}

        {rows.map((row) => {
          const method = methodOf(row)
          // What this row may still cover, given the other rows
          const dueP = remainingP + toPiastres(row.amount)
          const overpaid = method?.type !== 'cash' && toPiastres(row.amount) > dueP
          return (
            <fieldset key={row.id} disabled={pending} className="space-y-2 rounded-control border border-line p-3">
              <div className="flex items-end gap-2">
                <label className="min-w-0 flex-1 space-y-1 text-sm text-ink-soft">
                  <span className="block">{ar ? 'طريقة الدفع' : 'Method'}</span>
                  <select
                    value={row.methodId}
                    onChange={(e) => updateRow(row.id, { methodId: e.target.value, reference: '' })}
                    className={inputClass}
                  >
                    {paymentMethods.map((m) => (
                      <option key={m._id} value={m._id}>
                        {ar ? m.nameAr : m.name}
                      </option>
                    ))}
                  </select>
                </label>
                {rows.length === 1 ? (
                  <div className="w-32 space-y-1 text-sm text-ink-soft">
                    <span className="block">{ar ? 'المبلغ' : 'Amount'}</span>
                    <span className="flex h-11 items-center text-base font-semibold text-ink">
                      {money(totalP)} {currency}
                    </span>
                  </div>
                ) : (
                  <label className="w-32 space-y-1 text-sm text-ink-soft">
                    <span className="block">{ar ? 'المبلغ' : 'Amount'}</span>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      dir="ltr"
                      inputMode="decimal"
                      value={row.amount}
                      onChange={(e) => updateRow(row.id, { amount: e.target.value })}
                      className={inputClass}
                    />
                  </label>
                )}
                {rows.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
                    aria-label={ar ? 'حذف الدفعة' : 'Remove payment'}
                    className="size-11 shrink-0 rounded-control text-xl text-coral-600"
                  >
                    ×
                  </button>
                )}
              </div>
              {overpaid && (
                <p className="text-xs text-coral-600">
                  {ar ? 'المبلغ أكبر من المستحق' : 'Amount is more than what is due'}
                </p>
              )}
              {method?.requiresReferenceNumber && (
                <label className="block space-y-1 text-sm text-ink-soft">
                  <span className="block">{ar ? 'الرقم المرجعي' : 'Reference'}</span>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={row.reference}
                    onChange={(e) => updateRow(row.id, { reference: e.target.value })}
                    className={inputClass}
                  />
                </label>
              )}
            </fieldset>
          )
        })}

        {rows.length < MAX_ROWS && paymentMethods.length > 0 && (
          <button
            type="button"
            onClick={addRow}
            disabled={pending}
            className="min-h-11 rounded-control bg-primary-soft text-primary-ink font-medium"
          >
            {ar ? 'إضافة طريقة دفع' : 'Add payment'}
          </button>
        )}

        {hasCash && (
          <div className="space-y-1">
            <label className="block space-y-1 text-sm text-ink-soft">
              <span className="block">{ar ? 'النقدية المستلمة' : 'Cash received'}</span>
              <input
                type="number"
                min={cashP / 100}
                step="0.01"
                dir="ltr"
                inputMode="decimal"
                value={receivedValue}
                disabled={pending}
                onChange={(e) => setReceived(e.target.value)}
                className={inputClass}
              />
            </label>
            {receivedP < cashP ? (
              <p className="text-xs text-coral-600">
                {ar ? 'أقل من المبلغ النقدي' : 'Less than the cash amount'}
              </p>
            ) : (
              <p className="text-sm text-ink-soft">
                {ar ? 'الباقي للعميل' : 'Change'}: {money(receivedP - cashP)} {currency}
              </p>
            )}
          </div>
        )}

        <div className="space-y-1 border-t border-line pt-3 text-sm">
          <div className="flex justify-between font-semibold text-base text-ink">
            <span>{ar ? 'الإجمالي' : 'Total'}</span>
            <span>{money(totalP)} {currency}</span>
          </div>
          <div className="flex justify-between text-muted">
            <span>{ar ? 'المدفوع' : 'Paid'}</span>
            <span>{money(paidP)} {currency}</span>
          </div>
          <div className={`flex justify-between ${remainingP === 0 ? 'text-muted' : 'text-coral-600'}`}>
            <span>{ar ? 'المتبقي' : 'Remaining'}</span>
            <span dir="ltr">{money(remainingP)}</span>
          </div>
        </div>

        <button
          type="submit"
          disabled={!canConfirm}
          className="min-h-12 shrink-0 rounded-control bg-primary text-on-primary font-medium disabled:opacity-40"
        >
          {pending ? (ar ? 'جارٍ التأكيد...' : 'Confirming...') : ar ? 'تأكيد' : 'Confirm'}
        </button>
      </form>
    </div>
  )
}

export function SaleSuccessDialog({ sale, onClose }: { sale: SaleResult; onClose: () => void }) {
  const { i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const { receipt } = sale
  const currency = ar ? receipt.currency.symbolAr : receipt.currency.symbol

  const buttonRef = useRef<HTMLButtonElement>(null)
  useDialog(buttonRef, onClose)

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sale-done-title"
        className="w-full max-w-sm space-y-4 rounded-shell bg-surface p-6 text-center shadow-pop"
      >
        <h2 id="sale-done-title" className="text-xl font-display font-bold text-ink">
          {ar ? 'تم البيع' : 'Sale complete'}
        </h2>
        <p className="text-sm text-muted">
          {ar ? 'رقم الفاتورة' : 'Invoice number'}: <span dir="ltr">{receipt.invoiceNumber}</span>
        </p>
        <p className="text-2xl font-bold text-primary">
          {receipt.totals.grandTotal.toFixed(2)} {currency}
        </p>
        {!!receipt.change && (
          <p className="text-base text-ink">
            {ar ? 'الباقي للعميل' : 'Change'}: {receipt.change.toFixed(2)} {currency}
          </p>
        )}
        <button
          type="button"
          onClick={() => window.print()}
          className="w-full min-h-12 rounded-control border border-line text-ink-soft font-medium"
        >
          {ar ? 'طباعة الإيصال' : 'Print receipt'}
        </button>
        <button
          ref={buttonRef}
          type="button"
          onClick={onClose}
          className="w-full min-h-12 rounded-control bg-primary text-on-primary font-medium"
        >
          {ar ? 'عملية بيع جديدة' : 'New sale'}
        </button>
      </div>
      {/* Print only. Placed in body so the fixed dialog does not position or repeat it on paper */}
      {createPortal(
        <div className="hidden print:block">
          <ReceiptView receipt={receipt} />
        </div>,
        document.body,
      )}
    </div>
  )
}
