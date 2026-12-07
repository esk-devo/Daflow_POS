import { useTranslation } from 'react-i18next'
import type { PosCategory } from '../../../types'

interface Props {
  categories: PosCategory[]
  selected?: string
  onSelect: (id?: string) => void
}

export function CategoryBar({ categories, selected, onSelect }: Props) {
  const { i18n } = useTranslation()
  const isEn = i18n.language === 'en'

  const categoryButton = (id: string | undefined, label: string) => (
    <button
      key={id ?? 'all'}
      type="button"
      onClick={() => onSelect(id)}
      aria-pressed={selected === id}
      className={`rounded-control text-sm px-3 py-1.5 shrink-0 whitespace-nowrap ${
        selected === id ? 'bg-primary text-on-primary' : 'bg-surface text-ink border border-line'
      }`}
    >
      {label}
    </button>
  )

  return (
    <div className="flex gap-2 overflow-x-auto px-3 py-2 border-b border-line shrink-0 scrollbar-none">
      {categoryButton(undefined, isEn ? 'All' : 'الكل')}
      {categories.map((c) => categoryButton(c._id, isEn ? c.name : c.nameAr))}
    </div>
  )
}
