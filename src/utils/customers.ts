import type { PosCurrency, PosSession } from '../types'
import { formatMoney } from './orderFormat'

// Add, edit and delete; administrators pass every check
export const canManageCustomers = (session: PosSession | null) =>
  !!session && (session.user.isAdmin || session.user.permissions.includes('pos_customers:manage'))

const CURRENCY_KEY = 'daflow_pos_currency'

// Customer answers carry no currency and these screens need no shift, so the one of catalog.currency
// is kept when the sell screen loads it
export function rememberCurrency(currency: PosCurrency) {
  try {
    localStorage.setItem(CURRENCY_KEY, JSON.stringify(currency))
  } catch {
    // Amounts are then shown without a symbol
  }
}

function storedCurrency(): PosCurrency | null {
  try {
    return JSON.parse(localStorage.getItem(CURRENCY_KEY) ?? 'null') as PosCurrency | null
  } catch {
    return null
  }
}

export const customerMoney = (amount: number, isAr: boolean) => formatMoney(amount, storedCurrency(), isAr)
