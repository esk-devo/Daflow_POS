import type { ReturnLookup, ReturnReason } from '../types'

const STORAGE_KEY = 'daflow_pos_return'

export interface RefundRow {
  id: number
  methodId: string
  amount: string
  reference: string
}

// What the lookup showed when the return was made, to tell later whether it was recorded
export interface SaleSnapshot {
  refundedAmount: number
  // Returnable quantity by line itemId
  returnable: Record<string, number>
}

export const toSnapshot = ({ sale, lines }: ReturnLookup): SaleSnapshot => ({
  refundedAmount: sale.refundedAmount,
  returnable: Object.fromEntries(lines.map((l) => [l.itemId, l.returnable])),
})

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
  // Set while sent
  before?: SaleSnapshot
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

// The sale of this cashier's locked return, when it is not the given one. While there is one,
// no other sale may start a draft: there is a single slot, so it would drop the lock and key
export function lockedElsewhere(userId: string | undefined, orderId: string | undefined): string | null {
  const draft = loadReturnDraft()
  return draft?.sent && draft.userId === userId && draft.orderId !== orderId ? draft.orderId : null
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
