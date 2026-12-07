import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../context/AuthContext'

export function LoginPage() {
  const { t } = useTranslation()
  const { login } = useAuth()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const session = await login(email, password)
      navigate(session.activeShift ? '/sell' : '/shift/open', { replace: true })
    } catch (err) {
      const axiosErr = err as { response?: { data?: { message?: string; messageAr?: string } } }
      setError(axiosErr.response?.data?.messageAr ?? axiosErr.response?.data?.message ?? 'حدث خطأ غير متوقع')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen grid place-items-center bg-canvas px-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm bg-surface rounded-shell shadow-float p-8 space-y-5">
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-display font-bold text-primary">{t('common.appName')}</h1>
          <p className="text-sm text-muted">{t('login.subtitle')}</p>
        </div>

        {error && (
          <div className="rounded-control bg-coral-50 text-coral-600 text-sm px-4 py-3">{error}</div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="email" className="text-sm font-medium text-ink-soft">{t('login.email')}</label>
          <input
            id="email"
            type="email"
            required
            autoFocus
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full h-12 px-4 rounded-control border border-line bg-surface text-ink focus-visible:border-primary"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="password" className="text-sm font-medium text-ink-soft">{t('login.password')}</label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-12 px-4 rounded-control border border-line bg-surface text-ink focus-visible:border-primary"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute inset-y-0 end-3 text-muted text-sm"
            >
              {showPassword ? t('login.hidePassword') : t('login.showPassword')}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full h-12 rounded-control bg-primary text-on-primary font-medium disabled:opacity-60"
        >
          {loading ? t('login.submitting') : t('login.submit')}
        </button>
      </form>
    </div>
  )
}