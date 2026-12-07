import type { ReactNode } from 'react'
import { ShiftBar } from '../features/shift/ShiftBar'

// Wraps the selling screens with the shift bar on top
export function PosShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <ShiftBar />
      <main className="flex-1">{children}</main>
    </div>
  )
}
