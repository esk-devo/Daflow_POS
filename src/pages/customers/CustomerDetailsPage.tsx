import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { CustomerDeleteDialog } from '../../components/features/customers/CustomerDeleteDialog'
import { CustomerFormDialog } from '../../components/features/customers/CustomerFormDialog'
import { OrdersHeader } from '../../components/layout/OrdersHeader'
import { useAuth } from '../../context/AuthContext'
import { apiClient } from '../../utils/apiClient'
import { canManageCustomers, customerMoney } from '../../utils/customers'
import { imageUrl } from '../../utils/imageUrl'
import { formatDateTime } from '../../utils/orderFormat'
import type { CustomerOrder, PosCustomer } from '../../types'

type ApiError = { response?: { status?: number; data?: { message?: string; messageAr?: string } } }
// What failed, kept as is so the text follows the screen language
type Failure = ApiError['response'] | 'no-answer'

const orderColumns = ['orderNumber', 'date', 'total', 'refunded', 'invoice', 'status', 'paymentStatus']

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="min-w-0 text-end break-words whitespace-pre-line text-ink">{children}</dd>
    </div>
  )
}

export function CustomerDetailsPage() {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const navigate = useNavigate()
  const { session } = useAuth()

  const [data, setData] = useState<{ customer: PosCustomer; orders: CustomerOrder[] } | null>(null)
  const [error, setError] = useState<Failure | null>(null)
  const [retry, setRetry] = useState(0)
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)
  const closeDialog = useCallback(() => setDialog(null), [])

  useEffect(() => {
    const controller = new AbortController()
    setData(null)
    setError(null)
    apiClient
      .get(`/customers/${id}`, { signal: controller.signal })
      .then((res) => setData(res.data.data))
      .catch((err) => {
        if (!controller.signal.aborted) setError((err as ApiError).response ?? 'no-answer')
      })
    return () => controller.abort()
  }, [id, retry])

  const customer = data?.customer
  const notFound = typeof error === 'object' && error?.status === 404
  const body = typeof error === 'object' ? error?.data : undefined
  const money = (n: number) => <bdi>{customerMoney(n, isAr)}</bdi>
  const ltr = (value: string) => (value ? <bdi dir="ltr">{value}</bdi> : '—')

  return (
    <div className="min-h-screen bg-canvas">
      <OrdersHeader title={customer ? <bdi>{customer.name}</bdi> : t('customers.details')}>
        {customer && canManageCustomers(session) && (
          <>
            <button
              type="button"
              onClick={() => setDialog('edit')}
              className="btn btn-primary"
            >
              {t('customers.edit')}
            </button>
            <button
              type="button"
              onClick={() => setDialog('delete')}
              className="btn btn-secondary text-coral-600"
            >
              {t('customers.delete')}
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => navigate('/customers')}
          className="btn btn-secondary"
        >
          {t('orders.backToList')}
        </button>
      </OrdersHeader>

      <div className="mx-auto max-w-3xl space-y-3 p-3">
        {error ? (
          <div className="flex flex-col items-center gap-4 py-16">
            <p role="alert" className="text-center text-coral-600">
              {notFound ? t('customers.notFound') : ((isAr ? body?.messageAr : body?.message) ?? t('orders.loadError'))}
            </p>
            {!notFound && (
              <button type="button" onClick={() => setRetry((n) => n + 1)} className="btn btn-primary">
                {t('server.retry')}
              </button>
            )}
          </div>
        ) : !data || !customer ? (
          <div className="py-16 text-center text-sm text-muted">{t('orders.loading')}</div>
        ) : (
          <>
            <div className="space-y-3 card p-4 text-sm">
              {customer.avatar && (
                <img src={imageUrl(customer.avatar)} alt="" className="size-24 rounded-card object-cover" />
              )}
              <dl className="space-y-1">
                <Row label={t('customers.name')}><bdi>{customer.name}</bdi></Row>
                <Row label={t('customers.phone')}>{ltr(customer.phone)}</Row>
                <Row label={t('customers.secondaryPhone')}>{ltr(customer.secondaryPhone)}</Row>
                <Row label={t('customers.email')}>{ltr(customer.email)}</Row>
                <Row label={t('customers.type')}>{t(`customers.types.${customer.customerType}`)}</Row>
                <Row label={t('customers.companyName')}>{customer.companyName || '—'}</Row>
                <Row label={t('customers.taxNumber')}>{ltr(customer.taxNumber)}</Row>
                <Row label={t('customers.group')}>{customer.group || '—'}</Row>
                <Row label={t('customers.notes')}>{customer.notes || '—'}</Row>
                <Row label={t('customers.state')}>{t(customer.isActive ? 'customers.active' : 'customers.inactive')}</Row>
                <Row label={t('customers.hasAccount')}>{t(customer.hasAccount ? 'customers.yes' : 'customers.no')}</Row>
                <Row label={t('customers.source')}>{t(`customers.sources.${customer.source}`, customer.source)}</Row>
                <Row label={t('customers.totalOrders')}>{customer.totalOrders}</Row>
                <Row label={t('customers.totalSpent')}>{money(customer.totalSpent)}</Row>
                <Row label={t('customers.lastOrderAt')}>
                  {customer.lastOrderAt ? <bdi>{formatDateTime(customer.lastOrderAt, isAr)}</bdi> : '—'}
                </Row>
                <Row label={t('customers.lastOrderNumber')}>{ltr(customer.lastOrderNumber ?? '')}</Row>
                <Row label={t('customers.createdAt')}><bdi>{formatDateTime(customer.createdAt, isAr)}</bdi></Row>
              </dl>
            </div>

            <h2 className="font-semibold text-ink">{t('customers.orders')}</h2>
            {data.orders.length === 0 ? (
              <p className="py-8 text-center text-muted">{t('orders.empty')}</p>
            ) : (
              <div className="overflow-x-auto card max-md:overflow-visible max-md:border-0 max-md:bg-transparent max-md:shadow-none">
                <table className="data-table">
                  <thead>
                    <tr className="border-b border-line text-xs text-muted">
                      {orderColumns.map((c) => (
                        <th key={c} scope="col" className="p-3 text-start font-medium">{t(`orders.${c}`)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="md:divide-y md:divide-line">
                    {data.orders.map((o) => (
                      // Only orders this cashier may open are links
                      <tr
                        key={o._id}
                        onClick={o.canOpen ? () => navigate(`/orders/${o._id}`) : undefined}
                        className={o.canOpen ? 'cursor-pointer hover:bg-surface-3' : undefined}
                      >
                        <td data-label={t(`orders.${orderColumns[0]}`)}>
                          {o.canOpen ? (
                            <Link to={`/orders/${o._id}`} onClick={(e) => e.stopPropagation()} className="font-medium text-primary">
                              <bdi dir="ltr">{o.orderNumber}</bdi>
                            </Link>
                          ) : (
                            <bdi dir="ltr">{o.orderNumber}</bdi>
                          )}
                        </td>
                        <td data-label={t(`orders.${orderColumns[1]}`)}><bdi>{formatDateTime(o.createdAt, isAr)}</bdi></td>
                        <td data-label={t(`orders.${orderColumns[2]}`)}>{money(o.grandTotal)}</td>
                        <td data-label={t(`orders.${orderColumns[3]}`)}>{money(o.refundedAmount)}</td>
                        <td data-label={t(`orders.${orderColumns[4]}`)}>{o.invoiceNumber ?? '—'}</td>
                        <td data-label={t(`orders.${orderColumns[5]}`)}>{t(`orders.statuses.${o.status}`, o.status)}</td>
                        <td data-label={t(`orders.${orderColumns[6]}`)}>{t(`orders.paymentStatuses.${o.paymentStatus}`, o.paymentStatus)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      {customer && dialog === 'edit' && (
        <CustomerFormDialog
          customer={customer}
          onSaved={() => setRetry((n) => n + 1)}
          onClose={closeDialog}
        />
      )}
      {customer && dialog === 'delete' && (
        <CustomerDeleteDialog
          customer={customer}
          onDeleted={() => navigate('/customers', { replace: true })}
          onClose={closeDialog}
        />
      )}
    </div>
  )
}
