import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../../context/AuthContext'
import { loadReturnDraft, releaseReturnDraft } from '../../../utils/returnStorage'

interface Props {
  // The sale of the locked return
  orderId: string
  onCleared: () => void
  // Shown while starting a return on another sale
  otherSale?: boolean
  // Already on the locked sale's page, so there is nothing to open
  here?: boolean
  // The locked sale's lookup was refused (403 or 404)
  cannotLoad?: boolean
}

export function LockedReturnNotice({ orderId, onCleared, otherSale, here, cannotLoad }: Props) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const userId = useAuth().session?.user._id
  const [asking, setAsking] = useState(false)
  const [typed, setTyped] = useState('')
  const confirmed = typed.trim().toLowerCase() === t('returns.confirmWord').toLowerCase()

  // The cashier's own check of the returns list; needs no lookup. The lock goes with its key
  function clear(e: FormEvent) {
    e.preventDefault()
    if (!confirmed) return
    // Only this cashier's lock on this sale
    const stored = loadReturnDraft()
    if (stored && stored.userId === userId && stored.orderId === orderId) releaseReturnDraft(stored)
    onCleared()
  }

  return (
    <div role="alert" className="space-y-3 rounded-control bg-coral-50 px-4 py-3 text-sm text-coral-600">
      <p>{t(otherSale ? 'returns.otherLocked' : 'returns.lockedWarning')}</p>
      {cannotLoad && <p className="font-medium">{t('returns.cannotLoad')}</p>}
      {!here && (
        <button
          type="button"
          onClick={() => navigate(`/returns/new/${orderId}`)}
          className="w-full min-h-11 rounded-control bg-primary text-on-primary font-medium"
        >
          {t('returns.openLocked')}
        </button>
      )}
      {!asking ? (
        <button
          type="button"
          onClick={() => setAsking(true)}
          className="w-full min-h-11 rounded-control border border-line bg-surface text-ink-soft font-medium"
        >
          {t('returns.notInList')}
        </button>
      ) : (
        <form onSubmit={clear} className="space-y-2">
          <label className="block space-y-1 text-ink-soft">
            <span className="block">{t('returns.typeToConfirm', { word: t('returns.confirmWord') })}</span>
            <input
              type="text"
              autoFocus
              autoComplete="off"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="w-full h-11 px-3 rounded-control border border-line bg-surface text-ink focus-visible:border-primary"
            />
          </label>
          <button
            type="submit"
            disabled={!confirmed}
            className="w-full min-h-11 rounded-control border border-line bg-surface font-medium disabled:opacity-40"
          >
            {t('returns.clearLock')}
          </button>
        </form>
      )}
    </div>
  )
}
