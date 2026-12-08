import type { TransferPlace } from '../types'

const STORAGE_KEY = 'daflow_pos_transfer'

export interface TransferDraftItem {
  id: number
  productId: string
  // Only for a product with variations
  variationId?: string
  // Kept only to show the item again after a reload
  name: string
  nameAr: string
  code: string
  attributes: string
  quantity: string
}

export interface TransferDraft {
  // Owner of the draft: another cashier must never receive it
  userId: string
  destination: TransferPlace | null
  items: TransferDraftItem[]
  notes: string
  idempotencyKey: string
  // Sent without a clear answer: the form is locked
  sent: boolean
}

// Storage can be unavailable or full, so every access is guarded
export function loadTransferDraft(): TransferDraft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as TransferDraft | null
    return draft && Array.isArray(draft.items) && typeof draft.idempotencyKey === 'string' ? draft : null
  } catch {
    return null
  }
}

export function saveTransferDraft(draft: TransferDraft) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft))
  } catch {
    // The form still works in memory
  }
}

export function removeTransferDraft() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing to do
  }
}
