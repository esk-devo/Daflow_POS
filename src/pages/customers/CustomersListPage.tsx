import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { CustomerFormDialog } from '../../components/features/customers/CustomerFormDialog'
import { OrdersHeader } from '../../components/layout/OrdersHeader'
import { Spinner } from '../../components/ui/Spinner'
import { EmptyState } from '../../components/ui/EmptyState'
import { useAuth } from '../../context/AuthContext'
import { apiClient } from '../../utils/apiClient'
import { canManageCustomers, customerMoney } from '../../utils/customers'
import { formatDateTime } from '../../utils/orderFormat'
import type { Pagination, PosCustomer } from '../../types'

const emptyFilters = { search: '', page: 1 }
type Filters = typeof emptyFilters

const columns = ['name', 'phone', 'type', 'totalOrders', 'totalSpent', 'lastOrderAt', 'state']

export function CustomersListPage() {
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const navigate = useNavigate()
  const { session } = useAuth()

  const [filters, setFilters] = useState<Filters>(emptyFilters)
  // The filters being fetched, 300ms after the last change
  const [applied, setApplied] = useState<Filters>(emptyFilters)
  const [customers, setCustomers] = useState<PosCustomer[]>([])
  const [pagination, setPagination] = useState<Pagination | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  const [adding, setAdding] = useState(false)
  const closeForm = useCallback(() => setAdding(false), [])

  useEffect(() => {
    const timer = setTimeout(() => setApplied(filters), 300)
    return () => clearTimeout(timer)
  }, [filters])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    const { search, page } = applied
    apiClient
      .get('/customers', { params: { search: search.trim() || undefined, page }, signal: controller.signal })
      .then((res) => {
        const data = res.data.data as { customers: PosCustomer[]; pagination: Pagination }
        setCustomers(data.customers)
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

  return (
    <div className="min-h-screen bg-canvas">
      <OrdersHeader title={t('customers.nav')}>
        {canManageCustomers(session) && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="btn btn-primary"
          >
            {t('customers.add')}
          </button>
        )}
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
        <label className="block max-w-sm space-y-1 text-sm text-ink-soft">
          <span className="block">{t('customers.search')}</span>
          <input
            type="text"
            maxLength={60}
            value={filters.search}
            // A new search goes back to the first page
            onChange={(e) => setFilters({ search: e.target.value, page: 1 })}
            className="field"
          />
        </label>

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
        ) : customers.length === 0 ? (
          <EmptyState title={t('customers.empty')} />
        ) : (
          <div className="overflow-x-auto card max-md:overflow-visible max-md:border-0 max-md:bg-transparent max-md:shadow-none">
            <table className="data-table">
              <thead>
                <tr className="border-b border-line text-xs text-muted">
                  {columns.map((c) => (
                    <th key={c} scope="col" className="p-3 text-start font-medium">{t(`customers.${c}`)}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="md:divide-y md:divide-line">
                {customers.map((c) => (
                  <tr key={c._id} onClick={() => navigate(`/customers/${c._id}`)} className="cursor-pointer hover:bg-surface-3">
                    <td data-label={t(`customers.${columns[0]}`)}>
                      <Link to={`/customers/${c._id}`} onClick={(e) => e.stopPropagation()} className="font-medium text-primary">
                        <bdi>{c.name}</bdi>
                      </Link>
                    </td>
                    <td data-label={t(`customers.${columns[1]}`)}><bdi dir="ltr">{c.phone}</bdi></td>
                    <td data-label={t(`customers.${columns[2]}`)}>{t(`customers.types.${c.customerType}`)}</td>
                    <td data-label={t(`customers.${columns[3]}`)}>{c.totalOrders}</td>
                    <td data-label={t(`customers.${columns[4]}`)}><bdi>{customerMoney(c.totalSpent, isAr)}</bdi></td>
                    <td data-label={t(`customers.${columns[5]}`)}>{c.lastOrderAt ? <bdi>{formatDateTime(c.lastOrderAt, isAr)}</bdi> : '—'}</td>
                    <td data-label={t(`customers.${columns[6]}`)}>{t(c.isActive ? 'customers.active' : 'customers.inactive')}</td>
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
            <span>{t('customers.pageOf', { page: pagination.page, pages: pagination.pages, total: pagination.total })}</span>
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

      {adding && (
        <CustomerFormDialog
          // A new customer has no orders yet and sorts last, so open it directly
          onSaved={(c) => navigate(`/customers/${c._id}`)}
          onClose={closeForm}
        />
      )}
    </div>
  )
}
