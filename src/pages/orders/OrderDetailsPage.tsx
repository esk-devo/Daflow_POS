import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ReceiptView } from '../../components/features/sell/ReceiptView'
import { OrdersHeader } from '../../components/layout/OrdersHeader'
import { apiClient } from '../../utils/apiClient'
import { formatDateTime, formatMoney } from '../../utils/orderFormat'
import type { OrderDetails, OrderItem, OrderReturn, PosReceipt } from '../../types'
import '../../styles/print.css'

type ApiError = { response?: { status?: number; data?: { message?: string; messageAr?: string } } }
// What failed, kept as is so the text follows the screen language
type Failure = ApiError['response'] | 'no-answer'

// Consecutive products of one bundle are shown under its name
function groupByBundle(items: OrderItem[]) {
  const groups: { bundle: OrderItem['bundle']; items: OrderItem[] }[] = []
  for (const item of items) {
    const last = groups[groups.length - 1]
    if (item.bundle && last?.bundle?.name === item.bundle.name) last.items.push(item)
    else groups.push({ bundle: item.bundle, items: [item] })
  }
  return groups
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="min-w-0 text-end break-words text-ink">{children}</dd>
    </div>
  )
}

const cardClass = 'space-y-1 rounded-card bg-surface p-4 text-sm'

export function OrderDetailsPage() {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const navigate = useNavigate()
  const nameOf = (x: { name: string; nameAr: string }) => (isAr ? x.nameAr || x.name : x.name)

  const [data, setData] = useState<{ order: OrderDetails; returns: OrderReturn[] } | null>(null)
  const [error, setError] = useState<Failure | null>(null)
  const [retry, setRetry] = useState(0)
  const [receipt, setReceipt] = useState<PosReceipt | null>(null)
  const [receiptLoading, setReceiptLoading] = useState(false)
  const [receiptError, setReceiptError] = useState<Failure | null>(null)

  const failureOf = (err: unknown): Failure => (err as ApiError).response ?? 'no-answer'
  const messageOf = (failure: Failure, fallback: string) => {
    const body = typeof failure === 'object' ? failure.data : undefined
    return (isAr ? body?.messageAr : body?.message) ?? fallback
  }

  useEffect(() => {
    const controller = new AbortController()
    setData(null)
    setError(null)
    setReceipt(null)
    setReceiptError(null)
    apiClient
      .get(`/orders/${id}`, { signal: controller.signal })
      .then((res) => setData(res.data.data))
      .catch((err) => {
        if (!controller.signal.aborted) setError(failureOf(err))
      })
    return () => controller.abort()
  }, [id, retry])

  // Print once the fetched receipt is on the page
  useEffect(() => {
    if (receipt) window.print()
  }, [receipt])

  async function printReceipt() {
    setReceiptLoading(true)
    setReceiptError(null)
    try {
      // Fetched on every print, always for the order on screen
      const res = await apiClient.get(`/sales/${id}/receipt`, { timeout: 15_000 })
      setReceipt(res.data.data.receipt)
    } catch (err) {
      setReceiptError(failureOf(err))
    } finally {
      setReceiptLoading(false)
    }
  }

  const order = data?.order
  const money = (n: number) => <bdi>{formatMoney(n, order?.currency ?? null, isAr)}</bdi>
  const notFound = typeof error === 'object' && error?.status === 404

  return (
    <>
      {/* Hidden on paper, so only the receipt below is printed */}
      <div className="min-h-screen bg-canvas print:hidden">
        <OrdersHeader title={order ? <bdi dir="ltr">{order.orderNumber}</bdi> : t('orders.details')}>
          {order?.canReprint && (
            <button
              type="button"
              onClick={printReceipt}
              disabled={receiptLoading}
              className="min-h-11 px-4 rounded-control bg-primary text-on-primary font-medium disabled:opacity-40"
            >
              {t('orders.printReceipt')}
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('/orders')}
            className="min-h-11 px-4 rounded-control border border-line text-ink-soft font-medium"
          >
            {t('orders.backToList')}
          </button>
        </OrdersHeader>

        <div className="mx-auto max-w-2xl space-y-3 p-3">
          {receiptError && (
            <p role="alert" className="text-sm text-coral-600">{messageOf(receiptError, t('orders.receiptError'))}</p>
          )}

          {error ? (
            <div className="flex flex-col items-center gap-4 py-16">
              <p role="alert" className="text-center text-coral-600">
                {notFound ? t('orders.notFound') : messageOf(error, t('orders.loadError'))}
              </p>
              {!notFound && (
                <button type="button" onClick={() => setRetry((n) => n + 1)} className="px-4 py-2 rounded-control bg-primary text-on-primary">
                  {t('server.retry')}
                </button>
              )}
            </div>
          ) : !data || !order ? (
            <div className="py-16 text-center text-sm text-muted">{t('orders.loading')}</div>
          ) : (
            <>
              <dl className={cardClass}>
                <Row label={t('orders.invoice')}>{order.invoiceNumber ?? '—'}</Row>
                <Row label={t('orders.date')}><bdi>{formatDateTime(order.createdAt, isAr)}</bdi></Row>
                <Row label={t('orders.channel')}>{t(`orders.channels.${order.channel}`)}</Row>
                <Row label={t('orders.status')}>{t(`orders.statuses.${order.status}`, order.status)}</Row>
                <Row label={t('orders.paymentStatus')}>{t(`orders.paymentStatuses.${order.paymentStatus}`, order.paymentStatus)}</Row>
                {order.branch && <Row label={t('orders.branch')}>{nameOf(order.branch)}</Row>}
                {order.register && <Row label={t('orders.register')}>{nameOf(order.register)}</Row>}
                {order.shiftNumber && (
                  <Row label={t('orders.shiftNumber')}><bdi dir="ltr">{order.shiftNumber}</bdi></Row>
                )}
                {order.cashier && <Row label={t('orders.cashier')}>{nameOf(order.cashier)}</Row>}
                {order.customer && (
                  <Row label={t('orders.customer')}>
                    {order.customer.name} <bdi dir="ltr">{order.customer.phone}</bdi>
                  </Row>
                )}
                {order.notes && <Row label={t('orders.notes')}>{order.notes}</Row>}
              </dl>

              <div className="space-y-3 rounded-card bg-surface p-4 text-sm">
                {groupByBundle(order.items).map((group, g) => (
                  <div key={g} className="space-y-2">
                    {group.bundle && <p className="font-medium text-ink">{nameOf(group.bundle)}</p>}
                    {group.items.map((item, i) => {
                      const attributes = item.attributes.map((a) => (isAr ? a.valueAr || a.value : a.value)).join(' / ')
                      return (
                        <div key={i} className={group.bundle ? 'ps-3' : ''}>
                          <p className="text-ink">
                            {nameOf(item)}
                            {attributes && <> (<bdi>{attributes}</bdi>)</>}
                          </p>
                          <p className="flex flex-wrap gap-x-4 text-xs text-muted">
                            <span>{t('orders.quantity')}: {item.quantity}</span>
                            <span>{t('orders.unitPrice')}: {money(item.unitPrice)}</span>
                            <span>{t('orders.unitFinalPrice')}: {money(item.unitFinalPrice)}</span>
                            <span className="font-medium text-ink">{t('orders.lineTotal')}: {money(item.lineTotal)}</span>
                          </p>
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>

              <dl className={cardClass}>
                {(['subtotal', 'productDiscount', 'couponDiscount', 'tax', 'taxAdded', 'shipping', 'paymentFee', 'grandTotal'] as const).map((key) => (
                  <Row key={key} label={t(`orders.totals.${key}`)}>{money(order.totals[key])}</Row>
                ))}
                {order.discount && (
                  <Row label={`${t('orders.discount')} (${nameOf(order.discount)})`}>{money(order.discount.amount)}</Row>
                )}
              </dl>

              <dl className={cardClass}>
                {order.payments.map((p, i) => (
                  <Row key={i} label={nameOf(p)}>{money(p.amount)}</Row>
                ))}
                {order.paymentMethod && <Row label={t('orders.paymentMethod')}>{nameOf(order.paymentMethod)}</Row>}
                {order.cashReceived != null && <Row label={t('orders.cashReceived')}>{money(order.cashReceived)}</Row>}
                {order.change != null && <Row label={t('orders.change')}>{money(order.change)}</Row>}
              </dl>

              {data.returns.length > 0 && (
                <section className={cardClass}>
                  <h2 className="font-medium text-ink">{t('orders.returns')}</h2>
                  <ul className="divide-y divide-line">
                    {data.returns.map((r) => (
                      <li key={r.returnNumber} className="flex flex-wrap justify-between gap-x-3 py-2 text-ink">
                        <bdi dir="ltr">{r.returnNumber}</bdi>
                        <span>{t(`orders.returnStatuses.${r.status}`, r.status)}</span>
                        <span><bdi>{formatDateTime(r.createdAt, isAr)}</bdi></span>
                        <span>{t('orders.items')}: {r.itemsCount}</span>
                        <span>{r.amount != null ? money(r.amount) : '—'}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      </div>

      {receipt &&
        createPortal(
          <div className="hidden print:block">
            <ReceiptView receipt={receipt} />
          </div>,
          document.body,
        )}
    </>
  )
}
