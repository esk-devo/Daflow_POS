import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { OrdersHeader } from '../../components/layout/OrdersHeader'
import { Spinner } from '../../components/ui/Spinner'
import { EmptyState } from '../../components/ui/EmptyState'
import { useAuth } from '../../context/AuthContext'
import { apiClient } from '../../utils/apiClient'
import { cairoInstant, formatDateTime, formatMoney } from '../../utils/orderFormat'
import type { NamedRef, OrderRow, Pagination } from '../../types'

const emptyFilters = { from: '', to: '', invoice: '', search: '', cashier: '', channel: '', page: 1 }
type Filters = typeof emptyFilters

const inputClass = 'field'

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1 text-sm text-ink-soft">
      <span className="block">{label}</span>
      {children}
    </label>
  )
}

export function OrdersListPage() {
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const navigate = useNavigate()
  const { session } = useAuth()
  // Administrators pass every permission check
  const readAll = !!session && (session.user.isAdmin || session.user.permissions.includes('pos_orders:read_all'))
  const nameOf = (x: { name: string; nameAr: string }) => (isAr ? x.nameAr || x.name : x.name)

  const [filters, setFilters] = useState<Filters>(emptyFilters)
  // The filters being fetched, 300ms after the last change
  const [applied, setApplied] = useState<Filters>(emptyFilters)
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [pagination, setPagination] = useState<Pagination | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  // No endpoint lists cashiers, so the filter offers those seen in the results
  const [cashiers, setCashiers] = useState<Record<string, NamedRef>>({})

  // Any filter change goes back to the first page
  const setFilter = (patch: Partial<Filters>) => setFilters((prev) => ({ ...prev, page: 1, ...patch }))

  useEffect(() => {
    const timer = setTimeout(() => setApplied(filters), 300)
    return () => clearTimeout(timer)
  }, [filters])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    const { from, to, invoice, search, cashier, channel, page } = applied
    apiClient
      .get(readAll ? '/orders/all' : '/orders', {
        // Undefined params are not sent; without dates, invoice and search the server answers today
        params: {
          from: from ? cairoInstant(from, '00:00:00.000') : undefined,
          to: to ? cairoInstant(to, '23:59:59.999') : undefined,
          invoice: /^[1-9]\d*$/.test(invoice) ? invoice : undefined,
          search: search.trim() || undefined,
          cashier: cashier || undefined,
          channel: (readAll && channel) || undefined,
          page,
        },
        signal: controller.signal,
      })
      .then((res) => {
        const data = res.data.data as { orders: OrderRow[]; pagination: Pagination }
        setOrders(data.orders)
        setPagination(data.pagination)
        setCashiers((prev) => {
          const next = { ...prev }
          for (const o of data.orders) if (o.cashier) next[o.cashier._id] = o.cashier
          return next
        })
        setLoading(false)
      })
      .catch((err) => {
        // A newer request replaced this one
        if (controller.signal.aborted) return
        const data = (err as { response?: { data?: { message?: string; messageAr?: string } } }).response?.data
        setError((isAr ? data?.messageAr : data?.message) ?? t('orders.loadError'))
        setLoading(false)
      })
    return () => controller.abort()
  }, [applied, readAll, retry, isAr, t])

  const columns = [
    'orderNumber', 'invoice', 'date', 'customer', 'items', 'total', 'status', 'paymentStatus',
    ...(readAll ? ['cashier', 'branch'] : []),
  ]

  return (
    <div className="min-h-screen bg-canvas">
      <OrdersHeader title={t('orders.nav')}>
        {/* The open-shift page sends a cashier with a shift on to the sell screen */}
        <button
          type="button"
          onClick={() => navigate('/shift/open')}
          className="btn btn-secondary"
        >
          {t('orders.backToSell')}
        </button>
      </OrdersHeader>

      <div className="space-y-3 p-3 md:p-4">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Field label={t('orders.from')}>
            <input type="date" value={filters.from} onChange={(e) => setFilter({ from: e.target.value })} className={inputClass} />
          </Field>
          <Field label={t('orders.to')}>
            <input type="date" value={filters.to} onChange={(e) => setFilter({ to: e.target.value })} className={inputClass} />
          </Field>
          <Field label={t('orders.invoice')}>
            <input type="number" min={1} step={1} value={filters.invoice} onChange={(e) => setFilter({ invoice: e.target.value })} className={inputClass} />
          </Field>
          <Field label={t('orders.search')}>
            <input type="text" maxLength={60} value={filters.search} onChange={(e) => setFilter({ search: e.target.value })} className={inputClass} />
          </Field>
          <Field label={t('orders.cashier')}>
            <select value={filters.cashier} onChange={(e) => setFilter({ cashier: e.target.value })} className={inputClass}>
              <option value="">{t('orders.all')}</option>
              {Object.values(cashiers).map((c) => (
                <option key={c._id} value={c._id}>{nameOf(c)}</option>
              ))}
            </select>
          </Field>
          {readAll && (
            <Field label={t('orders.channel')}>
              <select value={filters.channel} onChange={(e) => setFilter({ channel: e.target.value })} className={inputClass}>
                <option value="">{t('orders.all')}</option>
                <option value="pos">{t('orders.channels.pos')}</option>
                <option value="online">{t('orders.channels.online')}</option>
              </select>
            </Field>
          )}
        </div>

        {loading ? (
          <div className="py-16">
            <Spinner label={t('orders.loading')} />
          </div>
        ) : error ? (
          <EmptyState
            tone="error"
            title={error}
            action={
              <button type="button" onClick={() => setRetry((n) => n + 1)} className="btn btn-primary">
                {t('server.retry')}
              </button>
            }
          />
        ) : orders.length === 0 ? (
          <EmptyState title={t('orders.empty')} />
        ) : (
          <div className="overflow-x-auto card max-md:overflow-visible max-md:border-0 max-md:bg-transparent max-md:shadow-none">
            <table className="data-table">
              <thead>
                <tr className="border-b border-line text-xs text-muted">
                  {columns.map((c) => (
                    <th key={c} scope="col" className="p-3 text-start font-medium">{t(`orders.${c}`)}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="md:divide-y md:divide-line">
                {orders.map((o) => (
                  <tr key={o._id} onClick={() => navigate(`/orders/${o._id}`)} className="cursor-pointer hover:bg-surface-3">
                    <td data-label={t(`orders.${columns[0]}`)}>
                      <Link to={`/orders/${o._id}`} onClick={(e) => e.stopPropagation()} className="font-medium text-primary">
                        <bdi dir="ltr">{o.orderNumber}</bdi>
                      </Link>
                    </td>
                    <td data-label={t(`orders.${columns[1]}`)}>{o.invoiceNumber ?? '—'}</td>
                    <td data-label={t(`orders.${columns[2]}`)}><bdi>{formatDateTime(o.createdAt, isAr)}</bdi></td>
                    <td data-label={t(`orders.${columns[3]}`)}>{o.customer?.name ?? '—'}</td>
                    <td data-label={t(`orders.${columns[4]}`)}>{o.itemsCount}</td>
                    <td data-label={t(`orders.${columns[5]}`)}>
                      <bdi>{formatMoney(o.grandTotal, o.currency, isAr)}</bdi>
                      {o.refundedAmount > 0 && (
                        <span className="block text-xs text-coral-600">
                          {t('orders.refunded')}: <bdi>{formatMoney(o.refundedAmount, o.currency, isAr)}</bdi>
                        </span>
                      )}
                    </td>
                    <td data-label={t(`orders.${columns[6]}`)}>{t(`orders.statuses.${o.status}`, o.status)}</td>
                    <td data-label={t(`orders.${columns[7]}`)}>{t(`orders.paymentStatuses.${o.paymentStatus}`, o.paymentStatus)}</td>
                    {readAll && <td data-label={t(`orders.${columns[8]}`)}>{o.cashier ? nameOf(o.cashier) : '—'}</td>}
                    {readAll && <td data-label={t(`orders.${columns[9]}`)}>{o.branch ? nameOf(o.branch) : '—'}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination && !error && (
          <div className="flex items-center justify-center gap-3 text-sm text-ink-soft">
            <button
              type="button"
              disabled={loading || pagination.page <= 1}
              onClick={() => setFilters((prev) => ({ ...prev, page: pagination.page - 1 }))}
              className="btn btn-secondary"
            >
              {t('orders.previous')}
            </button>
            <span>{t('orders.pageOf', { page: pagination.page, pages: pagination.pages, total: pagination.total })}</span>
            <button
              type="button"
              disabled={loading || pagination.page >= pagination.pages}
              onClick={() => setFilters((prev) => ({ ...prev, page: pagination.page + 1 }))}
              className="btn btn-secondary"
            >
              {t('orders.next')}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
