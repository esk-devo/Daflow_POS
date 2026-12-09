import { useTranslation } from 'react-i18next'
import type { PosCategory } from '../../../types'

interface Props {
  categories: PosCategory[]
  selected?: string
  onSelect: (id?: string) => void
}

export function CategoryBar({ categories, selected, onSelect }: Props) {
  const { t, i18n } = useTranslation()
  const isEn = i18n.language === 'en'

  const categoryButton = (id: string | undefined, label: string) => (
    <button
      key={id ?? 'all'}
      type="button"
      onClick={() => onSelect(id)}
      aria-pressed={selected === id}
      className={`btn shrink-0 whitespace-nowrap ${
        selected === id ? 'btn-primary' : 'btn-secondary text-ink'
      }`}
    >
      {label}
    </button>
  )

  return (
    <section aria-labelledby="categories-label" className="shrink-0 px-3 pb-3 pt-3">
      <h2 id="categories-label" className="mb-1.5 text-start text-xs font-semibold text-muted">
        {t('sell.categories')}
      </h2>
      <div className="flex scroll-px-3 gap-2 overflow-x-auto scrollbar-none">
        {categoryButton(undefined, isEn ? 'All' : 'الكل')}
        {categories.map((c) => categoryButton(c._id, isEn ? c.name : c.nameAr))}
      </div>
    </section>
  )
}
