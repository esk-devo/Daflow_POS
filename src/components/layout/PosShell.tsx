import type { ReactNode } from 'react'
import { ShiftBar } from '../features/shift/ShiftBar'

// Wraps the selling screens with the shift bar on top; on wide screens they fill the height the bar leaves
export function PosShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas flex flex-col lg:h-screen">
      <ShiftBar />
      <main className="flex-1 min-h-0">{children}</main>
    </div>
  )
}
