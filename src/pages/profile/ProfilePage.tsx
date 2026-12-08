import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { OrdersHeader } from '../../components/layout/OrdersHeader'
import { useAuth } from '../../context/AuthContext'
import { apiClient, setAccessToken } from '../../utils/apiClient'
import { formatDateTime } from '../../utils/orderFormat'
import type { PosProfile } from '../../types'

interface ApiErrorShape {
  response?: { status?: number; data?: { message?: string; messageAr?: string } }
}

type PasswordField = 'currentPassword' | 'newPassword'

const cardClass = 'space-y-4 rounded-card bg-surface p-4 text-sm'
const inputClass =
  'w-full h-12 px-4 rounded-control border border-line bg-surface text-ink focus-visible:border-primary'
const submitClass = 'min-h-12 px-6 rounded-control bg-primary text-on-primary font-medium disabled:opacity-60'
const errorClass = 'rounded-control bg-coral-50 px-4 py-3 text-coral-600'
const noteClass = 'rounded-control bg-primary-soft px-4 py-3 text-primary-ink'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="min-w-0 text-end break-words text-ink">{children}</dd>
    </div>
  )
}

export function ProfilePage() {
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const navigate = useNavigate()
  const { setUserNames } = useAuth()
  const nameOf = (x: { name: string; nameAr: string } | null) => (x && (isAr ? x.nameAr || x.name : x.name)) || '—'

  const [profile, setProfile] = useState<PosProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  // One change at a time: a new password replaces the token the other request would use
  const [busy, setBusy] = useState<'names' | 'password' | null>(null)

  const [names, setNames] = useState({ name: '', nameAr: '' })
  const [namesError, setNamesError] = useState<string | null>(null)
  const [namesSaved, setNamesSaved] = useState(false)

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' })
  const [showPasswords, setShowPasswords] = useState(false)
  const [passwordError, setPasswordError] = useState<{ field: PasswordField | null; text: string } | null>(null)
  const [passwordSaved, setPasswordSaved] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    apiClient
      .get('/profile', { signal: controller.signal })
      .then((res) => {
        const data = res.data.data.profile as PosProfile
        setProfile(data)
        setNames({ name: data.name, nameAr: data.nameAr })
        setLoading(false)
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        const data = (err as ApiErrorShape).response?.data
        setError((isAr ? data?.messageAr : data?.message) ?? t('orders.loadError'))
        setLoading(false)
      })
    return () => controller.abort()
  }, [retry, isAr, t])

  async function saveNames(e: FormEvent) {
    e.preventDefault()
    setNamesError(null)
    setNamesSaved(false)
    setBusy('names')
    try {
      const res = await apiClient.put('/profile', { name: names.name.trim(), nameAr: names.nameAr.trim() })
      const saved = res.data.data.profile as PosProfile
      setProfile(saved)
      setNames({ name: saved.name, nameAr: saved.nameAr })
      setUserNames({ name: saved.name, nameAr: saved.nameAr })
      setNamesSaved(true)
    } catch (err) {
      const data = (err as ApiErrorShape).response?.data
      setNamesError((isAr ? data?.messageAr : data?.message) ?? t('profile.saveError'))
    } finally {
      setBusy(null)
    }
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault()
    setPasswordError(null)
    setPasswordSaved(false)
    // The server's limits
    if (passwords.newPassword.length < 6 || passwords.newPassword.length > 128) {
      setPasswordError({ field: 'newPassword', text: t('profile.passwordLength') })
      return
    }
    setBusy('password')
    try {
      const res = await apiClient.put('/profile/password', passwords)
      // Every older session has ended; this device goes on with the new token, kept in memory only
      setAccessToken(res.data.data.accessToken as string)
      setPasswords({ currentPassword: '', newPassword: '' })
      setPasswordSaved(true)
    } catch (err) {
      const response = (err as ApiErrorShape).response
      setPasswordError({
        // The new password was checked above, so a 400 is about the current one
        field: response?.status === 400 ? 'currentPassword' : null,
        // Without an answer the password may have changed
        text: (isAr ? response?.data?.messageAr : response?.data?.message) ?? t('profile.passwordUnknown'),
      })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="min-h-screen bg-canvas">
      <OrdersHeader title={t('profile.nav')}>
        {/* The open-shift page sends a cashier with a shift on to the sell screen */}
        <button
          type="button"
          onClick={() => navigate('/shift/open')}
          className="min-h-11 px-4 rounded-control border border-line text-ink-soft font-medium"
        >
          {t('orders.backToSell')}
        </button>
      </OrdersHeader>

      <div className="mx-auto max-w-2xl space-y-3 p-3">
        {loading ? (
          <div className="py-16 text-center text-sm text-muted">{t('orders.loading')}</div>
        ) : error ? (
          <div className="flex flex-col items-center gap-4 py-16">
            <p role="alert" className="text-coral-600">{error}</p>
            <button type="button" onClick={() => setRetry((n) => n + 1)} className="px-4 py-2 rounded-control bg-primary text-on-primary">
              {t('server.retry')}
            </button>
          </div>
        ) : profile && (
          <>
            <dl className="space-y-2 rounded-card bg-surface p-4 text-sm">
              <Row label={t('profile.name')}><bdi>{profile.name}</bdi></Row>
              <Row label={t('profile.nameAr')}><bdi>{profile.nameAr || '—'}</bdi></Row>
              <Row label={t('profile.email')}><bdi dir="ltr">{profile.email}</bdi></Row>
              <Row label={t('profile.role')}>{nameOf(profile.role)}</Row>
              {/* Only an administrator can have no branch */}
              <Row label={t('profile.branch')}>{profile.branch ? nameOf(profile.branch) : t('profile.allBranches')}</Row>
              <Row label={t('profile.register')}>{nameOf(profile.register)}</Row>
              <Row label={t('profile.shift')}>
                {profile.shift ? (
                  <>
                    <bdi dir="ltr" className="font-mono">{profile.shift.shiftNumber}</bdi>
                    {' · '}
                    <bdi>{formatDateTime(profile.shift.openedAt, isAr)}</bdi>
                  </>
                ) : t('profile.noShift')}
              </Row>
              <Row label={t('profile.lastLogin')}>
                {profile.lastLogin ? <bdi>{formatDateTime(profile.lastLogin, isAr)}</bdi> : '—'}
              </Row>
            </dl>

            <form onSubmit={saveNames} className={cardClass}>
              <h2 className="font-semibold text-ink">{t('profile.editNames')}</h2>
              {(['name', 'nameAr'] as const).map((key) => (
                <label key={key} className="block space-y-1.5 font-medium text-ink-soft">
                  <span className="block">{t(`profile.${key}`)}</span>
                  <input
                    type="text"
                    dir="auto"
                    required={key === 'name'}
                    maxLength={100}
                    value={names[key]}
                    onChange={(e) => {
                      setNames((prev) => ({ ...prev, [key]: e.target.value }))
                      setNamesSaved(false)
                    }}
                    className={inputClass}
                  />
                </label>
              ))}
              <p className="text-xs text-muted">{t('profile.emailHelp')}</p>
              {namesError && <p role="alert" className={errorClass}>{namesError}</p>}
              {namesSaved && <p role="status" className={noteClass}>{t('profile.saved')}</p>}
              <button type="submit" disabled={busy !== null} className={submitClass}>
                {busy === 'names' ? t('profile.saving') : t('profile.save')}
              </button>
            </form>

            <form onSubmit={savePassword} className={cardClass}>
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-semibold text-ink">{t('profile.changePassword')}</h2>
                <button
                  type="button"
                  aria-pressed={showPasswords}
                  onClick={() => setShowPasswords((v) => !v)}
                  className="min-h-11 px-2 text-muted"
                >
                  {t('profile.showPasswords')}
                </button>
              </div>
              {(['currentPassword', 'newPassword'] as const).map((key) => {
                const invalid = passwordError?.field === key
                return (
                  <div key={key} className="space-y-1.5">
                    <label htmlFor={key} className="block font-medium text-ink-soft">{t(`profile.${key}`)}</label>
                    <input
                      id={key}
                      type={showPasswords ? 'text' : 'password'}
                      required
                      dir="ltr"
                      autoComplete={key === 'currentPassword' ? 'current-password' : 'new-password'}
                      aria-invalid={invalid}
                      aria-describedby={invalid ? `${key}Error` : undefined}
                      value={passwords[key]}
                      onChange={(e) => {
                        setPasswords((prev) => ({ ...prev, [key]: e.target.value }))
                        setPasswordSaved(false)
                      }}
                      className={`${inputClass} ${invalid ? 'border-coral-500' : ''}`}
                    />
                    {invalid && <p id={`${key}Error`} role="alert" className="text-coral-600">{passwordError.text}</p>}
                  </div>
                )
              })}
              <p className="text-xs text-muted">{t('profile.passwordHelp')}</p>
              {passwordError && !passwordError.field && <p role="alert" className={errorClass}>{passwordError.text}</p>}
              {passwordSaved && <p role="status" className={noteClass}>{t('profile.passwordChanged')}</p>}
              <button type="submit" disabled={busy !== null} className={submitClass}>
                {busy === 'password' ? t('profile.saving') : t('profile.changePassword')}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
