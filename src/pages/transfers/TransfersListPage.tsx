import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { OrdersHeader } from '../../components/layout/OrdersHeader'
import { useAuth } from '../../context/AuthContext'
import { apiClient } from '../../utils/apiClient'
import { cairoInstant, formatDateTime } from '../../utils/orderFormat'
import type { Pagination, PosTransfer } from '../../types'

type Direction = 'all' | 'in' | 'out'

const PAGE_SIZE = 30
const columns = ['transferNumber', 'direction', 'otherSide', 'units', 'lines', 'status', 'createdAt', 'createdBy']

const inputClass =
  'w-full h-10 px-3 rounded-control border border-line bg-surface text-sm text-ink focus-visible:border-primary'

export function TransfersListPage() {
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const navigate = useNavigate()
  const { session } = useAuth()
  // Administrators pass every permission check
  const canSend =
    !!session?.activeShift && (session.user.isAdmin || session.user.permissions.includes('pos_transfers:create'))
  const nameOf = (x: { name: string; nameAr: string }) => (isAr ? x.nameAr || x.name : x.name)

  const [filters, setFilters] = useState({ direction: 'all' as Direction, from: '', to: '', page: 1 })
  const [transfers, setTransfers] = useState<PosTransfer[]>([])
  const [pagination, setPagination] = useState<Pagination | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    const { direction, from, to, page } = filters
    apiClient
      .get('/transfers', {
        // Undefined params are not sent; without dates the server answers today
        params: {
          direction,
          from: from ? cairoInstant(from, '00:00:00.000') : undefined,
          to: to ? cairoInstant(to, '23:59:59.999') : undefined,
          page,
          limit: PAGE_SIZE,
        },
        signal: controller.signal,
      })
      .then((res) => {
        const data = res.data.data as { transfers: PosTransfer[]; pagination: Pagination }
        setTransfers(data.transfers)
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
  }, [filters, retry, isAr, t])

  const otherSide = (transfer: PosTransfer) => {
    const place = transfer.direction === 'out' ? transfer.to : transfer.direction === 'in' ? transfer.from : null
    return place ? nameOf(place) : '—'
  }

  return (
    <div className="min-h-screen bg-canvas">
      <OrdersHeader title={t('transfers.nav')}>
        {canSend && (
          <button
            type="button"
            onClick={() => navigate('/transfers/new')}
            className="min-h-11 px-4 rounded-control bg-primary text-on-primary font-medium"
          >
            {t('transfers.new')}
          </button>
        )}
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
        <div className="flex flex-wrap items-end gap-3">
          <div role="group" aria-label={t('transfers.direction')} className="flex gap-2">
            {(['all', 'in', 'out'] as const).map((direction) => (
              <button
                key={direction}
                type="button"
                aria-pressed={filters.direction === direction}
                onClick={() => setFilters((prev) => ({ ...prev, direction, page: 1 }))}
                className={`min-h-11 px-4 rounded-control font-medium ${
                  filters.direction === direction ? 'bg-primary-soft text-primary-ink' : 'border border-line text-ink-soft'
                }`}
              >
                {t(`transfers.directions.${direction}`)}
              </button>
            ))}
          </div>
          {(['from', 'to'] as const).map((key) => (
            <label key={key} className="block space-y-1 text-xs text-ink-soft">
              <span className="block">{t(`orders.${key}`)}</span>
              <input
                type="date"
                value={filters[key]}
                onChange={(e) => setFilters((prev) => ({ ...prev, [key]: e.target.value, page: 1 }))}
                className={inputClass}
              />
            </label>
          ))}
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-muted">{t('orders.loading')}</div>
        ) : error ? (
          <div className="flex flex-col items-center gap-4 py-16">
            <p role="alert" className="text-coral-600">{error}</p>
            <button type="button" onClick={() => setRetry((n) => n + 1)} className="px-4 py-2 rounded-control bg-primary text-on-primary">
              {t('server.retry')}
            </button>
          </div>
        ) : transfers.length === 0 ? (
          <p className="py-16 text-center text-muted">{t('transfers.empty')}</p>
        ) : (
          <div className="overflow-x-auto rounded-card bg-surface">
            <table className="w-full whitespace-nowrap text-sm text-ink">
              <thead>
                <tr className="border-b border-line text-xs text-muted">
                  {columns.map((c) => (
                    <th key={c} scope="col" className="p-3 text-start font-medium">{t(`transfers.${c}`)}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {transfers.map((transfer) => (
                  <tr
                    key={transfer._id}
                    onClick={() => navigate(`/transfers/${transfer._id}`)}
                    className="cursor-pointer hover:bg-surface-3"
                  >
                    <td className="p-3">
                      <Link to={`/transfers/${transfer._id}`} onClick={(e) => e.stopPropagation()} className="font-medium text-primary">
                        <bdi dir="ltr">{transfer.transferNumber}</bdi>
                      </Link>
                    </td>
                    <td className="p-3">{transfer.direction ? t(`transfers.directions.${transfer.direction}`) : '—'}</td>
                    <td className="p-3">{otherSide(transfer)}</td>
                    <td className="p-3">{transfer.units}</td>
                    <td className="p-3">{transfer.lines}</td>
                    <td className="p-3">{t(`transfers.statuses.${transfer.status}`, transfer.status)}</td>
                    <td className="p-3"><bdi>{formatDateTime(transfer.createdAt, isAr)}</bdi></td>
                    <td className="p-3">{transfer.createdBy ? nameOf(transfer.createdBy) : '—'}</td>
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
            <span>{t('transfers.pageOf', { page: pagination.page, pages: pagination.pages, total: pagination.total })}</span>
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
    </div>
  )
}
