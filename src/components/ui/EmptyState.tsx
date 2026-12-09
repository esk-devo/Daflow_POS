import type { ReactNode } from 'react'

interface Props {
  title: string
  // Optional extra line under the title
  description?: string
  // Optional action, such as a retry button
  action?: ReactNode
  // Errors are announced right away; plain empty states are not
  tone?: 'neutral' | 'error'
}

// Empty and error states share one centred layout
export function EmptyState({ title, description, action, tone = 'neutral' }: Props) {
  return (
    <div
      role={tone === 'error' ? 'alert' : undefined}
      className="flex flex-col items-center justify-center gap-3 px-4 py-12 text-center"
    >
      <p className={`text-sm font-medium ${tone === 'error' ? 'text-coral-600' : 'text-muted'}`}>{title}</p>
      {description && <p className="text-xs text-muted">{description}</p>}
      {action}
    </div>
  )
}
