import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ReturnReceiptDialog } from '../../components/features/returns/ReturnReceiptDialog'
import { ReturnsTabs } from '../../components/features/returns/ReturnsTabs'
import { OrdersHeader } from '../../components/layout/OrdersHeader'
import { apiClient } from '../../utils/apiClient'
import { cairoInstant, formatDateTime, formatMoney } from '../../utils/orderFormat'
import type { Pagination, PosCurrency, ReturnRow } from '../../types'

const emptyFilters = { from: '', to: '', search: '', page: 1 }
type Filters = typeof emptyFilters

const inputClass =
  'w-full h-10 px-3 rounded-control border border-line bg-surface text-sm text-ink focus-visible:border-primary'

export function ReturnsListPage() {
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const navigate = useNavigate()
  const nameOf = (x: { name: string; nameAr: string }) => (isAr ? x.nameAr || x.name : x.name)

  const [filters, setFilters] = useState<Filters>(emptyFilters)
  // The filters being fetched, 300ms after the last change
  const [applied, setApplied] = useState<Filters>(emptyFilters)
  const [returns, setReturns] = useState<ReturnRow[]>([])
  const [pagination, setPagination] = useState<Pagination | null>(null)
  // Count and total of everything the filters match, not only this page
  const [summary, setSummary] = useState<{ returns: number; total: number } | null>(null)
  const [currency, setCurrency] = useState<PosCurrency | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  const [openId, setOpenId] = useState<string | null>(null)
  const closeReceipt = useCallback(() => setOpenId(null), [])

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
    const { from, to, search, page } = applied
    apiClient
      .get('/returns', {
        // Undefined params are not sent; without dates and search the server answers today
        params: {
          from: from ? cairoInstant(from, '00:00:00.000') : undefined,
          to: to ? cairoInstant(to, '23:59:59.999') : undefined,
          search: search.trim() || undefined,
          page,
        },
        signal: controller.signal,
      })
      .then((res) => {
        const data = res.data.data as {
          returns: ReturnRow[]
          pagination: Pagination
          summary: { returns: number; total: number }
        }
        setSummary(data.summary)
        setReturns(data.returns)
        setPagination(data.pagination)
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
  }, [applied, retry, isAr, t])

  // The list carries no currency; a return receipt does, and needs no open shift
  const firstId = returns[0]?._id
  useEffect(() => {
    if (currency || !firstId) return
    apiClient.get(`/returns/${firstId}/receipt`).then(
      (res) => setCurrency(res.data.data.receipt.currency),
      // The total is then shown without a symbol
      () => {},
    )
  }, [currency, firstId])

  const columns = [
    'returns.returnNumber', 'orders.orderNumber', 'orders.date', 'returns.reason',
    'returns.amount', 'orders.items', 'orders.cashier', 'returns.refunds',
  ]

  return (
    // Hidden on paper, so only the receipt of the dialog (placed in body) is printed
    <div className="min-h-screen bg-canvas print:hidden">
      <OrdersHeader title={t('returns.nav')}>
        <ReturnsTabs />
        {/* The open-shift page sends a cashier with a shift on to the sell screen */}
        <button
          type="button"
          onClick={() => navigate('/shift/open')}
          className="min-h-11 px-4 rounded-control border border-line text-ink-soft font-medium"
        >
          {t('orders.backToSell')}
        </button>
      </OrdersHeader>

      <div className="space-y-3 p-3">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
          <label className="block space-y-1 text-xs text-ink-soft">
            <span className="block">{t('orders.from')}</span>
            <input type="date" value={filters.from} onChange={(e) => setFilter({ from: e.target.value })} className={inputClass} />
          </label>
          <label className="block space-y-1 text-xs text-ink-soft">
            <span className="block">{t('orders.to')}</span>
            <input type="date" value={filters.to} onChange={(e) => setFilter({ to: e.target.value })} className={inputClass} />
          </label>
          <label className="col-span-2 block space-y-1 text-xs text-ink-soft md:col-span-1">
            <span className="block">{t('returns.search')}</span>
            <input type="text" maxLength={60} value={filters.search} onChange={(e) => setFilter({ search: e.target.value })} className={inputClass} />
          </label>
        </div>

        {summary && !loading && !error && (
          <p className="flex flex-wrap gap-x-4 text-sm text-ink-soft">
            <span>{t('returns.nav')}: {summary.returns}</span>
            <span>
              {t('returns.totalRefunded')}: <bdi>{formatMoney(summary.total, currency, isAr)}</bdi>
            </span>
          </p>
        )}

        {loading ? (
          <div className="py-16 text-center text-sm text-muted">{t('orders.loading')}</div>
        ) : error ? (
          <div className="flex flex-col items-center gap-4 py-16">
            <p role="alert" className="text-coral-600">{error}</p>
            <button type="button" onClick={() => setRetry((n) => n + 1)} className="px-4 py-2 rounded-control bg-primary text-on-primary">
              {t('server.retry')}
            </button>
          </div>
        ) : returns.length === 0 ? (
          <p className="py-16 text-center text-muted">{t('returns.empty')}</p>
        ) : (
          <div className="overflow-x-auto rounded-card bg-surface">
            <table className="w-full whitespace-nowrap text-sm text-ink">
              <thead>
                <tr className="border-b border-line text-xs text-muted">
                  {columns.map((c) => (
                    <th key={c} scope="col" className="p-3 text-start font-medium">{t(c)}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {returns.map((r) => (
                  <tr key={r._id} onClick={() => setOpenId(r._id)} className="cursor-pointer hover:bg-surface-3">
                    <td className="p-3">
                      {/* For the keyboard; the click reaches the row */}
                      <button type="button" className="font-medium text-primary">
                        <bdi dir="ltr">{r.returnNumber}</bdi>
                      </button>
                    </td>
                    <td className="p-3"><bdi dir="ltr">{r.orderNumber}</bdi></td>
                    <td className="p-3"><bdi>{formatDateTime(r.createdAt, isAr)}</bdi></td>
                    <td className="p-3">{t(`returns.reasons.${r.reason}`, r.reason)}</td>
                    {/* The list carries no currency */}
                    <td className="p-3">{r.amount.toFixed(2)}</td>
                    <td className="p-3">{r.itemsCount}</td>
                    <td className="p-3">{r.cashier ? nameOf(r.cashier) : '—'}</td>
                    <td className="p-3">{r.refunds.map(nameOf).join(isAr ? '، ' : ', ')}</td>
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
              className="min-h-11 px-4 rounded-control border border-line disabled:opacity-40"
            >
              {t('orders.previous')}
            </button>
            <span>{t('returns.pageOf', { page: pagination.page, pages: pagination.pages, total: pagination.total })}</span>
            <button
              type="button"
              disabled={loading || pagination.page >= pagination.pages}
              onClick={() => setFilters((prev) => ({ ...prev, page: pagination.page + 1 }))}
              className="min-h-11 px-4 rounded-control border border-line disabled:opacity-40"
            >
              {t('orders.next')}
            </button>
          </div>
        )}
      </div>

      {openId && <ReturnReceiptDialog returnId={openId} onClose={closeReceipt} />}
    </div>
  )
}
