const STORAGE_KEY = 'daflow_pos_expense'

// A new expense sent without a clear answer; while it exists the add form is locked
export interface PendingExpense {
  // Owner: another cashier must never receive it
  userId: string
  title: string
  amount: string
  category: string
  notes: string
  idempotencyKey: string
}

// Storage can be unavailable or full, so every access is guarded
export function loadPendingExpense(): PendingExpense | null {
  try {
    const pending = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as PendingExpense | null
    return pending && typeof pending.idempotencyKey === 'string' ? pending : null
  } catch {
    return null
  }
}

export function savePendingExpense(pending: PendingExpense) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pending))
  } catch {
    // The form still stays locked while it is open
  }
}

export function removePendingExpense() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing to do
  }
}
