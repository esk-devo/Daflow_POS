import type { ReturnReason } from '../types'

const STORAGE_KEY = 'daflow_pos_return'

export interface RefundRow {
  id: number
  methodId: string
  amount: string
  reference: string
}

export interface ReturnDraft {
  // Owner of the draft: another cashier must never receive it
  userId: string
  orderId: string
  // Units (or whole bundles) to return, by row key
  quantities: Record<string, number>
  refunds: RefundRow[]
  reason: ReturnReason | ''
  notes: string
  idempotencyKey: string
  // Sent without a final answer: confirming again must repeat exactly these contents
  sent: boolean
}

// Storage can be unavailable or full, so every access is guarded
export function loadReturnDraft(): ReturnDraft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as ReturnDraft | null
    return draft && draft.quantities && Array.isArray(draft.refunds) && typeof draft.idempotencyKey === 'string'
      ? draft
      : null
  } catch {
    return null
  }
}

export function saveReturnDraft(draft: ReturnDraft) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft))
  } catch {
    // The form still works in memory
  }
}

export function removeReturnDraft() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing to do
  }
}
