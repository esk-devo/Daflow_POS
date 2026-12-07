import type { ReactNode } from 'react'

// Same look as the shift bar, for the screens that work without a shift
export function OrdersHeader({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 bg-surface border-b border-line px-4 py-3">
      <h1 className="font-semibold text-ink">{title}</h1>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}
