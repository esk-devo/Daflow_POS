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

// The stored draft is read again before every write: another tab, or a form opened before the
// lock, must not replace a locked return. While one is locked every write is refused, for its
// own sale too; only releaseReturnDraft ends it. Returns the locked sale's id when refused
export function saveReturnDraft(draft: ReturnDraft): string | null {
  const stored = loadReturnDraft()
  if (stored?.sent) return stored.orderId
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft))
  } catch {
    // The form still works in memory
  }
  return null
}

// The one place a lock ends: the cashier's confirm button, a 201/200, or an answer or lookup
// that settles it. The draft is replaced by next, or removed. A caller holding another sale or
// key changes nothing, so a late answer can't end a newer lock
export function releaseReturnDraft(held: Pick<ReturnDraft, 'orderId' | 'idempotencyKey'>, next?: ReturnDraft) {
  const stored = loadReturnDraft()
  if (stored && (stored.orderId !== held.orderId || stored.idempotencyKey !== held.idempotencyKey)) return
  try {
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing to do
  }
}

// Calls the listener when ANOTHER tab changes the draft; returns the unsubscribe function
export function onReturnDraftChange(listener: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    // A null key means the whole storage was cleared
    if (e.key === STORAGE_KEY || e.key === null) listener()
  }
  window.addEventListener('storage', onStorage)
  return () => window.removeEventListener('storage', onStorage)
}

// For a different cashier signing in
export function removeReturnDraft() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing to do
  }
}
