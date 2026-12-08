import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { PosReceipt } from '../../../types'

// Always two decimals, so the numbers line up (same as the Z-report)
const money = (n: number) => n.toFixed(2)

function Row({ label, children, className = '' }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`flex justify-between gap-2 ${className}`}>
      <span className="min-w-0 break-words">{label}</span>
      <span className="shrink-0 tabular-nums">{children}</span>
    </div>
  )
}

// 80 mm customer receipt. Prices include tax, so no tax rows are printed (owner, 2026-12-05)
export function ReceiptView({ receipt }: { receipt: PosReceipt }) {
  const { i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const { branch, totals, discount, customer } = receipt
  const currency = isAr ? receipt.currency.symbolAr : receipt.currency.symbol
  const nameOf = (item: { name: string; nameAr: string }) => (isAr ? item.nameAr : item.name)

  // The number stays left-to-right, so a minus sign is not moved in Arabic
  const amount = (n: number) => (
    <>
      <bdi dir="ltr">{money(n)}</bdi> {currency}
    </>
  )

  // Time only, the date has its own row. "nu-latn" keeps the digits 0-9 in Arabic
  const time = new Date(receipt.createdAt).toLocaleTimeString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
    timeStyle: 'short',
    hour12: true,
  })
  const hasCash = receipt.payments.some((p) => p.type === 'cash')

  return (
    // The page itself is always rtl, so the receipt sets its own direction
    <div dir={isAr ? 'rtl' : 'ltr'} className="print-area space-y-3 bg-white text-start text-xs text-black">
      <header className="text-center">
        <h1 className="text-lg font-display font-bold">{nameOf(branch)}</h1>
        {branch.address && <p dir="auto">{branch.address}</p>}
        {branch.phone && <p dir="ltr">{branch.phone}</p>}
      </header>

      <section className="border-t border-dashed border-black pt-2">
        <Row label={isAr ? 'رقم الفاتورة' : 'Invoice number'}>{receipt.invoiceNumber}</Row>
        <Row label={isAr ? 'تاريخ الفاتورة' : 'Invoice date'}>
          <bdi dir="ltr">{receipt.invoiceDate}</bdi>
        </Row>
        <Row label={isAr ? 'الوقت' : 'Time'}><bdi>{time}</bdi></Row>
        <Row label={isAr ? 'نقطة البيع' : 'Register'}>{nameOf(receipt.register)}</Row>
        <Row label={isAr ? 'الكاشير' : 'Cashier'}>{nameOf(receipt.cashier)}</Row>
      </section>

      <section className="space-y-2 border-t border-dashed border-black pt-2">
        {receipt.lines.map((line) => (
          <div key={line.key} className="break-inside-avoid">
            <p className="font-medium">
              {nameOf(line)}
              {line.attributes && <> (<bdi>{line.attributes}</bdi>)</>}
            </p>
            <Row label={<bdi dir="ltr">{line.quantity} × {money(line.unitPriceWithTax)}</bdi>}>
              <span className="flex gap-2">
                {line.lineTotalBeforeDiscount !== line.lineTotal && <s>{money(line.lineTotalBeforeDiscount)}</s>}
                <span>{money(line.lineTotal)}</span>
              </span>
            </Row>
            {line.kind === 'bundle' && line.items && (
              <ul className="ps-3 text-[10px]">
                {line.items.map((item, i) => (
                  <li key={i}>
                    {nameOf(item)}
                    {item.attributes && <> (<bdi>{item.attributes}</bdi>)</>} <bdi dir="ltr">× {item.quantity}</bdi>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </section>

      <section className="border-t border-dashed border-black pt-2">
        <Row label={isAr ? 'الأصناف (شامل الضريبة)' : 'Items (incl. tax)'}>{amount(totals.itemsWithTax)}</Row>
        {discount && (
          <Row label={`${isAr ? 'الخصم' : 'Discount'} (${nameOf(discount)})`}>{amount(-totals.discountWithTax)}</Row>
        )}
        <Row label={isAr ? 'الإجمالي' : 'Total'} className="text-base font-bold">
          {amount(totals.grandTotal)}
        </Row>
      </section>

      <section className="border-t border-dashed border-black pt-2">
        {receipt.payments.map((p, i) => (
          <Row
            key={i}
            label={
              <>
                {nameOf(p)}
                {p.reference && <> (<bdi>{p.reference}</bdi>)</>}
              </>
            }
          >
            {amount(p.amount)}
          </Row>
        ))}
        {hasCash && receipt.cashReceived != null && (
          <Row label={isAr ? 'النقدية المستلمة' : 'Cash received'}>{amount(receipt.cashReceived)}</Row>
        )}
        {hasCash && receipt.change != null && (
          <Row label={isAr ? 'الباقي للعميل' : 'Change'}>{amount(receipt.change)}</Row>
        )}
      </section>

      {customer && (
        <section className="border-t border-dashed border-black pt-2">
          <Row label={isAr ? 'العميل' : 'Customer'}>{customer.name}</Row>
          <Row label={isAr ? 'الهاتف' : 'Phone'}>
            <bdi dir="ltr">{customer.phone}</bdi>
          </Row>
        </section>
      )}
    </div>
  )
}
