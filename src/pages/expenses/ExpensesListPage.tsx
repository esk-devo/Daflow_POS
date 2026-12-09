import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ExpenseFormDialog } from '../../components/features/expenses/ExpenseFormDialog'
import { OrdersHeader } from '../../components/layout/OrdersHeader'
import { Spinner } from '../../components/ui/Spinner'
import { EmptyState } from '../../components/ui/EmptyState'
import { useAuth } from '../../context/AuthContext'
import { apiClient } from '../../utils/apiClient'
import { customerMoney as savedMoney } from '../../utils/customers'
import { cairoInstant, formatDateTime } from '../../utils/orderFormat'
import type { Pagination, PosExpense } from '../../types'

type Scope = 'shift' | 'branch'

const columns = ['title', 'category', 'amount', 'date', 'recordedBy', 'notes']

const inputClass = 'field'

export function ExpensesListPage() {
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const navigate = useNavigate()
  const { session } = useAuth()
  const hasShift = !!session?.activeShift
  // Administrators pass every permission check
  const canManage = !!session && (session.user.isAdmin || session.user.permissions.includes('pos_expenses:manage'))
  const nameOf = (x: { name: string; nameAr: string }) => (isAr ? x.nameAr || x.name : x.name)

  // Without a shift only the branch can be listed
  const [filters, setFilters] = useState(() => ({
    scope: (hasShift ? 'shift' : 'branch') as Scope,
    from: '',
    to: '',
    page: 1,
  }))
  const [expenses, setExpenses] = useState<PosExpense[]>([])
  const [pagination, setPagination] = useState<Pagination | null>(null)
  const [summary, setSummary] = useState<{ expenses: number; total: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  const [adding, setAdding] = useState(false)
  // The list is read again, so the cashier can check for an unanswered expense
  const closeForm = useCallback(() => {
    setAdding(false)
    setRetry((n) => n + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    const { scope, from, to, page } = filters
    apiClient
      .get('/expenses', {
        // Undefined params are not sent; the branch answers today without dates
        params: {
          scope,
          from: scope === 'branch' && from ? cairoInstant(from, '00:00:00.000') : undefined,
          to: scope === 'branch' && to ? cairoInstant(to, '23:59:59.999') : undefined,
          page,
        },
        signal: controller.signal,
      })
      .then((res) => {
        const data = res.data.data as {
          expenses: PosExpense[]
          pagination: Pagination
          summary: { expenses: number; total: number }
        }
        setExpenses(data.expenses)
        setPagination(data.pagination)
        setSummary(data.summary)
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

  const titleOf = (e: PosExpense) => (isAr ? e.titleAr || e.title : e.title)

  return (
    <div className="min-h-screen bg-canvas">
      <OrdersHeader title={t('expenses.nav')}>
        {hasShift && canManage && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="btn btn-primary"
          >
            {t('expenses.add')}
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
        <div className="flex flex-wrap items-end gap-3">
          <div role="group" aria-label={t('expenses.scope')} className="flex gap-2">
            {(['shift', 'branch'] as const).map((scope) => (
              <button
                key={scope}
                type="button"
                aria-pressed={filters.scope === scope}
                disabled={scope === 'shift' && !hasShift}
                onClick={() => setFilters((prev) => ({ ...prev, scope, page: 1 }))}
                className={`btn disabled:opacity-40 ${
                  filters.scope === scope ? 'bg-primary-soft text-primary-ink' : 'border border-line text-ink-soft'
                }`}
              >
                {t(`expenses.scopes.${scope}`)}
              </button>
            ))}
          </div>
          {filters.scope === 'branch' &&
            (['from', 'to'] as const).map((key) => (
              <label key={key} className="block space-y-1 text-sm text-ink-soft">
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

        {summary && !loading && !error && (
          <p className="flex flex-wrap gap-x-4 text-sm text-ink-soft">
            <span>
              {t('expenses.summary', { n: summary.expenses })} <bdi>{savedMoney(summary.total, isAr)}</bdi>
            </span>
          </p>
        )}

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
        ) : expenses.length === 0 ? (
          <EmptyState title={t('expenses.empty')} />
        ) : (
          <div className="overflow-x-auto card max-md:overflow-visible max-md:border-0 max-md:bg-transparent max-md:shadow-none">
            <table className="data-table">
              <thead>
                <tr className="border-b border-line text-xs text-muted">
                  {columns.map((c) => (
                    <th key={c} scope="col" className="p-3 text-start font-medium">{t(`expenses.${c}`)}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="md:divide-y md:divide-line">
                {expenses.map((e) => (
                  <tr key={e._id} onClick={() => navigate(`/expenses/${e._id}`)} className="cursor-pointer hover:bg-surface-3">
                    <td data-label={t(`expenses.${columns[0]}`)}>
                      <Link to={`/expenses/${e._id}`} onClick={(event) => event.stopPropagation()} className="font-medium text-primary">
                        <bdi>{titleOf(e)}</bdi>
                      </Link>
                    </td>
                    <td data-label={t(`expenses.${columns[1]}`)}>{e.category ? nameOf(e.category) : '—'}</td>
                    <td data-label={t(`expenses.${columns[2]}`)}><bdi>{savedMoney(e.amount, isAr)}</bdi></td>
                    <td data-label={t(`expenses.${columns[3]}`)}><bdi>{formatDateTime(e.expenseDate, isAr)}</bdi></td>
                    <td data-label={t(`expenses.${columns[4]}`)}>{e.recordedBy ? nameOf(e.recordedBy) : '—'}</td>
                    <td data-label={t(`expenses.${columns[5]}`)} className="md:max-w-xs md:truncate">{e.notes || '—'}</td>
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
            <span>{t('expenses.pageOf', { page: pagination.page, pages: pagination.pages, total: pagination.total })}</span>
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

      {adding && <ExpenseFormDialog onSaved={() => setFilters((prev) => ({ ...prev, page: 1 }))} onClose={closeForm} />}
    </div>
  )
}
