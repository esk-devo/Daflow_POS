import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { OrdersHeader } from '../../components/layout/OrdersHeader'
import { apiClient } from '../../utils/apiClient'
import { formatDateTime } from '../../utils/orderFormat'
import type { PosTransfer, TransferItem, TransferPlace } from '../../types'

type ApiError = { response?: { status?: number; data?: { message?: string; messageAr?: string } } }
// What failed, kept as is so the text follows the screen language
type Failure = ApiError['response'] | 'no-answer'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="min-w-0 text-end break-words whitespace-pre-line text-ink">{children}</dd>
    </div>
  )
}

export function TransferDetailsPage() {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const navigate = useNavigate()
  const nameOf = (x: { name: string; nameAr: string }) => (isAr ? x.nameAr || x.name : x.name)

  const [transfer, setTransfer] = useState<PosTransfer | null>(null)
  const [error, setError] = useState<Failure | null>(null)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setTransfer(null)
    setError(null)
    apiClient
      .get(`/transfers/${id}`, { signal: controller.signal })
      .then((res) => setTransfer(res.data.data.transfer))
      .catch((err) => {
        if (!controller.signal.aborted) setError((err as ApiError).response ?? 'no-answer')
      })
    return () => controller.abort()
  }, [id, retry])

  const notFound = typeof error === 'object' && error?.status === 404
  const body = typeof error === 'object' ? error?.data : undefined

  const placeText = (place: TransferPlace | null) =>
    place ? (
      <>
        {nameOf(place)} ({t(`transfers.types.${place.type}`, place.type)}) <bdi dir="ltr">{place.code}</bdi>
      </>
    ) : (
      '—'
    )
  const attributesOf = (item: TransferItem) =>
    item.attributes
      .map((a) => (isAr ? `${a.nameAr || a.name}: ${a.valueAr || a.value}` : `${a.name}: ${a.value}`))
      .join(' / ')

  return (
    <div className="min-h-screen bg-canvas">
      <OrdersHeader title={t('transfers.details')}>
        <button
          type="button"
          onClick={() => navigate('/transfers')}
          className="min-h-11 px-4 rounded-control border border-line text-ink-soft font-medium"
        >
          {t('orders.backToList')}
        </button>
      </OrdersHeader>

      <div className="mx-auto max-w-2xl space-y-3 p-3">
        {error ? (
          <div className="flex flex-col items-center gap-4 py-16">
            <p role="alert" className="text-center text-coral-600">
              {notFound ? t('transfers.notFound') : ((isAr ? body?.messageAr : body?.message) ?? t('orders.loadError'))}
            </p>
            {!notFound && (
              <button type="button" onClick={() => setRetry((n) => n + 1)} className="px-4 py-2 rounded-control bg-primary text-on-primary">
                {t('server.retry')}
              </button>
            )}
          </div>
        ) : !transfer ? (
          <div className="py-16 text-center text-sm text-muted">{t('orders.loading')}</div>
        ) : (
          <>
            <dl className="space-y-1 rounded-card bg-surface p-4 text-sm">
              <Row label={t('transfers.transferNumber')}><bdi dir="ltr">{transfer.transferNumber}</bdi></Row>
              <Row label={t('transfers.direction')}>
                {transfer.direction ? t(`transfers.directions.${transfer.direction}`) : '—'}
              </Row>
              <Row label={t('transfers.fromPlace')}>{placeText(transfer.from)}</Row>
              <Row label={t('transfers.toPlace')}>{placeText(transfer.to)}</Row>
              <Row label={t('transfers.lines')}>{transfer.lines}</Row>
              <Row label={t('transfers.units')}>{transfer.units}</Row>
              <Row label={t('transfers.status')}>{t(`transfers.statuses.${transfer.status}`, transfer.status)}</Row>
              <Row label={t('transfers.source')}>{t(`transfers.sources.${transfer.source}`, transfer.source)}</Row>
              <Row label={t('transfers.createdBy')}>{transfer.createdBy ? nameOf(transfer.createdBy) : '—'}</Row>
              <Row label={t('transfers.transferDate')}><bdi>{formatDateTime(transfer.transferDate, isAr)}</bdi></Row>
              <Row label={t('transfers.createdAt')}><bdi>{formatDateTime(transfer.createdAt, isAr)}</bdi></Row>
              <Row label={t('transfers.notes')}>{transfer.notes || '—'}</Row>
            </dl>

            <ul className="divide-y divide-line rounded-card bg-surface px-4 text-sm">
              {transfer.items.map((item) => {
                const attributes = attributesOf(item)
                // Both names are shown, the screen language first
                const otherName = isAr ? item.name : item.nameAr
                return (
                  <li key={`${item.productId}:${item.variationId ?? ''}`} className="flex justify-between gap-3 py-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-medium text-ink"><bdi>{nameOf(item) || '—'}</bdi></p>
                      {otherName && otherName !== nameOf(item) && (
                        <p className="text-xs text-muted"><bdi>{otherName}</bdi></p>
                      )}
                      {attributes && <p className="text-xs text-ink-soft"><bdi>{attributes}</bdi></p>}
                      <p className="text-xs text-muted">
                        {t('transfers.code')}: <bdi dir="ltr">{item.code || '—'}</bdi>
                      </p>
                    </div>
                    <p className="shrink-0 text-ink">
                      {t('transfers.quantity')}: <span className="font-semibold">{item.quantity}</span>
                    </p>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}
