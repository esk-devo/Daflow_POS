import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { LockedReturnNotice } from '../../components/features/returns/LockedReturnNotice'
import { ReturnSuccessDialog } from '../../components/features/returns/ReturnSuccessDialog'
import { OrdersHeader } from '../../components/layout/OrdersHeader'
import { useAuth } from '../../context/AuthContext'
import { makeIdempKey } from '../../context/CartContext'
import { apiClient } from '../../utils/apiClient'
import { imageUrl } from '../../utils/imageUrl'
import { formatDateTime, formatMoney } from '../../utils/orderFormat'
import { rowRefund, toReturnItems, toReturnRows, type ReturnRowModel } from '../../utils/returnRows'
import {
  loadReturnDraft,
  lockedElsewhere,
  onReturnDraftChange,
  releaseReturnDraft,
  saveReturnDraft,
  toSnapshot,
  type RefundRow,
  type ReturnDraft,
  type SaleSnapshot,
} from '../../utils/returnStorage'
import type { PosPaymentMethod, ReturnLine, ReturnLookup, ReturnReason, ReturnResult } from '../../types'

type ApiError = { response?: { status?: number; data?: { message?: string; messageAr?: string } } }
// What failed, kept as is so the text follows the screen language
type Failure = ApiError['response'] | 'no-answer'

const REASONS: ReturnReason[] = ['damaged', 'wrong_item', 'not_as_described', 'size_fit', 'changed_mind', 'other']
const MAX_REFUNDS = 10
// Without a timeout a lost request would leave the confirm button disabled forever
const RETURN_TIMEOUT_MS = 30_000

// Money is compared in whole piastres to avoid floating point errors
const toPiastres = (value: string | number) => Math.round(Number(value) * 100) || 0
const money = (piastres: number) => (piastres / 100).toFixed(2)

const inputClass =
  'w-full h-11 px-3 rounded-control border border-line bg-surface text-ink focus-visible:border-primary'
const cardClass = 'space-y-3 rounded-card bg-surface p-4 text-sm'
const headerButtonClass =
  'min-h-11 px-4 rounded-control border border-line text-ink-soft font-medium disabled:opacity-40'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="min-w-0 text-end break-words text-ink">{children}</dd>
    </div>
  )
}

// The sale as it was when the return was sent, next to how it is now
function Comparison({ before, lookup }: { before: SaleSnapshot; lookup: ReturnLookup }) {
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const now = toSnapshot(lookup)
  const price = (amount: number) => <bdi>{formatMoney(amount, lookup.sale.currency, isAr)}</bdi>
  const lineName = (itemId: string) => {
    const line = lookup.lines.find((l) => l.itemId === itemId)
    if (!line) return '—'
    const attributes = line.attributes.map((a) => (isAr ? a.valueAr || a.value : a.value)).join(' / ')
    const name = isAr ? line.nameAr || line.name : line.name
    return attributes ? `${name} (${attributes})` : name
  }
  return (
    <table className="w-full rounded-card bg-surface text-sm text-ink">
      <thead>
        <tr className="text-xs text-muted">
          <td />
          <th scope="col" className="p-2 text-start font-medium">{t('returns.before')}</th>
          <th scope="col" className="p-2 text-start font-medium">{t('returns.now')}</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        <tr>
          <th scope="row" className="p-2 text-start font-medium">{t('orders.refunded')}</th>
          <td className="p-2">{price(before.refundedAmount)}</td>
          <td className="p-2">{price(now.refundedAmount)}</td>
        </tr>
        {Object.entries(before.returnable).map(([itemId, quantity]) => (
          <tr key={itemId}>
            <th scope="row" className="p-2 text-start font-normal">
              {t('returns.returnable')}: <bdi>{lineName(itemId)}</bdi>
            </th>
            <td className="p-2">{quantity}</td>
            <td className="p-2">{now.returnable[itemId] ?? '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

// Compares this sale's locked return with a new lookup. Any change since it was sent clears the lock
function checkLocked(orderId: string | undefined, lookup: ReturnLookup) {
  const stored = loadReturnDraft()
  if (!stored?.sent || stored.orderId !== orderId) return { unanswered: false }
  const { before } = stored
  const now = toSnapshot(lookup)
  const changed =
    !!before &&
    (toPiastres(before.refundedAmount) !== toPiastres(now.refundedAmount) ||
      Object.entries(before.returnable).some(([itemId, quantity]) => now.returnable[itemId] !== quantity))
  // The lock and its key go
  if (changed) releaseReturnDraft(stored)
  return { unanswered: !changed, recorded: changed ? before : undefined }
}

// Fetches the sale and the refund methods, then shows the form
export function ReturnFormPage() {
  const { orderId } = useParams()
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const navigate = useNavigate()

  const [data, setData] = useState<{
    lookup: ReturnLookup
    methods: PosPaymentMethod[]
    unanswered: boolean
    // Set when the sale changed since the unanswered return was sent
    recorded?: SaleSnapshot
    // The refused resend that led to this reading, still to be shown
    refusal?: ApiError['response']
  } | null>(null)
  const [error, setError] = useState<Failure | null>(null)
  const [retry, setRetry] = useState(0)
  const [pending, setPending] = useState(false)
  // Reached without the lookup page (back button, address bar), so checked here too
  const userId = useAuth().session?.user._id
  // The sale whose lock made the storage refuse a write of this form
  const [refused, setRefused] = useState<string | null>(null)
  // A finished return keeps its receipt on screen, whatever other tabs do
  const [done, setDone] = useState(false)
  // Only counts renders, so the stored lock is read again after another tab changes it
  const [, setSync] = useState(0)
  const lockedOrderId = done ? null : refused && refused !== orderId ? refused : lockedElsewhere(userId, orderId)
  const lockedHere = lockedElsewhere(userId, undefined) === orderId
  const cleared = () => {
    setRefused(null)
    setRetry((n) => n + 1)
  }

  // Another tab stored or cleared a lock
  useEffect(
    () =>
      onReturnDraftChange(() => {
        setRefused(null)
        // Unlocked elsewhere while this tab showed the notice: the sale is read again
        if (lockedOrderId && !lockedElsewhere(userId, orderId)) setRetry((n) => n + 1)
        else setSync((n) => n + 1)
      }),
  )

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    setData(null)
    setError(null)
    setRefused(null)
    setDone(false)
    Promise.all([
      apiClient.get('/returns/lookup', { params: { orderId }, signal }),
      apiClient.get('/catalog', { signal }),
    ])
      .then(([sale, catalog]) => {
        const lookup = sale.data.data as ReturnLookup
        const { unanswered, recorded } = checkLocked(orderId, lookup)
        setData({
          lookup,
          methods: catalog.data.data.paymentMethods,
          // Read once, so the form stays up after the resend is answered
          unanswered,
          recorded,
        })
      })
      .catch((err) => {
        if (!signal.aborted) setError((err as ApiError).response ?? 'no-answer')
      })
    return () => controller.abort()
  }, [orderId, retry])

  // Reads the sale again under a locked form, without taking the form down
  const recheck = async (refusal: ApiError['response']) => {
    const res = await apiClient.get('/returns/lookup', { params: { orderId }, timeout: 15_000 })
    const lookup = res.data.data as ReturnLookup
    const { unanswered, recorded } = checkLocked(orderId, lookup)
    if (!unanswered && !recorded) return
    setData((d) =>
      d && d.lookup.sale.orderId === lookup.sale.orderId
        ? { ...d, lookup, unanswered, recorded, refusal: recorded && refusal }
        : d,
    )
  }

  const notFound = typeof error === 'object' && error?.status === 404
  const body = typeof error === 'object' ? error?.data : undefined
  // An unanswered return may be what blocks the sale now: the form must stay to resend it
  const blocked = data?.unanswered ? null : data?.lookup.blocked

  return (
    // Hidden on paper, so only the return receipt (placed in body) is printed
    <div className="min-h-screen bg-canvas print:hidden">
      <OrdersHeader title={t('returns.nav')}>
        <button type="button" disabled={pending} onClick={() => navigate('/returns/new')} className={headerButtonClass}>
          {t('returns.newLookup')}
        </button>
        <button type="button" disabled={pending} onClick={() => navigate('/shift/open')} className={headerButtonClass}>
          {t('orders.backToSell')}
        </button>
      </OrdersHeader>

      <div className="mx-auto max-w-2xl space-y-3 p-3">
        {lockedOrderId ? (
          <LockedReturnNotice orderId={lockedOrderId} otherSale onCleared={cleared} />
        ) : error ? (
          <div className="flex flex-col items-center gap-4 py-16">
            <p role="alert" className="text-center text-coral-600">
              {notFound ? t('returns.notFound') : ((isAr ? body?.messageAr : body?.message) ?? t('orders.loadError'))}
            </p>
            {!notFound && (
              <button type="button" onClick={() => setRetry((n) => n + 1)} className="px-4 py-2 rounded-control bg-primary text-on-primary">
                {t('server.retry')}
              </button>
            )}
            {lockedHere && (
              <LockedReturnNotice
                orderId={orderId!}
                here
                cannotLoad={typeof error === 'object' && (error?.status === 403 || error?.status === 404)}
                onCleared={cleared}
              />
            )}
          </div>
        ) : !data ? (
          <div className="py-16 text-center text-sm text-muted">{t('orders.loading')}</div>
        ) : data.recorded ? (
          <div className="space-y-3">
            <p role="status" className="rounded-control bg-primary-soft px-4 py-3 text-sm font-medium text-primary-ink">
              {t('returns.recorded')}
            </p>
            {data.refusal && (
              <p role="alert" className="rounded-control bg-coral-50 px-4 py-3 text-sm text-coral-600">
                {(isAr ? data.refusal.data?.messageAr : data.refusal.data?.message) ?? t('returns.submitError')}
              </p>
            )}
            <Comparison before={data.recorded} lookup={data.lookup} />
          </div>
        ) : blocked ? (
          <p role="alert" className="py-16 text-center text-coral-600">
            {isAr ? blocked.messageAr : blocked.message}
          </p>
        ) : (
          <ReturnForm
            key={data.lookup.sale.orderId}
            lookup={data.lookup}
            methods={data.methods}
            pending={pending}
            setPending={setPending}
            checked={data.unanswered}
            onRefused={setRefused}
            onFinished={() => setDone(true)}
            reload={cleared}
            recheck={recheck}
          />
        )}
      </div>
    </div>
  )
}

interface FormProps {
  lookup: ReturnLookup
  methods: PosPaymentMethod[]
  pending: boolean
  setPending: (pending: boolean) => void
  // The sale was looked up again while this return was locked, and nothing had changed
  checked: boolean
  // The draft was not saved: another sale's return is locked
  onRefused: (lockedOrderId: string) => void
  onFinished: () => void
  // Reads the sale and the stored draft again
  reload: () => void
  // Compares the locked return with the sale as it is now
  recheck: (refusal: ApiError['response']) => Promise<void>
}

function ReturnForm({ lookup, methods: catalogMethods, pending, setPending, checked, onRefused, onFinished, reload, recheck }: FormProps) {
  const { sale, lines } = lookup
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const navigate = useNavigate()
  const { session } = useAuth()
  const userId = session?.user._id ?? ''
  const rows = toReturnRows(lines)
  // Money goes back only through the methods the sale was paid with, each listed once.
  // Only the catalog says whether a method needs a reference number
  const methods = [
    ...new Map(
      sale.payments.map((p) => [
        p.methodId,
        {
          _id: p.methodId,
          name: p.name,
          nameAr: p.nameAr,
          type: p.type,
          requiresReferenceNumber:
            catalogMethods.find((m) => m._id === p.methodId)?.requiresReferenceNumber ?? false,
        },
      ]),
    ).values(),
  ]

  const [draft, setDraft] = useState<ReturnDraft>(() => {
    const stored = loadReturnDraft()
    if (stored && stored.userId === userId && stored.orderId === sale.orderId) {
      // An unanswered return is kept as sent: its key must go with the same contents
      if (stored.sent) return stored
      // Otherwise never keep more than what is left to return
      const quantities = Object.fromEntries(
        rows.map((r) => [r.key, Math.min(stored.quantities[r.key] ?? 0, r.max)]),
      )
      const changed = rows.some((r) => quantities[r.key] !== (stored.quantities[r.key] ?? 0))
      return { ...stored, quantities, idempotencyKey: changed ? makeIdempKey() : stored.idempotencyKey }
    }
    // Start with the sale's first payment method
    const method = methods[0]
    return {
      userId,
      orderId: sale.orderId,
      quantities: {},
      refunds: method ? [{ id: 0, methodId: method._id, amount: '0.00', reference: '' }] : [],
      reason: '',
      notes: '',
      idempotencyKey: makeIdempKey(),
      sent: false,
    }
  })
  const pendingRef = useRef(false)
  const [failure, setFailure] = useState<Failure | null>(() => (draft.sent ? 'no-answer' : null))
  const [result, setResult] = useState<ReturnResult | null>(null)
  // The notice is shown above the form: the lock came from another tab, or the sale could not
  // be read again after a refused resend
  const [foreign, setForeign] = useState(false)
  const [cannotLoad, setCannotLoad] = useState(false)

  // Takes over the lock another tab stored for this sale
  const adopt = () => {
    const stored = loadReturnDraft()
    if (!stored?.sent || stored.orderId !== sale.orderId || stored.userId !== userId) return
    setDraft(stored)
    setFailure(null)
    setForeign(true)
  }

  useEffect(
    () =>
      onReturnDraftChange(() => {
        // This tab's own request or receipt is not interrupted
        if (pendingRef.current || result) return
        if (loadReturnDraft()?.sent) adopt()
        // The lock was cleared in another tab
        else if (draft.sent) reload()
      }),
  )

  // Sent without a clear answer: read-only until the same return is answered
  const locked = draft.sent
  const readOnly = pending || locked
  // A locked total is the one sent; the lines may already include that return
  const totalP = locked
    ? draft.refunds.reduce((sum, r) => sum + toPiastres(r.amount), 0)
    : rows.reduce((sum, r) => sum + rowRefund(r, draft.quantities[r.key] ?? 0), 0)
  // A single refund row always carries the full total (a sent one keeps what was sent)
  const withFullAmount = (list: RefundRow[]) =>
    list.length === 1 ? [{ ...list[0], amount: money(totalP) }] : list
  const refunds = draft.sent ? draft.refunds : withFullAmount(draft.refunds)

  const methodOf = (row: RefundRow) => methods.find((m) => m._id === row.methodId)
  const enteredP = refunds.reduce((sum, r) => sum + toPiastres(r.amount), 0)
  const remainingP = totalP - enteredP
  const items = toReturnItems(rows, draft.quantities)

  const refundsValid = refunds.every((r) => {
    const method = methodOf(r)
    if (!method || toPiastres(r.amount) <= 0) return false
    return !method.requiresReferenceNumber || r.reference.trim() !== ''
  })
  const canConfirm =
    !pending && items.length > 0 && draft.reason !== '' &&
    // A return sent before was valid then; the lines may already include it now
    (draft.sent || (refunds.length > 0 && refundsValid && remainingP === 0))

  const store = (next: ReturnDraft) => {
    const lockedOrderId = saveReturnDraft(next)
    if (!lockedOrderId) setDraft(next)
    else if (lockedOrderId === sale.orderId) adopt()
    else onRefused(lockedOrderId)
    return !lockedOrderId
  }
  // New items, quantities or refunds are a new return, so they get a new key
  const changeContents = (patch: Partial<Pick<ReturnDraft, 'quantities' | 'refunds'>>) => {
    setFailure(null)
    store({ ...draft, ...patch, sent: false, idempotencyKey: makeIdempKey() })
  }

  const setQuantity = (row: ReturnRowModel, count: number) =>
    changeContents({ quantities: { ...draft.quantities, [row.key]: Math.max(0, Math.min(count, row.max)) } })

  const updateRefund = (id: number, patch: Partial<RefundRow>) =>
    changeContents({ refunds: refunds.map((r) => (r.id === id ? { ...r, ...patch } : r)) })

  const addRefund = () =>
    changeContents({
      refunds: [
        ...refunds,
        {
          id: Math.max(0, ...refunds.map((r) => r.id)) + 1,
          methodId: methods[0]._id,
          amount: money(Math.max(0, remainingP)),
          reference: '',
        },
      ],
    })

  // The cashier's own check of the returns list: the only way to a new key while locked
  const unlock = () => {
    const next = { ...draft, sent: false, before: undefined, idempotencyKey: makeIdempKey() }
    releaseReturnDraft(draft, next)
    setDraft(next)
    setFailure(null)
    setForeign(false)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!canConfirm || pendingRef.current) return
    setFailure(null)
    // Stored before sending, so a reload during the request can still repeat it
    // A resend keeps the values of the first try
    const before = draft.sent ? draft.before : toSnapshot(lookup)
    const sent: ReturnDraft = { ...draft, refunds, sent: true, before }
    if (draft.sent) {
      // A resend writes nothing; it only goes while storage still holds this same lock
      const stored = loadReturnDraft()
      if (stored && (!stored.sent || stored.idempotencyKey !== draft.idempotencyKey)) {
        reload()
        return
      }
    } else if (!store(sent)) {
      // Not saved means not sent
      return
    }
    pendingRef.current = true
    setPending(true)
    try {
      const res = await apiClient.post(
        '/returns',
        {
          orderId: sale.orderId,
          items,
          refunds: refunds.map((r) => ({
            methodId: r.methodId,
            amount: toPiastres(r.amount) / 100,
            reference: methodOf(r)?.requiresReferenceNumber ? r.reference.trim() : undefined,
          })),
          reason: sent.reason,
          notes: sent.notes.trim() || undefined,
        },
        // The same key is sent on every retry of this return
        { headers: { 'Idempotency-Key': sent.idempotencyKey }, timeout: RETURN_TIMEOUT_MS },
      )
      // 201, or 200 when this key had already recorded it
      releaseReturnDraft(sent)
      setForeign(false)
      setResult(res.data.data)
      onFinished()
    } catch (err) {
      const response = (err as ApiError).response
      setFailure(response ?? 'no-answer')
      // No answer or a server error: it may be recorded, so keep it as sent
      if (!response || (response.status ?? 500) >= 500) return
      // The 400 rule: a refusal releases the lock only on a first try. On a resend even a 400 keeps
      // it: it can arrive while the first request is still saving this return
      const stillLocked = draft.sent
      // The key belongs to another cashier's return: the next confirm uses a new one
      const keyUsed = response.status === 409 && response.data?.messageAr?.startsWith('هذا المفتاح مستخدم من قبل')
      if (stillLocked) {
        // The stored lock is already right. After a 400 the comparison and its button are shown
        if (response.status === 400) {
          await recheck(response).catch((e) => {
            // Without a new lookup the notice still offers the way out
            if (checked) return
            const status = (e as ApiError).response?.status
            setCannotLoad(status === 403 || status === 404)
            setForeign(true)
          })
        }
        return
      }
      const next = { ...sent, sent: false, idempotencyKey: keyUsed ? makeIdempKey() : sent.idempotencyKey }
      releaseReturnDraft(sent, next)
      setDraft(next)
      setForeign(false)
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }

  const price = (amount: number) => <bdi>{formatMoney(amount, sale.currency, isAr)}</bdi>
  const nameOf = (x: { name: string; nameAr: string }) => (isAr ? x.nameAr || x.name : x.name)
  const attributesOf = (line: ReturnLine) =>
    line.attributes.map((a) => (isAr ? a.valueAr || a.value : a.value)).join(' / ')
  const thumbnail = (line: ReturnLine) =>
    line.image ? (
      <img src={imageUrl(line.image)} alt="" className="size-10 shrink-0 rounded-control object-cover" />
    ) : (
      <span className="size-10 shrink-0 rounded-control bg-surface-3" />
    )

  const errorText = () => {
    if (!failure) return null
    if (failure === 'no-answer') return t('returns.unknownResult')
    return (isAr ? failure.data?.messageAr : failure.data?.message) ?? t('returns.submitError')
  }

  return (
    <>
    {/* Outside the form: the notice has a form of its own */}
    {foreign && locked && !pending && !result && <LockedReturnNotice orderId={sale.orderId} here cannotLoad={cannotLoad} onCleared={reload} />}
    <form onSubmit={handleSubmit} className="space-y-3">
      <dl className={cardClass}>
        <Row label={t('orders.orderNumber')}><bdi dir="ltr">{sale.orderNumber}</bdi></Row>
        <Row label={t('orders.invoice')}>{sale.invoiceNumber ?? '—'}</Row>
        <Row label={t('returns.invoiceDate')}><bdi dir="ltr">{sale.invoiceDate ?? '—'}</bdi></Row>
        <Row label={t('orders.date')}><bdi>{formatDateTime(sale.createdAt, isAr)}</bdi></Row>
        <Row label={t('orders.customer')}>
          {sale.customer ? <>{sale.customer.name} <bdi dir="ltr">{sale.customer.phone}</bdi></> : '—'}
        </Row>
        <Row label={t('orders.total')}>{price(sale.grandTotal)}</Row>
        <Row label={t('orders.refunded')}>{price(sale.refundedAmount)}</Row>
      </dl>

      <ul className="divide-y divide-line rounded-card bg-surface px-4 text-sm">
        {rows.map((row) => {
          const first = row.lines[0]
          const count = draft.quantities[row.key] ?? 0
          const name = row.bundle ? nameOf(row.bundle) : nameOf(first)
          const sold = row.bundle ? row.bundle.quantity : first.quantity
          const returned = row.bundle ? sold - row.max : first.returned
          const lineTotal = row.lines.reduce((sum, l) => sum + toPiastres(l.lineTotal), 0) / 100
          const next = row.bundle ? (row.max > 0 ? rowRefund(row, 1) / 100 : 0) : first.nextUnitRefund
          return (
            <li key={row.key} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0 flex-1 space-y-2">
                {row.bundle && (
                  <p>
                    <span className="font-medium text-ink">{name}</span>{' '}
                    <span className="text-xs text-muted">{t('returns.bundle')}</span>
                  </p>
                )}
                {row.lines.map((line) => (
                  <div key={line.itemId} className="flex items-center gap-2">
                    {thumbnail(line)}
                    <p className="min-w-0 text-ink">
                      {nameOf(line)}
                      {attributesOf(line) && <> (<bdi>{attributesOf(line)}</bdi>)</>}
                      {line.bundle && <> <bdi dir="ltr">× {line.bundle.perBundle}</bdi></>}
                    </p>
                  </div>
                ))}
                <p className="flex flex-wrap gap-x-4 text-xs text-muted">
                  <span>{t('returns.sold')}: {sold}</span>
                  <span>{t('returns.returned')}: {returned}</span>
                  <span>{t('returns.returnable')}: {row.max}</span>
                  <span>{t('orders.lineTotal')}: {price(lineTotal)}</span>
                  <span>
                    {t(row.bundle ? 'returns.nextBundleRefund' : 'returns.nextUnitRefund')}: {price(next)}
                  </span>
                </p>
              </div>

              <div role="group" aria-label={`${t('returns.returnQuantity')}: ${name}`} className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={t('returns.decrease')}
                  disabled={readOnly || count <= 0}
                  onClick={() => setQuantity(row, count - 1)}
                  className="size-11 rounded-control border border-line text-xl text-ink disabled:opacity-40"
                >
                  −
                </button>
                <span className="w-8 text-center font-semibold text-ink">{count}</span>
                <button
                  type="button"
                  aria-label={t('returns.increase')}
                  disabled={readOnly || count >= row.max}
                  onClick={() => setQuantity(row, count + 1)}
                  className="size-11 rounded-control border border-line text-xl text-ink disabled:opacity-40"
                >
                  +
                </button>
              </div>
            </li>
          )
        })}
      </ul>

      <fieldset disabled={readOnly} className={cardClass}>
        <label className="block space-y-1 text-ink-soft">
          <span className="block">{t('returns.reason')}</span>
          <select
            required
            value={draft.reason}
            onChange={(e) => store({ ...draft, reason: e.target.value as ReturnReason })}
            className={inputClass}
          >
            <option value="" disabled>{t('returns.chooseReason')}</option>
            {REASONS.map((r) => (
              <option key={r} value={r}>{t(`returns.reasons.${r}`)}</option>
            ))}
          </select>
        </label>
        <label className="block space-y-1 text-ink-soft">
          <span className="block">{t('returns.notes')}</span>
          <textarea
            maxLength={500}
            rows={2}
            value={draft.notes}
            onChange={(e) => store({ ...draft, notes: e.target.value })}
            className="w-full rounded-control border border-line bg-surface px-3 py-2 text-ink focus-visible:border-primary"
          />
        </label>
      </fieldset>

      <fieldset disabled={readOnly} className={cardClass}>
        <legend className="sr-only">{t('returns.refunds')}</legend>
        {refunds.map((row) => (
          <div key={row.id} className="space-y-2 rounded-control border border-line p-3">
            <div className="flex items-end gap-2">
              <label className="min-w-0 flex-1 space-y-1 text-ink-soft">
                <span className="block">{t('returns.method')}</span>
                <select
                  value={row.methodId}
                  onChange={(e) => updateRefund(row.id, { methodId: e.target.value, reference: '' })}
                  className={inputClass}
                >
                  {methods.map((m) => (
                    <option key={m._id} value={m._id}>{nameOf(m)}</option>
                  ))}
                </select>
              </label>
              {refunds.length === 1 ? (
                <div className="w-32 space-y-1 text-ink-soft">
                  <span className="block">{t('returns.amount')}</span>
                  <span className="flex h-11 items-center text-base font-semibold text-ink">
                    {price(toPiastres(row.amount) / 100)}
                  </span>
                </div>
              ) : (
                <label className="w-32 space-y-1 text-ink-soft">
                  <span className="block">{t('returns.amount')}</span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    dir="ltr"
                    inputMode="decimal"
                    value={row.amount}
                    onChange={(e) => updateRefund(row.id, { amount: e.target.value })}
                    className={inputClass}
                  />
                </label>
              )}
              {refunds.length > 1 && (
                <button
                  type="button"
                  onClick={() => changeContents({ refunds: refunds.filter((r) => r.id !== row.id) })}
                  aria-label={t('returns.removeRefund')}
                  className="size-11 shrink-0 rounded-control text-xl text-coral-600"
                >
                  ×
                </button>
              )}
            </div>
            {methodOf(row)?.requiresReferenceNumber && (
              <label className="block space-y-1 text-ink-soft">
                <span className="block">{t('returns.reference')}</span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  dir="ltr"
                  value={row.reference}
                  onChange={(e) => updateRefund(row.id, { reference: e.target.value })}
                  className={inputClass}
                />
              </label>
            )}
          </div>
        ))}

        {refunds.length < MAX_REFUNDS && methods.length > 0 && (
          <button type="button" onClick={addRefund} className="w-full min-h-11 rounded-control bg-primary-soft text-primary-ink font-medium">
            {t('returns.addRefund')}
          </button>
        )}

        <div className="space-y-1 border-t border-line pt-3">
          <div className="flex justify-between text-base font-semibold text-ink">
            <span>{t('returns.total')}</span>
            {price(totalP / 100)}
          </div>
          <div className="flex justify-between text-muted">
            <span>{t('returns.entered')}</span>
            {price(enteredP / 100)}
          </div>
          <div className={`flex justify-between ${remainingP === 0 ? 'text-muted' : 'text-coral-600'}`}>
            <span>{t('returns.remaining')}</span>
            <span dir="ltr">{money(remainingP)}</span>
          </div>
        </div>
      </fieldset>

      {(failure || (locked && !foreign)) && !pending && !result && (
        <div role="alert" className="space-y-1 rounded-control bg-coral-50 px-4 py-3 text-sm text-coral-600">
          {locked && !foreign && <p className="font-medium">{t('returns.lockedWarning')}</p>}
          {failure && <p>{errorText()}</p>}
        </div>
      )}

      {locked && checked && !pending && !result && (
        <>
          {draft.before && <Comparison before={draft.before} lookup={lookup} />}
          <button
            type="button"
            onClick={unlock}
            className="w-full min-h-11 rounded-control border border-line text-ink-soft font-medium"
          >
            {t('returns.notInList')}
          </button>
        </>
      )}

      <button
        type="submit"
        disabled={!canConfirm}
        className="w-full min-h-12 rounded-control bg-primary text-on-primary font-medium disabled:opacity-40"
      >
        {t(pending ? 'returns.confirming' : 'returns.confirm')}
      </button>

      {result && <ReturnSuccessDialog result={result} onDone={() => navigate('/returns/new', { replace: true })} />}
    </form>
    </>
  )
}
