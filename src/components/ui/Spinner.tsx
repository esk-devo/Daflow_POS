// Loading state: a spinning ring plus a visible text, announced politely to screen readers
export function Spinner({ label }: { label: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 text-sm text-muted">
      <span aria-hidden="true" className="size-5 animate-spin rounded-full border-2 border-line-strong border-t-primary" />
      <span>{label}</span>
    </div>
  )
}
