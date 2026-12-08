import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ExpenseDeleteDialog } from '../../components/features/expenses/ExpenseDeleteDialog'
import { ExpenseFormDialog } from '../../components/features/expenses/ExpenseFormDialog'
import { OrdersHeader } from '../../components/layout/OrdersHeader'
import { useAuth } from '../../context/AuthContext'
import { apiClient } from '../../utils/apiClient'
import { customerMoney as savedMoney } from '../../utils/customers'
import { imageUrl } from '../../utils/imageUrl'
import { formatDateTime } from '../../utils/orderFormat'
import type { PosExpense } from '../../types'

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

export function ExpenseDetailsPage() {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const navigate = useNavigate()
  const { session } = useAuth()
  const nameOf = (x: { name: string; nameAr: string }) => (isAr ? x.nameAr || x.name : x.name)

  const [expense, setExpense] = useState<PosExpense | null>(null)
  const [error, setError] = useState<Failure | null>(null)
  const [retry, setRetry] = useState(0)
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)
  const closeDialog = useCallback(() => setDialog(null), [])

  useEffect(() => {
    const controller = new AbortController()
    setExpense(null)
    setError(null)
    apiClient
      .get(`/expenses/${id}`, { signal: controller.signal })
      .then((res) => setExpense(res.data.data.expense))
      .catch((err) => {
        if (!controller.signal.aborted) setError((err as ApiError).response ?? 'no-answer')
      })
    return () => controller.abort()
  }, [id, retry])

  // Changing needs the server's yes, an open shift and the permission
  const canChange =
    !!expense?.canEdit &&
    !!session?.activeShift &&
    (session.user.isAdmin || session.user.permissions.includes('pos_expenses:manage'))
  const notFound = typeof error === 'object' && error?.status === 404
  const body = typeof error === 'object' ? error?.data : undefined

  return (
    <div className="min-h-screen bg-canvas">
      <OrdersHeader title={t('expenses.details')}>
        {canChange && (
          <>
            <button
              type="button"
              onClick={() => setDialog('edit')}
              className="min-h-11 px-4 rounded-control bg-primary text-on-primary font-medium"
            >
              {t('customers.edit')}
            </button>
            <button
              type="button"
              onClick={() => setDialog('delete')}
              className="min-h-11 px-4 rounded-control border border-line text-coral-600 font-medium"
            >
              {t('customers.delete')}
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => navigate('/expenses')}
          className="min-h-11 px-4 rounded-control border border-line text-ink-soft font-medium"
        >
          {t('orders.backToList')}
        </button>
      </OrdersHeader>

      <div className="mx-auto max-w-2xl p-3">
        {error ? (
          <div className="flex flex-col items-center gap-4 py-16">
            <p role="alert" className="text-center text-coral-600">
              {notFound ? t('expenses.notFound') : ((isAr ? body?.messageAr : body?.message) ?? t('orders.loadError'))}
            </p>
            {!notFound && (
              <button type="button" onClick={() => setRetry((n) => n + 1)} className="px-4 py-2 rounded-control bg-primary text-on-primary">
                {t('server.retry')}
              </button>
            )}
          </div>
        ) : !expense ? (
          <div className="py-16 text-center text-sm text-muted">{t('orders.loading')}</div>
        ) : (
          <dl className="space-y-1 rounded-card bg-surface p-4 text-sm">
            <Row label={t('expenses.title')}><bdi>{expense.title}</bdi></Row>
            <Row label={t('expenses.titleAr')}>{expense.titleAr ? <bdi>{expense.titleAr}</bdi> : '—'}</Row>
            <Row label={t('expenses.category')}>{expense.category ? nameOf(expense.category) : '—'}</Row>
            <Row label={t('expenses.amount')}><bdi>{savedMoney(expense.amount, isAr)}</bdi></Row>
            <Row label={t('expenses.date')}><bdi>{formatDateTime(expense.expenseDate, isAr)}</bdi></Row>
            <Row label={t('expenses.notes')}>{expense.notes || '—'}</Row>
            <Row label={t('expenses.recordedBy')}>{expense.recordedBy ? nameOf(expense.recordedBy) : '—'}</Row>
            <Row label={t('orders.shiftNumber')}>
              {expense.shift ? <bdi dir="ltr">{expense.shift.shiftNumber}</bdi> : '—'}
            </Row>
            <Row label={t('expenses.shiftStatus')}>
              {expense.shift ? t(`expenses.shiftStatuses.${expense.shift.status}`, expense.shift.status) : '—'}
            </Row>
            <Row label={t('customers.createdAt')}><bdi>{formatDateTime(expense.createdAt, isAr)}</bdi></Row>
            {expense.receipt && (
              <Row label={t('expenses.receipt')}>
                <a href={imageUrl(expense.receipt)} target="_blank" rel="noreferrer" className="font-medium text-primary">
                  {t('expenses.openReceipt')}
                </a>
              </Row>
            )}
          </dl>
        )}
      </div>

      {expense && canChange && dialog === 'edit' && (
        <ExpenseFormDialog expense={expense} onSaved={() => setRetry((n) => n + 1)} onClose={closeDialog} />
      )}
      {expense && canChange && dialog === 'delete' && (
        <ExpenseDeleteDialog
          expense={expense}
          onDeleted={() => navigate('/expenses', { replace: true })}
          onClose={closeDialog}
        />
      )}
    </div>
  )
}
