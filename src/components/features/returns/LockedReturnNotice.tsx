import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'

// Shown instead of starting a return while another sale's return is unconfirmed
export function LockedReturnNotice({ orderId }: { orderId: string }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  return (
    <div role="alert" className="space-y-3 rounded-control bg-coral-50 px-4 py-3 text-sm text-coral-600">
      <p>{t('returns.otherLocked')}</p>
      <button
        type="button"
        onClick={() => navigate(`/returns/new/${orderId}`)}
        className="w-full min-h-11 rounded-control bg-primary text-on-primary font-medium"
      >
        {t('returns.openLocked')}
      </button>
    </div>
  )
}
