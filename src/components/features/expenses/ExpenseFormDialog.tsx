import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../../context/AuthContext'
import { makeIdempKey } from '../../../context/CartContext'
import { apiClient } from '../../../utils/apiClient'
import { loadPendingExpense, removePendingExpense, savePendingExpense } from '../../../utils/expenseStorage'
import type { ExpenseCategory, PosExpense } from '../../../types'

interface Props {
  // Without an expense the dialog adds one
  expense?: PosExpense
  onSaved: () => void
  onClose: () => void
}

type Body = { message?: string; messageAr?: string }
type ApiError = { response?: { status?: number; data?: Body } }

// Without a timeout a lost request would leave the button disabled forever
const TIMEOUT_MS = 30_000

const inputClass =
  'w-full h-11 px-3 rounded-control border border-line bg-surface text-ink focus-visible:border-primary'

export function ExpenseFormDialog({ expense, onSaved, onClose }: Props) {
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const userId = useAuth().session?.user._id ?? ''
  const dialogRef = useRef<HTMLFormElement>(null)

  // The unanswered expense of this cashier, if any: adding shows it again, locked
  const [restored] = useState(() => {
    const stored = expense ? null : loadPendingExpense()
    return stored?.userId === userId ? stored : null
  })
  const [fields, setFields] = useState({
    title: restored?.title ?? expense?.title ?? '',
    amount: restored?.amount ?? (expense ? String(expense.amount) : ''),
    category: restored?.category ?? expense?.category?._id ?? '',
    notes: restored?.notes ?? expense?.notes ?? '',
  })
  const [idempKey, setIdempKey] = useState(() => restored?.idempotencyKey ?? makeIdempKey())
  // Sent without a clear answer: read-only until the same expense is answered
  const [locked, setLocked] = useState(!!restored)
  const [categories, setCategories] = useState<ExpenseCategory[]>([])
  const [pending, setPending] = useState(false)
  const pendingRef = useRef(false)
  const [failure, setFailure] = useState<Body | null>(null)

  // The dialog stays open while the expense is being sent
  const close = useCallback(() => {
    if (!pendingRef.current) onClose()
  }, [onClose])

  useEffect(() => {
    dialogRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [close])

  useEffect(() => {
    const controller = new AbortController()
    apiClient
      .get('/expenses/categories', { signal: controller.signal })
      .then((res) => setCategories(res.data.data.categories))
      // The category is optional, so the form works without the list
      .catch(() => {})
    return () => controller.abort()
  }, [])

  // The expense's own category stays selectable even when it is no longer active
  const options =
    expense?.category && !categories.some((c) => c._id === expense.category?._id)
      ? [expense.category, ...categories]
      : categories

  // New contents are a new expense, so they get a new key
  const change = (patch: Partial<typeof fields>) => {
    setFields({ ...fields, ...patch })
    setIdempKey(makeIdempKey())
  }

  // The cashier's own check of the list. The key stays, so saving the same contents again
  // can't record it twice
  function unlock() {
    removePendingExpense()
    setLocked(false)
    setFailure(null)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (pendingRef.current) return
    pendingRef.current = true
    setPending(true)
    setFailure(null)
    const title = fields.title.trim()
    const amount = Math.round(Number(fields.amount) * 100) / 100
    const notes = fields.notes.trim()
    try {
      if (expense) {
        // The category is sent only when changed: an inactive one would be refused
        const category = fields.category !== (expense.category?._id ?? '') ? fields.category : undefined
        await apiClient.put(`/expenses/${expense._id}`, { title, amount, category, notes }, { timeout: TIMEOUT_MS })
      } else {
        // Stored before sending, so a reload during the request keeps the lock
        savePendingExpense({ userId, ...fields, idempotencyKey: idempKey })
        await apiClient.post(
          '/expenses',
          { title, amount, category: fields.category || undefined, notes: notes || undefined },
          // The same key is sent on every retry of this expense
          { headers: { 'Idempotency-Key': idempKey }, timeout: TIMEOUT_MS },
        )
        removePendingExpense()
      }
      onSaved()
      onClose()
    } catch (err) {
      const response = (err as ApiError).response
      const clear = !!response?.status && response.status < 500
      setFailure(response?.data ?? {})
      if (!expense) {
        // No answer or a server error: it may be recorded, so keep it as sent.
        // Only a 400 unlocks. Any other refusal keeps the lock as it was before this try: a 403 is
        // checked before the key, so it does not prove an earlier try was not recorded
        const stillLocked = !clear || (response.status !== 400 && locked)
        setLocked(stillLocked)
        if (!stillLocked) removePendingExpense()
        // The key belongs to another cashier's expense: the next try uses a new one
        if (response?.status === 409 && response.data?.messageAr?.startsWith('هذا المفتاح مستخدم من قبل')) {
          const newKey = makeIdempKey()
          setIdempKey(newKey)
          if (stillLocked) savePendingExpense({ userId, ...fields, idempotencyKey: newKey })
        }
      }
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }

  const failureText = failure && (isAr ? failure.messageAr : failure.message)

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4">
      <form
        ref={dialogRef}
        tabIndex={-1}
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="expense-form-title"
        className="flex max-h-[90vh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-shell bg-surface p-6 text-sm text-ink-soft shadow-pop outline-none"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="expense-form-title" className="text-start text-xl font-display font-bold text-ink">
            {t(expense ? 'expenses.edit' : 'expenses.add')}
          </h2>
          <button
            type="button"
            onClick={close}
            disabled={pending}
            aria-label={t('returns.close')}
            className="size-11 shrink-0 rounded-control border border-line text-xl text-ink-soft disabled:opacity-40"
          >
            ×
          </button>
        </div>

        <fieldset disabled={pending || locked} className="space-y-3">
          <label className="block space-y-1">
            <span className="block">{t('expenses.title')}</span>
            <input required maxLength={120} value={fields.title} onChange={(e) => change({ title: e.target.value })} className={inputClass} />
          </label>
          <label className="block space-y-1">
            <span className="block">{t('expenses.amount')}</span>
            <input
              type="number"
              required
              min={0.01}
              step="0.01"
              dir="ltr"
              inputMode="decimal"
              value={fields.amount}
              onChange={(e) => change({ amount: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block space-y-1">
            <span className="block">{t('expenses.category')}</span>
            <select value={fields.category} onChange={(e) => change({ category: e.target.value })} className={inputClass}>
              <option value="">{t('expenses.noCategory')}</option>
              {options.map((c) => (
                <option key={c._id} value={c._id}>{isAr ? c.nameAr || c.name : c.name}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="block">{t('expenses.notes')}</span>
            <textarea
              rows={2}
              maxLength={500}
              value={fields.notes}
              onChange={(e) => change({ notes: e.target.value })}
              className="w-full rounded-control border border-line bg-surface px-3 py-2 text-ink focus-visible:border-primary"
            />
          </label>
        </fieldset>

        {(failure || locked) && !pending && (
          <div role="alert" className="space-y-1 rounded-control bg-coral-50 px-4 py-3 text-coral-600">
            {locked && <p className="font-medium">{t('expenses.lockedWarning')}</p>}
            {failureText ? <p>{failureText}</p> : !locked && <p>{t('expenses.saveError')}</p>}
          </div>
        )}

        {locked && !pending && (
          <button
            type="button"
            onClick={unlock}
            className="min-h-11 shrink-0 rounded-control border border-line text-ink-soft font-medium"
          >
            {t('expenses.notInList')}
          </button>
        )}

        <button
          type="submit"
          disabled={pending}
          className="min-h-12 shrink-0 rounded-control bg-primary text-on-primary font-medium disabled:opacity-40"
        >
          {t(pending ? 'customers.saving' : 'customers.save')}
        </button>
      </form>
    </div>
  )
}
