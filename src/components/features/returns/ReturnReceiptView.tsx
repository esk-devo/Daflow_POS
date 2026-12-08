import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDateTime } from '../../../utils/orderFormat'
import type { PosReturnReceipt } from '../../../types'
import '../../../styles/print.css'

// Always two decimals, so the numbers line up (same as the sale receipt)
const money = (n: number) => n.toFixed(2)

function Row({ label, children, className = '' }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`flex justify-between gap-2 ${className}`}>
      <span className="min-w-0 break-words">{label}</span>
      <span className="shrink-0 tabular-nums">{children}</span>
    </div>
  )
}

// 80 mm return receipt. Returns have no tax rows
export function ReturnReceiptView({ receipt }: { receipt: PosReturnReceipt }) {
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const { branch, register, cashier, sale } = receipt
  const currency = (isAr ? receipt.currency?.symbolAr : receipt.currency?.symbol) ?? ''
  const nameOf = (x: { name: string; nameAr: string }) => (isAr ? x.nameAr || x.name : x.name)

  const amount = (n: number) => (
    <>
      <bdi dir="ltr">{money(n)}</bdi> {currency}
    </>
  )

  return (
    // The page itself is always rtl, so the receipt sets its own direction
    <div dir={isAr ? 'rtl' : 'ltr'} className="print-area space-y-3 bg-white text-start text-xs text-black">
      <header className="text-center">
        {branch && (
          <>
            <h1 className="text-lg font-display font-bold">{nameOf(branch)}</h1>
            {branch.address && <p dir="auto">{branch.address}</p>}
            {branch.phone && <p dir="ltr">{branch.phone}</p>}
          </>
        )}
        <p className="text-sm font-bold">{isAr ? 'إيصال مرتجع' : 'Return receipt'}</p>
      </header>

      <section className="border-t border-dashed border-black pt-2">
        <Row label={t('returns.returnNumber')}><bdi dir="ltr">{receipt.returnNumber}</bdi></Row>
        <Row label={t('orders.date')}><bdi>{formatDateTime(receipt.createdAt, isAr)}</bdi></Row>
        {register && <Row label={t('orders.register')}>{nameOf(register)}</Row>}
        {cashier && <Row label={t('orders.cashier')}>{nameOf(cashier)}</Row>}
        <Row label={t('orders.orderNumber')}><bdi dir="ltr">{sale.orderNumber}</bdi></Row>
        {sale.invoiceNumber != null && <Row label={t('orders.invoice')}>{sale.invoiceNumber}</Row>}
        {sale.invoiceDate && (
          <Row label={t('returns.invoiceDate')}><bdi dir="ltr">{sale.invoiceDate}</bdi></Row>
        )}
      </section>

      <section className="space-y-2 border-t border-dashed border-black pt-2">
        {receipt.items.map((item, i) => {
          const attributes = item.attributes.map((a) => (isAr ? a.valueAr || a.value : a.value)).join(' / ')
          return (
            <div key={i} className="break-inside-avoid">
              <p className="font-medium">
                {nameOf(item)}
                {attributes && <> (<bdi>{attributes}</bdi>)</>}
              </p>
              <Row label={<bdi dir="ltr">× {item.quantity}</bdi>}>{money(item.amount)}</Row>
            </div>
          )
        })}
      </section>

      <section className="border-t border-dashed border-black pt-2">
        <Row label={t('returns.total')} className="text-base font-bold">{amount(receipt.total)}</Row>
        {receipt.refunds.map((r, i) => (
          <Row
            key={i}
            label={
              <>
                {nameOf(r)}
                {r.reference && <> (<bdi>{r.reference}</bdi>)</>}
              </>
            }
          >
            {amount(r.amount)}
          </Row>
        ))}
      </section>

      <section className="border-t border-dashed border-black pt-2">
        <Row label={t('returns.reason')}>{t(`returns.reasons.${receipt.reason}`)}</Row>
        {receipt.notes && <p dir="auto" className="break-words">{receipt.notes}</p>}
      </section>
    </div>
  )
}
