import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ArrowLeftRight, CheckCircle2, Eye, EyeOff, Lock, Mail, Moon, Receipt, Sun } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { isDark, setDark, setLanguage } from '../../utils/preferences'

// The four currents of the art panel. Colours come from the existing brand scales.
const RIBBONS = [
  { d: 'M-60 318 C 140 210, 300 396, 460 270 S 720 120, 880 206', width: 34, from: 'brand-500', to: 'iris-500', opacity: 0.9 },
  { d: 'M-60 360 C 120 280, 330 438, 490 318 S 730 196, 880 272', width: 20, from: 'brand-500', to: 'iris-400', opacity: 0.55 },
  { d: 'M-60 246 C 210 150, 290 318, 480 214 S 700 70, 880 128', width: 12, from: 'mango-300', to: 'mango-500', opacity: 0.85 },
  { d: 'M-60 404 C 180 340, 360 470, 520 366 S 760 268, 880 330', width: 6, from: 'iris-400', to: 'brand-500', opacity: 0.45 },
]

// Full class names, so Tailwind emits the colour variables
const STOPS: Record<string, string> = {
  'brand-500': 'text-brand-500',
  'iris-500': 'text-iris-500',
  'iris-400': 'text-iris-400',
  'mango-300': 'text-mango-300',
  'mango-500': 'text-mango-500',
}

function Ribbons({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 820 480" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <defs>
        {RIBBONS.map((r, i) => (
          <linearGradient key={i} id={`rb-${uid}-${i}`} x1="0" y1="0" x2="820" y2="0" gradientUnits="userSpaceOnUse">
            <stop stopColor="currentColor" className={STOPS[r.from]} />
            <stop offset="1" stopColor="currentColor" className={STOPS[r.to]} />
          </linearGradient>
        ))}
      </defs>
      <g className="login-drift">
        {RIBBONS.map((r, i) => (
          <path
            key={r.d}
            d={r.d}
            fill="none"
            stroke={`url(#rb-${uid}-${i})`}
            strokeWidth={r.width}
            strokeLinecap="round"
            strokeOpacity={r.opacity}
          />
        ))}
      </g>
    </svg>
  )
}

// A status card floating over the art; wording only, no figures
function StatusChip({
  icon,
  title,
  detail,
  className,
  tone,
  delay,
}: {
  icon: ReactNode
  title: string
  detail: string
  className: string
  tone: 'brand' | 'mango' | 'iris'
  delay: string
}) {
  const toneClass = {
    brand: 'bg-primary-soft text-primary-ink',
    mango: 'bg-mango-50 text-mango-600 dark:bg-mango-500/15 dark:text-mango-300',
    iris: 'bg-iris-50 text-iris-600 dark:bg-iris-500/15 dark:text-iris-400',
  }[tone]
  return (
    <div
      style={{ animationDelay: delay }}
      className={`login-float absolute flex items-center gap-3 rounded-[16px] border border-line bg-surface/90 p-3 pe-5 shadow-[var(--shadow-pop)] backdrop-blur-md ${className}`}
    >
      <span className={`flex size-9 items-center justify-center rounded-[10px] ${toneClass}`}>{icon}</span>
      <span>
        <span className="block text-sm font-medium text-ink">{title}</span>
        <span className="block text-xs font-medium text-muted">{detail}</span>
      </span>
    </div>
  )
}

export function LoginPage() {
  const { t, i18n } = useTranslation()
  const { login } = useAuth()
  const navigate = useNavigate()
  const isAr = i18n.language === 'ar'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [dark, setDarkState] = useState(isDark)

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

  const headlineWords = t('login.headline').split(' ')

  return (
    <div className="flex min-h-screen bg-canvas p-3">
      {/* Art panel: desktop only */}
      <div className="relative hidden flex-1 overflow-hidden rounded-shell border border-line bg-gradient-to-br from-brand-50 via-surface to-mango-50 lg:flex lg:flex-col dark:from-surface-2 dark:via-surface dark:to-surface-2">
        <Ribbons className="pointer-events-none absolute inset-x-0 top-[4%] h-[60%] w-full" />

        <div className="relative z-10 flex flex-1 flex-col justify-between p-12">
          <div className="font-display text-2xl font-bold text-primary">{t('common.appName')}</div>
          <div className="max-w-xl">
            <h2 className="font-display text-5xl font-semibold leading-[1.1] text-ink xl:text-6xl">
              {headlineWords.map((word, i) => (
                <span key={`${word}-${i}`} className="me-[0.25em] inline-block">
                  {word}
                </span>
              ))}
            </h2>
            <p className="mt-5 max-w-md text-base leading-relaxed text-ink-soft">{t('login.heroDesc')}</p>
          </div>
        </div>

        <StatusChip
          tone="brand"
          icon={<Receipt className="size-[18px]" />}
          title={t('login.chipShiftOpen')}
          detail={t('login.chipShiftOpenDetail')}
          className="end-12 top-[13%]"
          delay="0s"
        />
        <StatusChip
          tone="mango"
          icon={<CheckCircle2 className="size-[18px]" />}
          title={t('login.chipSale')}
          detail={t('login.chipSaleDetail')}
          className="end-40 top-[29%]"
          delay="-2s"
        />
        <StatusChip
          tone="iris"
          icon={<ArrowLeftRight className="size-[18px]" />}
          title={t('login.chipReturn')}
          detail={t('login.chipReturnDetail')}
          className="end-16 top-[45%]"
          delay="-4s"
        />
      </div>

      {/* Form panel */}
      <div className="relative flex w-full flex-col lg:w-[520px] lg:shrink-0">
        <div className="flex items-center justify-between p-3 sm:p-5 lg:justify-end">
          <div className="font-display text-xl font-bold text-primary lg:hidden">{t('common.appName')}</div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLanguage(isAr ? 'en' : 'ar')}
              lang={isAr ? 'en' : 'ar'}
              className="btn px-3 text-ink-soft hover:bg-surface"
            >
              {isAr ? 'English' : 'العربية'}
            </button>
            <button
              type="button"
              onClick={() => {
                setDark(!dark)
                setDarkState(!dark)
              }}
              aria-pressed={dark}
              aria-label={dark ? t('sell.themeToLight') : t('sell.themeToDark')}
              title={dark ? t('sell.themeToLight') : t('sell.themeToDark')}
              className="btn-icon border-0"
            >
              {dark ? <Sun className="size-5 text-mango-500" /> : <Moon className="size-5" />}
            </button>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center px-4 pb-12 sm:px-12">
          <form onSubmit={handleSubmit} className="w-full max-w-[380px]">
            <h1 className="font-display text-3xl font-semibold leading-tight text-ink">{t('login.title')}</h1>
            <p className="mt-2 text-sm font-medium text-muted">{t('login.subtitle')}</p>

            {error && (
              <div role="alert" className="mt-6 rounded-control bg-coral-50 px-4 py-3 text-sm font-medium text-coral-600">
                {error}
              </div>
            )}

            <div className="mt-8 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="email" className="text-sm font-medium text-ink-soft">{t('login.email')}</label>
                <div className="relative">
                  <Mail aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-faint" />
                  <input
                    id="email"
                    type="email"
                    required
                    autoFocus
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="field h-12 rounded-[14px] px-11 text-start"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="password" className="text-sm font-medium text-ink-soft">{t('login.password')}</label>
                <div className="relative">
                  <Lock aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-faint" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    dir="ltr"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="field h-12 rounded-[14px] px-11 text-start"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? t('login.hidePassword') : t('login.showPassword')}
                    aria-pressed={showPassword}
                    className="absolute right-0 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-[14px] text-muted hover:text-ink"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn btn-primary btn-lg mt-7 w-full rounded-[14px]">
              {loading ? t('login.submitting') : t('login.submit')}
            </button>

            <p className="mt-6 text-center text-sm font-medium text-muted">{t('login.note')}</p>
          </form>
        </div>
      </div>
    </div>
  )
}
