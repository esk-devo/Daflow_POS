import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { OrdersHeader } from '../../components/layout/OrdersHeader'
import { Spinner } from '../../components/ui/Spinner'
import { EmptyState } from '../../components/ui/EmptyState'
import { apiClient } from '../../utils/apiClient'
import { customerMoney as savedMoney } from '../../utils/customers'
import { imageUrl } from '../../utils/imageUrl'
import { cairoInstant, formatDateTime, formatHour } from '../../utils/orderFormat'
import type { ReportSummary } from '../../types'

const inputClass = 'field'

const shiftColumns = [
  'shiftNumber', 'status', 'cashier', 'register', 'openedAt', 'closedAt',
  'count', 'sales', 'expectedCash', 'actualCash', 'difference',
]

// The left-to-right mark keeps the sign before the digits when the currency symbol is Arabic
function Money({ amount, signed = false }: { amount: number; signed?: boolean }) {
  const isAr = useTranslation().i18n.language === 'ar'
  return (
    <bdi dir={isAr ? 'rtl' : 'ltr'} className="tabular-nums">
      {`‎${signed && amount > 0 ? '+' : ''}${savedMoney(amount, isAr)}`}
    </bdi>
  )
}

function Card({ title, figure, children }: { title: string; figure?: ReactNode; children?: ReactNode }) {
  return (
    <section className="space-y-2 card p-4 text-sm">
      <h2 className="text-ink-soft">{title}</h2>
      {figure && <p className="text-xl font-semibold break-words text-ink">{figure}</p>}
      {children && <dl className="space-y-1">{children}</dl>}
    </section>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="text-ink">{children}</dd>
    </div>
  )
}

// columns are keys of "reports"; children are the rows, one per item
function ReportTable({ title, columns, children }: { title: string; columns: string[]; children: ReactNode[] }) {
  const { t } = useTranslation()
  return (
    <section className="min-w-0 card max-md:border-0 max-md:bg-transparent max-md:shadow-none">
      <h2 className="p-3 font-semibold text-ink max-md:px-1">{title}</h2>
      {children.length === 0 ? (
        <p className="px-3 pb-4 text-sm text-muted">{t('reports.empty')}</p>
      ) : (
        <div className="overflow-x-auto max-md:overflow-visible">
          <table className="data-table">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                {columns.map((c) => (
                  <th key={c} scope="col" className="p-3 text-start font-medium">{t(`reports.${c}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody className="md:divide-y md:divide-line">{children}</tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export function ReportsPage() {
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const navigate = useNavigate()
  const nameOf = (x: { name: string; nameAr: string } | null) => (x && (isAr ? x.nameAr || x.name : x.name)) || '—'

  const [filters, setFilters] = useState({ from: '', to: '' })
  const [report, setReport] = useState<ReportSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    apiClient
      .get('/reports/summary', {
        // Undefined params are not sent; without dates the server answers the business day
        params: {
          from: filters.from ? cairoInstant(filters.from, '00:00:00.000') : undefined,
          to: filters.to ? cairoInstant(filters.to, '23:59:59.999') : undefined,
        },
        signal: controller.signal,
      })
      .then((res) => {
        setReport(res.data.data as ReportSummary)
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

  return (
    <div className="min-h-screen bg-canvas">
      <OrdersHeader title={t('reports.nav')}>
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
          {(['from', 'to'] as const).map((key) => (
            <label key={key} className="block space-y-1 text-sm text-ink-soft">
              <span className="block">{t(`orders.${key}`)}</span>
              <input
                type="date"
                value={filters[key]}
                onChange={(e) => setFilters((prev) => ({ ...prev, [key]: e.target.value }))}
                className={inputClass}
              />
            </label>
          ))}
          <button
            type="button"
            onClick={() => setFilters({ from: '', to: '' })}
            className="btn btn-secondary"
          >
            {t('reports.today')}
          </button>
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
        ) : report && (
          <>
            <p className="text-sm text-ink-soft">
              <bdi>{formatDateTime(report.range.from, isAr)}</bdi> — <bdi>{formatDateTime(report.range.to, isAr)}</bdi>
            </p>

            <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              <Card title={t('reports.sales')} figure={<Money amount={report.sales.total} />}>
                <Row label={t('reports.count')}>{report.sales.count}</Row>
                <Row label={t('reports.average')}><Money amount={report.sales.average} /></Row>
                <Row label={t('reports.tax')}><Money amount={report.sales.tax} /></Row>
                <Row label={t('reports.discounts')}><Money amount={report.sales.discounts} /></Row>
              </Card>
              <Card title={t('reports.returns')} figure={<Money amount={report.returns.total} />}>
                <Row label={t('reports.count')}>{report.returns.count}</Row>
              </Card>
              {/* Sales less returns, rounded by the server */}
              <Card title={t('reports.netSales')} figure={<Money amount={report.netSales} />} />
              <Card title={t('reports.expenses')} figure={<Money amount={report.expenses.total} />}>
                <Row label={t('reports.count')}>{report.expenses.count}</Row>
              </Card>
              <Card title={t('reports.cash')}>
                <Row label={t('reports.cashIn')}><Money amount={report.cash.in} /></Row>
                <Row label={t('reports.cashOut')}><Money amount={report.cash.out} /></Row>
              </Card>
            </div>

            <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
              <ReportTable title={t('reports.byPaymentMethod')} columns={['method', 'count', 'total']}>
                {report.byPaymentMethod.map((m) => (
                  <tr key={m.methodId}>
                    <td data-label={t('reports.method')}>{nameOf(m)}</td>
                    <td data-label={t('reports.count')}>{m.count}</td>
                    <td data-label={t('reports.total')}><Money amount={m.amount} /></td>
                  </tr>
                ))}
              </ReportTable>
              <ReportTable title={t('reports.byCashier')} columns={['cashier', 'count', 'total']}>
                {report.byCashier.map((c) => (
                  <tr key={c.cashierId}>
                    <td data-label={t('reports.cashier')}>{nameOf(c)}</td>
                    <td data-label={t('reports.count')}>{c.count}</td>
                    <td data-label={t('reports.total')}><Money amount={c.total} /></td>
                  </tr>
                ))}
              </ReportTable>
              <ReportTable title={t('reports.topProducts')} columns={['product', 'quantity', 'total']}>
                {report.topProducts.map((p) => {
                  const attributes = p.attributes.map((a) => (isAr ? a.valueAr || a.value : a.value)).join(' / ')
                  return (
                    <tr key={`${p.productId}-${p.variationId}`}>
                      <td data-label={t('reports.product')}>
                        <div className="flex items-center gap-3">
                          {p.image ? (
                            <img src={imageUrl(p.image)} alt="" className="size-10 shrink-0 rounded-control object-cover" />
                          ) : (
                            <div className="size-10 shrink-0 rounded-control bg-surface-3" />
                          )}
                          <div className="min-w-32 whitespace-normal">
                            <div><bdi>{nameOf(p)}</bdi></div>
                            {attributes && <div className="text-xs text-muted"><bdi>{attributes}</bdi></div>}
                          </div>
                        </div>
                      </td>
                      <td data-label={t('reports.quantity')}>{p.quantity}</td>
                      <td data-label={t('reports.total')}><Money amount={p.total} /></td>
                    </tr>
                  )
                })}
              </ReportTable>
              <ReportTable title={t('reports.byHour')} columns={['hour', 'count', 'total']}>
                {report.byHour.map((h) => (
                  <tr key={h.hour}>
                    <td data-label={t('reports.hour')}><bdi>{formatHour(h.hour, isAr)}</bdi></td>
                    <td data-label={t('reports.count')}>{h.count}</td>
                    <td data-label={t('reports.total')}><Money amount={h.total} /></td>
                  </tr>
                ))}
              </ReportTable>
            </div>

            <ReportTable title={t('reports.shifts')} columns={shiftColumns}>
              {report.shifts.map((s) => (
                <tr key={s._id}>
                  <td data-label={t('reports.shiftNumber')}><bdi dir="ltr" className="font-mono">{s.shiftNumber}</bdi></td>
                  <td data-label={t('reports.status')}>{t(`expenses.shiftStatuses.${s.status}`)}</td>
                  <td data-label={t('reports.cashier')}>{nameOf(s.cashier)}</td>
                  <td data-label={t('reports.register')}>{nameOf(s.register)}</td>
                  <td data-label={t('reports.openedAt')}><bdi>{formatDateTime(s.openedAt, isAr)}</bdi></td>
                  <td data-label={t('reports.closedAt')}>{s.closedAt ? <bdi>{formatDateTime(s.closedAt, isAr)}</bdi> : '—'}</td>
                  <td data-label={t('reports.count')}>{s.ordersCount}</td>
                  <td data-label={t('reports.sales')}><Money amount={s.totalSales} /></td>
                  <td data-label={t('reports.expectedCash')}><Money amount={s.expectedCash} /></td>
                  <td data-label={t('reports.actualCash')}>{s.actualCash == null ? '—' : <Money amount={s.actualCash} />}</td>
                  {/* Negative: the drawer was short */}
                  <td data-label={t('reports.difference')} className={s.difference == null || s.difference === 0 ? '' : s.difference < 0 ? 'text-coral-600' : 'text-mango-700'}>
                    {s.difference == null ? '—' : <Money amount={s.difference} signed />}
                    {s.difference != null && s.difference !== 0 && (
                      <span className="ms-2 text-xs font-medium">
                        {t(s.difference < 0 ? 'zreport.status.shortage' : 'zreport.status.overage')}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </ReportTable>
          </>
        )}
      </div>
    </div>
  )
}
