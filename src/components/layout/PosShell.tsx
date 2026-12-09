import type { ReactNode } from 'react'
import { ShiftBar } from '../features/shift/ShiftBar'

// Wraps the selling screen: the shift bar on top, the screen fills the height it leaves
// (dvh, so a phone's address bar does not cut the bottom off)
export function PosShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-dvh flex-col bg-canvas">
      <ShiftBar />
      <main className="min-h-0 flex-1">{children}</main>
    </div>
  )
}
