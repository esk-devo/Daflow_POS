import type { ReactNode } from 'react'

// Small pill for short facts such as stock left. Always carries text, never colour alone
export function Badge({ children }: { children: ReactNode }) {
  return <span className="badge">{children}</span>
}
