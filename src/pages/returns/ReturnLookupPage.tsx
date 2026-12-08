import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { LockedReturnNotice } from '../../components/features/returns/LockedReturnNotice'
import { ReturnsTabs } from '../../components/features/returns/ReturnsTabs'
import { OrdersHeader } from '../../components/layout/OrdersHeader'
import { useAuth } from '../../context/AuthContext'
import { apiClient } from '../../utils/apiClient'
import { loadReturnDraft, lockedElsewhere, onReturnDraftChange } from '../../utils/returnStorage'
import type { ReturnLookup } from '../../types'

type ApiError = { response?: { status?: number; data?: { message?: string; messageAr?: string } } }
// What went wrong, kept as is so the text follows the screen language
type Problem = NonNullable<ApiError['response']> | 'no-answer' | { blocked: NonNullable<ReturnLookup['blocked']> } | { lockedOrderId: string }

const inputClass =
  'w-full h-11 px-3 rounded-control border border-line bg-surface text-ink focus-visible:border-primary'
const submitClass = 'w-full min-h-11 rounded-control bg-primary text-on-primary font-medium disabled:opacity-40'

export function ReturnLookupPage() {
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const navigate = useNavigate()
  const userId = useAuth().session?.user._id

  const [invoice, setInvoice] = useState('')
  const [date, setDate] = useState('')
  const [orderNumber, setOrderNumber] = useState('')
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(null)

  async function lookup(params: { invoice: string; date: string } | { orderNumber: string }) {
    setPending(true)
    setProblem(null)
    try {
      const res = await apiClient.get('/returns/lookup', { params, timeout: 15_000 })
      const data = res.data.data as ReturnLookup
      // An unanswered return of this sale stays locked: the form compares it with the sale
      const stored = loadReturnDraft()
      const locked = stored?.sent && stored.orderId === data.sale.orderId
      const lockedOrderId = lockedElsewhere(userId, data.sale.orderId)
      if (lockedOrderId) setProblem({ lockedOrderId })
      else if (data.blocked && !locked) setProblem({ blocked: data.blocked })
      // The form fetches the sale again by its id, so a reload there still works
      else navigate(`/returns/new/${data.sale.orderId}`)
    } catch (err) {
      setProblem((err as ApiError).response ?? 'no-answer')
    } finally {
      setPending(false)
    }
  }

  function byInvoice(e: FormEvent) {
    e.preventDefault()
    lookup({ invoice, date })
  }

  function byOrderNumber(e: FormEvent) {
    e.preventDefault()
    lookup({ orderNumber: orderNumber.trim() })
  }

  // Another tab stored a lock
  const [tabLocked, setTabLocked] = useState(false)
  // Another tab stored or cleared a lock: the notice follows the stored draft
  useEffect(
    () =>
      onReturnDraftChange(() => {
        const locked = !!lockedElsewhere(userId, undefined)
        setTabLocked(locked)
        if (!locked) setProblem((p) => (p && typeof p === 'object' && 'lockedOrderId' in p ? null : p))
      }),
    [userId],
  )

  // Also after a failed lookup, which may be of the locked sale itself
  const otherNotice = problem && typeof problem === 'object' && 'lockedOrderId' in problem
  const lockToShow = !otherNotice && (problem || tabLocked) ? lockedElsewhere(userId, undefined) : null

  function problemText(p: Exclude<Problem, { lockedOrderId: string }>) {
    if (p === 'no-answer') return t('orders.loadError')
    if ('blocked' in p) return isAr ? p.blocked.messageAr : p.blocked.message
    if (p.status === 404) return t('returns.notFound')
    return (isAr ? p.data?.messageAr : p.data?.message) ?? t('orders.loadError')
  }

  return (
    <div className="min-h-screen bg-canvas">
      <OrdersHeader title={t('returns.nav')}>
        <ReturnsTabs />
        {/* The open-shift page sends a cashier with a shift on to the sell screen */}
        <button
          type="button"
          onClick={() => navigate('/shift/open')}
          className="min-h-11 px-4 rounded-control border border-line text-ink-soft font-medium"
        >
          {t('orders.backToSell')}
        </button>
      </OrdersHeader>

      <div className="mx-auto max-w-md space-y-3 p-3">
        {problem &&
          (typeof problem === 'object' && 'lockedOrderId' in problem ? (
            <LockedReturnNotice orderId={problem.lockedOrderId} otherSale onCleared={() => setProblem(null)} />
          ) : (
            <p role="alert" className="rounded-control bg-coral-50 px-4 py-3 text-sm text-coral-600">
              {problemText(problem)}
            </p>
          ))}
        {lockToShow && (
          <LockedReturnNotice
            orderId={lockToShow}
            onCleared={() => {
              setTabLocked(false)
              setProblem(null)
            }}
          />
        )}

        <form onSubmit={byInvoice} className="space-y-3 rounded-card bg-surface p-4 text-sm text-ink-soft">
          <label className="block space-y-1">
            <span className="block">{t('orders.invoice')}</span>
            <input type="number" min={1} step={1} required value={invoice} onChange={(e) => setInvoice(e.target.value)} className={inputClass} />
          </label>
          <label className="block space-y-1">
            <span className="block">{t('returns.invoiceDate')}</span>
            <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          </label>
          <button type="submit" disabled={pending} className={submitClass}>
            {t('returns.find')}
          </button>
        </form>

        <p className="text-center text-sm text-muted">{t('returns.or')}</p>

        <form onSubmit={byOrderNumber} className="space-y-3 rounded-card bg-surface p-4 text-sm text-ink-soft">
          <label className="block space-y-1">
            <span className="block">{t('orders.orderNumber')}</span>
            <input type="text" dir="ltr" required minLength={3} maxLength={40} value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} className={inputClass} />
          </label>
          <button type="submit" disabled={pending} className={submitClass}>
            {t('returns.find')}
          </button>
        </form>
      </div>
    </div>
  )
}
