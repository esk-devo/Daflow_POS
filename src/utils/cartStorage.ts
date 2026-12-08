import type { CartCustomer, CartLine } from '../types'

const STORAGE_KEY = 'daflow_pos_cart'

// The quote is never stored: its prices may be stale
export interface StoredCart {
  // Owner of the cart: another cashier must never receive it
  userId: string
  lines: CartLine[]
  discountId?: string
  customer?: CartCustomer
  // Sale sent without a clear answer: the customer is locked
  saleSent?: boolean
  idempotencyKey: string
}

// Storage can be unavailable or full, so every access is guarded
export function loadCart(): StoredCart | null {
  try {
    const cart = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as StoredCart | null
    return cart && Array.isArray(cart.lines) && typeof cart.idempotencyKey === 'string' ? cart : null
  } catch {
    return null
  }
}

export function saveCart(cart: StoredCart) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart))
  } catch {
    // The cart still works in memory
  }
}

export function removeStoredCart() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing to do
  }
}
