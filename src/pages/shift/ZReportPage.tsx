import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ZReportView, type ZReport } from '../../components/features/shift/ZReportView'
import { useAuth } from '../../context/AuthContext'
import { apiClient } from '../../utils/apiClient'
import '../../styles/print.css'

export function ZReportPage() {
  const { id } = useParams()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { setActiveShift } = useAuth()

  const [report, setReport] = useState<ZReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // GET /shift/:id/report, works for any of this cashier's closed shifts
  useEffect(() => {
    if (!id) return
    apiClient
      .get(`/shift/${id}/report`)
      .then((res) => setReport(res.data.data.zReport as ZReport))
      .catch(() => setError(t('zreport.notFound')))
      .finally(() => setLoading(false))
  }, [id, t])

  return (
    <div className="min-h-screen bg-canvas px-4 py-8 space-y-6">
      {loading && <div className="mx-auto h-64 max-w-md rounded-card skeleton" />}

      {error && (
        <div role="alert" className="mx-auto max-w-md rounded-control bg-coral-50 text-coral-600 text-sm px-4 py-3">
          {error}
        </div>
      )}

      {report && <ZReportView report={report} />}

      {report && (
        <div className="no-print mx-auto w-full max-w-md flex gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 min-h-12 rounded-control border border-line text-ink-soft font-medium"
          >
            {t('zreport.print')}
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveShift(null)
              navigate('/shift/open', { replace: true })
            }}
            className="flex-1 min-h-12 rounded-control bg-primary text-on-primary font-medium"
          >
            {t('zreport.done')}
          </button>
        </div>
      )}
    </div>
  )
}