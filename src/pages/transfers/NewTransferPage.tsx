import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { TransferProductPicker } from '../../components/features/transfers/TransferProductPicker'
import { TransferSuccessDialog } from '../../components/features/transfers/TransferSuccessDialog'
import { OrdersHeader } from '../../components/layout/OrdersHeader'
import { useAuth } from '../../context/AuthContext'
import { makeIdempKey } from '../../context/CartContext'
import { apiClient } from '../../utils/apiClient'
import {
  loadTransferDraft,
  removeTransferDraft,
  saveTransferDraft,
  type TransferDraft,
} from '../../utils/transferStorage'
import type { PosProduct, PosTransfer, TransferPlace } from '../../types'

type Body = { message?: string; messageAr?: string }
type ApiError = { response?: { status?: number; data?: Body } }

// Without a timeout a lost request would leave the send button disabled forever
const TIMEOUT_MS = 30_000

const inputClass =
  'w-full h-11 px-3 rounded-control border border-line bg-surface text-ink focus-visible:border-primary'

const emptyDraft = (userId: string): TransferDraft => ({
  userId,
  destination: null,
  items: [],
  notes: '',
  idempotencyKey: makeIdempKey(),
  sent: false,
})

export function NewTransferPage() {
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const navigate = useNavigate()
  const userId = useAuth().session?.user._id ?? ''
  const nameOf = (x: { name: string; nameAr: string }) => (isAr ? x.nameAr || x.name : x.name)

  // Restores this cashier's draft, with its key and lock
  const [draft, setDraft] = useState<TransferDraft>(() => {
    const stored = loadTransferDraft()
    return stored?.userId === userId ? stored : emptyDraft(userId)
  })
  const [warehouses, setWarehouses] = useState<TransferPlace[]>([])
  const [warehousesError, setWarehousesError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [pending, setPending] = useState(false)
  const pendingRef = useRef(false)
  const [failure, setFailure] = useState<Body | null>(null)
  const [result, setResult] = useState<PosTransfer | null>(null)
  // Each new transfer loads the products again, with their new stock
  const [round, setRound] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setWarehousesError(false)
    apiClient
      .get('/transfers/warehouses', { signal: controller.signal })
      .then((res) => setWarehouses(res.data.data.warehouses))
      .catch(() => {
        if (!controller.signal.aborted) setWarehousesError(true)
      })
    return () => controller.abort()
  }, [retry])

  // Sent without a clear answer: read-only until it is answered or the cashier checked the list
  const locked = draft.sent
  const readOnly = pending || locked
  const { destination } = draft
  const canSend = !pending && !result && !!destination && draft.items.length > 0

  // The chosen destination stays visible even when it is no longer listed
  const options =
    destination && !warehouses.some((w) => w._id === destination._id) ? [destination, ...warehouses] : warehouses

  const store = (next: TransferDraft) => {
    setDraft(next)
    saveTransferDraft(next)
  }
  // New contents are a new transfer, so they get a new key
  const change = (patch: Partial<Pick<TransferDraft, 'destination' | 'items' | 'notes'>>) => {
    if (readOnly) return
    setFailure(null)
    store({ ...draft, ...patch, idempotencyKey: makeIdempKey() })
  }

  // Always a new line: the server merges repeated ones
  const addItem = (product: PosProduct, variationId?: string) => {
    const variation = product.hasVariations ? product.variations.find((v) => v._id === variationId) : undefined
    if (product.hasVariations && !variation) return
    change({
      items: [
        ...draft.items,
        {
          id: Math.max(0, ...draft.items.map((i) => i.id)) + 1,
          productId: product._id,
          variationId: variation?._id,
          name: product.name,
          nameAr: product.nameAr,
          code: variation?.sku || product.code,
          attributes: variation?.attributes.map((a) => a.value).join(' / ') ?? '',
          quantity: '1',
        },
      ],
    })
  }

  // The cashier's own check of the list. The key stays, so sending the same contents again
  // can't move the stock twice
  function unlock() {
    setFailure(null)
    store({ ...draft, sent: false })
  }

  function startNew() {
    setDraft(emptyDraft(userId))
    setFailure(null)
    setResult(null)
    setRound((n) => n + 1)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!canSend || !destination || pendingRef.current) return
    pendingRef.current = true
    setPending(true)
    setFailure(null)
    // Stored before sending, so a reload during the request keeps the lock
    store({ ...draft, sent: true })
    try {
      const res = await apiClient.post(
        '/transfers',
        {
          toWarehouse: destination._id,
          // An undefined variationId is not sent
          items: draft.items.map((i) => ({
            productId: i.productId,
            variationId: i.variationId,
            quantity: Number(i.quantity),
          })),
          notes: draft.notes.trim() || undefined,
        },
        // The same key is sent on every retry of this transfer
        { headers: { 'Idempotency-Key': draft.idempotencyKey }, timeout: TIMEOUT_MS },
      )
      // 201, or 200 when this key had already recorded it
      const transfer = res.data.data.transfer as PosTransfer
      removeTransferDraft()
      setResult(transfer)
    } catch (err) {
      const response = (err as ApiError).response
      setFailure(response?.data ?? {})
      // No answer or a server error: it may be recorded, so keep it as sent
      if (!response?.status || response.status >= 500) return
      // Only a 400 unlocks. Any other refusal keeps the lock as it was before this try: a 403 is
      // checked before the key, so it does not prove an earlier try was not recorded
      const stillLocked = response.status !== 400 && draft.sent
      // The key belongs to another cashier's transfer: the next try uses a new one
      const keyUsed = response.status === 409 && response.data?.messageAr?.startsWith('هذا المفتاح مستخدم من قبل')
      store({
        ...draft,
        sent: stillLocked,
        idempotencyKey: keyUsed ? makeIdempKey() : draft.idempotencyKey,
      })
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }

  const failureText = failure && (isAr ? failure.messageAr : failure.message)

  return (
    <div className="min-h-screen bg-canvas">
      <OrdersHeader title={t('transfers.new')}>
        <button
          type="button"
          disabled={pending}
          onClick={() => navigate('/transfers')}
          className="min-h-11 px-4 rounded-control border border-line text-ink-soft font-medium disabled:opacity-40"
        >
          {t('orders.backToList')}
        </button>
      </OrdersHeader>

      <div className="grid items-start gap-3 p-3 lg:grid-cols-2">
        {/* Outside the form, so Enter in the search never sends the transfer */}
        <TransferProductPicker key={round} disabled={readOnly} onAdd={addItem} />

        <form onSubmit={handleSubmit} className="min-w-0 space-y-3 text-sm">
          <fieldset disabled={readOnly} className="min-w-0 space-y-3 rounded-card bg-surface p-4">
            <label className="block space-y-1 text-ink-soft">
              <span className="block">{t('transfers.destination')}</span>
              <select
                required
                value={destination?._id ?? ''}
                onChange={(e) => change({ destination: options.find((w) => w._id === e.target.value) ?? null })}
                className={inputClass}
              >
                <option value="" disabled>{t('transfers.chooseDestination')}</option>
                {options.map((w) => (
                  <option key={w._id} value={w._id}>
                    {nameOf(w)} ({t(`transfers.types.${w.type}`, w.type)})
                  </option>
                ))}
              </select>
            </label>
            {warehousesError && (
              <div className="flex items-center justify-between gap-3">
                <p role="alert" className="text-coral-600">{t('orders.loadError')}</p>
                <button type="button" onClick={() => setRetry((n) => n + 1)} className="px-4 py-2 rounded-control bg-primary text-on-primary">
                  {t('server.retry')}
                </button>
              </div>
            )}

            {draft.items.length === 0 ? (
              <p className="py-6 text-center text-muted">{t('transfers.noItems')}</p>
            ) : (
              <ul className="divide-y divide-line">
                {draft.items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-ink">
                        {nameOf(item)}
                        {item.attributes && <> (<bdi>{item.attributes}</bdi>)</>}
                      </p>
                      <p className="text-xs text-muted"><bdi dir="ltr">{item.code}</bdi></p>
                    </div>
                    <input
                      type="number"
                      required
                      min={1}
                      step={1}
                      dir="ltr"
                      inputMode="numeric"
                      aria-label={`${t('transfers.quantity')}: ${nameOf(item)}`}
                      value={item.quantity}
                      onChange={(e) =>
                        change({
                          items: draft.items.map((i) => (i.id === item.id ? { ...i, quantity: e.target.value } : i)),
                        })
                      }
                      // Stock moves at once, so only the button sends
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.preventDefault()
                      }}
                      className="h-11 w-24 shrink-0 rounded-control border border-line bg-surface px-3 text-ink focus-visible:border-primary"
                    />
                    <button
                      type="button"
                      onClick={() => change({ items: draft.items.filter((i) => i.id !== item.id) })}
                      aria-label={`${t('transfers.removeItem')}: ${nameOf(item)}`}
                      className="size-11 shrink-0 rounded-control text-xl text-coral-600 disabled:opacity-40"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <label className="block space-y-1 text-ink-soft">
              <span className="block">{t('transfers.notes')}</span>
              <textarea
                rows={2}
                maxLength={500}
                value={draft.notes}
                onChange={(e) => change({ notes: e.target.value })}
                className="w-full rounded-control border border-line bg-surface px-3 py-2 text-ink focus-visible:border-primary"
              />
            </label>
          </fieldset>

          {(failure || locked) && !pending && !result && (
            <div role="alert" className="space-y-1 rounded-control bg-coral-50 px-4 py-3 text-coral-600">
              {locked && <p className="font-medium">{t('transfers.lockedWarning')}</p>}
              {failureText ? <p>{failureText}</p> : !locked && <p>{t('transfers.sendError')}</p>}
            </div>
          )}

          {locked && !pending && !result && (
            <button
              type="button"
              onClick={unlock}
              className="w-full min-h-11 rounded-control border border-line text-ink-soft font-medium"
            >
              {t('transfers.notInList')}
            </button>
          )}

          <button
            type="submit"
            disabled={!canSend}
            className="w-full min-h-12 rounded-control bg-primary text-on-primary font-medium disabled:opacity-40"
          >
            {t(pending ? 'transfers.sending' : 'transfers.send')}
          </button>
        </form>
      </div>

      {result && <TransferSuccessDialog transfer={result} onNew={startNew} onList={() => navigate('/transfers')} />}
    </div>
  )
}
