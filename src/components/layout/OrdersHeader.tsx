import type { ReactNode } from 'react'

// Same look as the shift bar, for the screens that work without a shift
export function OrdersHeader({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-3 py-3 sm:px-4">
      <h1 className="min-w-0 font-semibold text-ink">{title}</h1>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}
