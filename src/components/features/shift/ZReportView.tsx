import { useTranslation } from 'react-i18next'

export interface ZReport {
  shiftNumber: string
  openedAt: string
  closedAt?: string
  openingBalance: number
  totalCashSales: number
  totalCardSales: number
  totalOtherSales: number
  totalSales: number
  totalOrdersCount: number
  totalDiscounts?: number
  totalTax?: number
  // Absent on reports stored before returns and expenses existed
  totalReturns?: number
  totalCashReturns?: number
  totalCardReturns?: number
  totalOtherReturns?: number
  returnsCount?: number
  netSales?: number
  totalExpenses?: number
  expensesCount?: number
  totalCashIn: number
  totalCashOut: number
  expectedCash: number
  actualCash: number
  difference: number
  varianceStatus: 'matched' | 'overage' | 'shortage'
  firstInvoiceNumber?: number | null
  lastInvoiceNumber?: number | null
  byPaymentMethod?: {
    methodId: string
    name: string
    nameAr: string
    type: string
    count: number
    amount: number
  }[]
}

// Always two decimals, so the numbers line up
function money(n: number | undefined): string {
  return (n ?? 0).toFixed(2)
}

export function ZReportView({ report }: { report: ZReport }) {
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'

  const statusClass =
    report.varianceStatus === 'matched'
      ? 'text-primary-ink bg-primary-soft'
      : report.varianceStatus === 'overage'
        ? 'text-mango-700 bg-mango-50'
        : 'text-coral-600 bg-coral-50'

  const rows = [
    { label: t('zreport.rows.openingBalance'), value: money(report.openingBalance) },
    { label: t('zreport.rows.cashSales'), value: money(report.totalCashSales) },
    { label: t('zreport.rows.cardSales'), value: money(report.totalCardSales) },
    { label: t('zreport.rows.otherSales'), value: money(report.totalOtherSales) },
    { label: t('zreport.rows.totalSales'), value: money(report.totalSales) },
    { label: t('zreport.rows.orders'), value: String(report.totalOrdersCount ?? 0) },
    { label: t('zreport.rows.discounts'), value: money(report.totalDiscounts) },
    { label: t('zreport.rows.tax'), value: money(report.totalTax) },
    { label: t('zreport.rows.returns'), value: money(report.totalReturns) },
    { label: t('zreport.rows.cashReturns'), value: money(report.totalCashReturns) },
    { label: t('zreport.rows.cardReturns'), value: money(report.totalCardReturns) },
    { label: t('zreport.rows.otherReturns'), value: money(report.totalOtherReturns) },
    { label: t('zreport.rows.returnsCount'), value: String(report.returnsCount ?? 0) },
    { label: t('zreport.rows.netSales'), value: money(report.netSales) },
    { label: t('zreport.rows.expenses'), value: money(report.totalExpenses) },
    { label: t('zreport.rows.expensesCount'), value: String(report.expensesCount ?? 0) },
    { label: t('zreport.rows.cashIn'), value: money(report.totalCashIn) },
    { label: t('zreport.rows.cashOut'), value: money(report.totalCashOut) },
    { label: t('zreport.rows.expectedCash'), value: money(report.expectedCash) },
    { label: t('zreport.rows.actualCash'), value: money(report.actualCash) },
    { label: t('zreport.rows.difference'), value: money(report.difference) },
  ]

  const fmtTime = (iso?: string) =>
    iso
      ? new Date(iso).toLocaleString(isAr ? 'ar-EG' : 'en-US', {
          dateStyle: 'short',
          timeStyle: 'short',
          hour12: true,
        })
      : '—'

  return (
    // The print: classes tighten the spacing so the report fits one page; font sizes are unchanged
    <div className="print-area w-full max-w-md mx-auto bg-surface rounded-card p-5 space-y-4 text-ink print:break-inside-avoid print:p-0 print:space-y-1">
      <header className="text-center space-y-1 print:space-y-0">
        <h1 className="text-lg font-display font-bold">{t('zreport.heading')}</h1>
        <div dir="ltr" className="font-mono text-sm">{report.shiftNumber}</div>
        {/* The range reads in the language's direction; each value is isolated */}
        <div dir={isAr ? 'rtl' : 'ltr'} className="text-xs text-muted">
          <bdi>{fmtTime(report.openedAt)}</bdi> — <bdi>{fmtTime(report.closedAt)}</bdi>
        </div>
      </header>

      <dl className="divide-y divide-line text-sm">
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between py-2 print:py-0.5">
            <dt className="text-ink-soft">{row.label}</dt>
            <dd dir="ltr" className="tabular-nums font-medium">{row.value}</dd>
          </div>
        ))}
        {report.firstInvoiceNumber != null && (
          <div className="flex justify-between py-2 print:py-0.5">
            <dt className="text-ink-soft">{t('zreport.rows.invoices')}</dt>
            <dd dir="ltr" className="tabular-nums font-medium">
              {report.firstInvoiceNumber} → {report.lastInvoiceNumber ?? '—'}
            </dd>
          </div>
        )}
      </dl>

      {report.byPaymentMethod && report.byPaymentMethod.length > 0 && (
        <section className="space-y-2 print:space-y-0">
          <h2 className="text-sm font-medium text-ink-soft">{t('zreport.rows.paymentMethods')}</h2>
          {report.byPaymentMethod.map((m) => (
            <div key={m.methodId} className="flex justify-between text-sm">
              <span>{isAr ? m.nameAr : m.name} ({m.count})</span>
              <span dir="ltr" className="tabular-nums">{money(m.amount)}</span>
            </div>
          ))}
        </section>
      )}

      <div className={`rounded-control px-4 py-3 text-center font-semibold print:py-1 ${statusClass}`}>
        {t(`zreport.status.${report.varianceStatus}`)}
      </div>
    </div>
  )
}