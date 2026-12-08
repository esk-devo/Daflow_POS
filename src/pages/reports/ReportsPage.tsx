import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { OrdersHeader } from '../../components/layout/OrdersHeader'
import { apiClient } from '../../utils/apiClient'
import { customerMoney as savedMoney } from '../../utils/customers'
import { imageUrl } from '../../utils/imageUrl'
import { cairoInstant, formatDateTime, formatHour } from '../../utils/orderFormat'
import type { ReportSummary } from '../../types'

const inputClass =
  'w-full h-10 px-3 rounded-control border border-line bg-surface text-sm text-ink focus-visible:border-primary'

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
    <section className="space-y-2 rounded-card bg-surface p-4 text-sm">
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
    <section className="min-w-0 rounded-card bg-surface">
      <h2 className="p-3 font-semibold text-ink">{title}</h2>
      {children.length === 0 ? (
        <p className="px-3 pb-4 text-sm text-muted">{t('reports.empty')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-sm text-ink">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                {columns.map((c) => (
                  <th key={c} scope="col" className="p-3 text-start font-medium">{t(`reports.${c}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line [&_td]:p-3">{children}</tbody>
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
          className="min-h-11 px-4 rounded-control border border-line text-ink-soft font-medium"
        >
          {t('orders.backToSell')}
        </button>
      </OrdersHeader>

      <div className="space-y-3 p-3">
        <div className="flex flex-wrap items-end gap-3">
          {(['from', 'to'] as const).map((key) => (
            <label key={key} className="block space-y-1 text-xs text-ink-soft">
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
            className="min-h-10 px-4 rounded-control border border-line text-ink-soft font-medium"
          >
            {t('reports.today')}
          </button>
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
                    <td>{nameOf(m)}</td>
                    <td>{m.count}</td>
                    <td><Money amount={m.amount} /></td>
                  </tr>
                ))}
              </ReportTable>
              <ReportTable title={t('reports.byCashier')} columns={['cashier', 'count', 'total']}>
                {report.byCashier.map((c) => (
                  <tr key={c.cashierId}>
                    <td>{nameOf(c)}</td>
                    <td>{c.count}</td>
                    <td><Money amount={c.total} /></td>
                  </tr>
                ))}
              </ReportTable>
              <ReportTable title={t('reports.topProducts')} columns={['product', 'quantity', 'total']}>
                {report.topProducts.map((p) => {
                  const attributes = p.attributes.map((a) => (isAr ? a.valueAr || a.value : a.value)).join(' / ')
                  return (
                    <tr key={`${p.productId}-${p.variationId}`}>
                      <td>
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
                      <td>{p.quantity}</td>
                      <td><Money amount={p.total} /></td>
                    </tr>
                  )
                })}
              </ReportTable>
              <ReportTable title={t('reports.byHour')} columns={['hour', 'count', 'total']}>
                {report.byHour.map((h) => (
                  <tr key={h.hour}>
                    <td><bdi>{formatHour(h.hour, isAr)}</bdi></td>
                    <td>{h.count}</td>
                    <td><Money amount={h.total} /></td>
                  </tr>
                ))}
              </ReportTable>
            </div>

            <ReportTable title={t('reports.shifts')} columns={shiftColumns}>
              {report.shifts.map((s) => (
                <tr key={s._id}>
                  <td><bdi dir="ltr" className="font-mono">{s.shiftNumber}</bdi></td>
                  <td>{t(`expenses.shiftStatuses.${s.status}`)}</td>
                  <td>{nameOf(s.cashier)}</td>
                  <td>{nameOf(s.register)}</td>
                  <td><bdi>{formatDateTime(s.openedAt, isAr)}</bdi></td>
                  <td>{s.closedAt ? <bdi>{formatDateTime(s.closedAt, isAr)}</bdi> : '—'}</td>
                  <td>{s.ordersCount}</td>
                  <td><Money amount={s.totalSales} /></td>
                  <td><Money amount={s.expectedCash} /></td>
                  <td>{s.actualCash == null ? '—' : <Money amount={s.actualCash} />}</td>
                  {/* Negative: the drawer was short */}
                  <td className={s.difference == null || s.difference === 0 ? '' : s.difference < 0 ? 'text-coral-600' : 'text-mango-700'}>
                    {s.difference == null ? '—' : <Money amount={s.difference} signed />}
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
