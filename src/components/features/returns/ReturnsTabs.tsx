import { NavLink } from 'react-router'
import { useTranslation } from 'react-i18next'

const tabClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center px-4 rounded-control font-medium ${
    isActive ? 'bg-primary-soft text-primary-ink' : 'border border-line text-ink-soft'
  }`

// Switches between the new-return lookup and the list of returns
export function ReturnsTabs() {
  const { t } = useTranslation()
  return (
    <nav className="flex gap-2">
      <NavLink to="/returns/new" className={tabClass}>{t('returns.newReturn')}</NavLink>
      <NavLink to="/returns" end className={tabClass}>{t('returns.list')}</NavLink>
    </nav>
  )
}
