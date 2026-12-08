import { createContext, useContext, useState, useCallback, useEffect, useRef, type ReactNode } from 'react'
import type { CartBundleLine, CartCustomer, CartLine, PosDiscount, PosQuote, PosCurrency, PosPaymentMethod } from '../types'
import i18n from '../i18n'
import { apiClient } from '../utils/apiClient'
import { useAuth } from './AuthContext'
import { loadCart, removeStoredCart, saveCart } from '../utils/cartStorage'

// Generates a random idempotency key (used per unique cart state)
export function makeIdempKey(): string {
  return Math.random().toString(36).slice(2, 10) + '-' + Date.now().toString(36)
}

// Stable identity of a cart line (also works on quote lines)
export function cartLineKey(line: {
  productId?: string
  variationId?: string | null
  bundleId?: string
  choices?: CartBundleLine['choices']
}): string {
  if (!line.bundleId) return `product:${line.productId}:${line.variationId ?? ''}`
  // The same bundle with other choices is another line
  const choices = (line.choices ?? []).map(c => `${c.itemIndex}=${c.variationId}`).sort()
  return `bundle:${line.bundleId}:${choices.join(',')}`
}

// The cart as the quote and the checkout both send it
export function toSaleBody(lines: CartLine[], discountId?: string) {
  const items = lines
    .filter((l): l is import('../types').CartProductLine => l.type === 'product')
    .map(({ productId, variationId, quantity }) => ({ productId, variationId, quantity }))
  const bundles = lines
    .filter((l): l is import('../types').CartBundleLine => l.type === 'bundle')
    .map(({ bundleId, quantity, choices }) => ({ bundleId, quantity, choices }))
  return { items, bundles, discountId: discountId || undefined }
}

interface CatalogMeta {
  paymentMethods: PosPaymentMethod[]
  discounts: PosDiscount[]
  currency: PosCurrency
}

interface CartState {
  lines: CartLine[]
  discountId?: string
  // Sent only with the sale: not part of the quote or of the idempotency key
  customer?: CartCustomer
  // Sale sent without a clear answer: the customer must not change while its key is retried
  saleSent?: boolean
  idempKey: string
}

interface CartContextValue {
  // Cart lines
  lines: CartLine[]
  addProduct: (productId: string, variationId?: string) => void
  addBundle: (bundleId: string, choices: { itemIndex: number; variationId: string }[]) => void
  removeLine: (key: string) => void
  changeQty: (key: string, delta: number) => void
  clearCart: () => void

  // Discount
  discountId?: string
  setDiscountId: (id?: string) => void

  // Customer; undefined for a walk-in sale
  customer?: CartCustomer
  setCustomer: (customer?: CartCustomer) => void
  saleSent: boolean
  setSaleSent: (sent: boolean) => void

  // Idempotency key — reset when cart contents change
  idempKey: string
  regenerateKey: () => void

  // Quote
  quote?: PosQuote
  quoteLoading: boolean
  quoteError?: string
  refreshQuote: () => void

  // Catalog meta (loaded once from /catalog)
  catalogMeta?: CatalogMeta
  setCatalogMeta: (meta: CatalogMeta) => void
}

const CartContext = createContext<CartContextValue | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const userId = useAuth().session?.user._id
  // Restores the saved cart, with its key, after a reload or a return to /sell
  const [state, setState] = useState<CartState>(() => {
    const saved = loadCart()
    return saved && saved.userId === userId
      ? { lines: saved.lines, discountId: saved.discountId, customer: saved.customer, saleSent: saved.saleSent, idempKey: saved.idempotencyKey }
      : { lines: [], discountId: undefined, idempKey: makeIdempKey() }
  })
  const [quote, setQuote] = useState<PosQuote | undefined>()
  const [quoteLoading, setQuoteLoading] = useState(false)
  const [quoteError, setQuoteError] = useState<string | undefined>()
  const [catalogMeta, setCatalogMeta] = useState<CatalogMeta | undefined>()

  // Debounce quote calls
  const quoteTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Cancels the previous quote request so a slow reply can't overwrite a newer one
  const abortRef = useRef<AbortController | null>(null)

  const fetchQuote = useCallback((lines: CartLine[], discountId?: string) => {
    if (lines.length === 0) {
      setQuote(undefined)
      setQuoteError(undefined)
      return
    }
    if (quoteTimer.current) clearTimeout(quoteTimer.current)
    quoteTimer.current = setTimeout(async () => {
      if (abortRef.current) abortRef.current.abort()
      const controller = new AbortController()
      abortRef.current = controller
      setQuoteLoading(true)
      setQuoteError(undefined)
      try {
        const body = toSaleBody(lines, discountId)
        const res = await apiClient.post('/sales/quote', body, {
          signal: controller.signal,
          // A hung quote must end in an error, which offers "Clear cart"
          timeout: 15_000,
        })
        const answer: PosQuote = res.data.data.quote
        // Bundle lines don't name their choices, so each takes a sent entry with the same bundle and
        // quantity. Order doesn't matter: choices change neither the price, name nor image of a bundle line
        const unmatched = [...body.bundles]
        setQuote({
          ...answer,
          lines: answer.lines.map(l => {
            if (l.kind !== 'bundle') return l
            const i = unmatched.findIndex(b => b.bundleId === l.bundleId && b.quantity === l.quantity)
            return i < 0 ? l : { ...l, choices: unmatched.splice(i, 1)[0].choices }
          }),
        })
      } catch (err: unknown) {
        // Axios reports an aborted request as CanceledError
        if ((err as { name?: string }).name === 'CanceledError') return
        const e = err as { response?: { data?: { messageAr?: string; message?: string } } }
        const ar = i18n.language === 'ar'
        setQuoteError(
          (ar ? e.response?.data?.messageAr : e.response?.data?.message) ??
            (ar ? 'خطأ في حساب الإجمالي' : 'Could not calculate the total'),
        )
      } finally {
        // An aborted request must not hide the newer request's loading state
        if (abortRef.current === controller) setQuoteLoading(false)
      }
    }, 400)
  }, [])

  // Save every change; an empty cart is not kept
  useEffect(() => {
    if (!userId) return
    if (state.lines.length === 0 && !state.discountId) removeStoredCart()
    else {
      const { lines, discountId, customer, saleSent, idempKey } = state
      saveCart({ userId, lines, discountId, customer, saleSent, idempotencyKey: idempKey })
    }
  }, [state, userId])

  // Quote a restored cart once, on mount
  const restored = useRef(state)
  useEffect(() => {
    fetchQuote(restored.current.lines, restored.current.discountId)
  }, [fetchQuote])

  // When cart contents change, reset the idempKey and re-quote
  const updateCart = useCallback((updater: (prev: CartState) => Partial<CartState>) => {
    setState(prev => {
      const patch = updater(prev)
      // A tap on a line that is already gone changes nothing
      if (Object.keys(patch).length === 0) return prev
      // Contents changed → new idempKey
      const contentsChanged =
        patch.lines !== undefined ||
        ('discountId' in patch && patch.discountId !== prev.discountId)
      const next: CartState = { ...prev, ...patch, idempKey: contentsChanged ? makeIdempKey() : prev.idempKey }
      // An emptied cart drops its discount and customer, so the next sale doesn't get them
      if (next.lines.length === 0) {
        next.discountId = undefined
        next.customer = undefined
        next.saleSent = false
      }
      fetchQuote(next.lines, next.discountId)
      return next
    })
  }, [fetchQuote])

  const addProduct = useCallback((productId: string, variationId?: string) => {
    updateCart(prev => {
      const idx = prev.lines.findIndex(
        l => l.type === 'product' && l.productId === productId && l.variationId === variationId
      )
      if (idx >= 0) {
        const lines = [...prev.lines]
        const line = lines[idx] as import('../types').CartProductLine
        lines[idx] = { ...line, quantity: line.quantity + 1 }
        return { lines }
      }
      return { lines: [...prev.lines, { type: 'product', productId, variationId, quantity: 1 }] }
    })
  }, [updateCart])

  const addBundle = useCallback((bundleId: string, choices: { itemIndex: number; variationId: string }[]) => {
    updateCart(prev => {
      const key = cartLineKey({ bundleId, choices })
      const index = prev.lines.findIndex(l => cartLineKey(l) === key)
      if (index < 0) return { lines: [...prev.lines, { type: 'bundle', bundleId, quantity: 1, choices }] }
      const lines = [...prev.lines]
      lines[index] = { ...lines[index], quantity: lines[index].quantity + 1 }
      return { lines }
    })
  }, [updateCart])

  // Both look the line up in the latest state, never by its position on screen
  const removeLine = useCallback((key: string) => {
    updateCart(prev => {
      const index = prev.lines.findIndex(l => cartLineKey(l) === key)
      if (index < 0) return {}
      return { lines: prev.lines.filter((_, i) => i !== index) }
    })
  }, [updateCart])

  const changeQty = useCallback((key: string, delta: number) => {
    updateCart(prev => {
      const index = prev.lines.findIndex(l => cartLineKey(l) === key)
      if (index < 0) return {}
      const lines = [...prev.lines]
      const newQty = lines[index].quantity + delta
      if (newQty <= 0) return { lines: lines.filter((_, i) => i !== index) }
      lines[index] = { ...lines[index], quantity: newQty }
      return { lines }
    })
  }, [updateCart])

  // New key for the same contents, when the server says the key is taken
  const regenerateKey = useCallback(() => {
    setState(prev => ({ ...prev, idempKey: makeIdempKey() }))
  }, [])

  const clearCart = useCallback(() => {
    if (quoteTimer.current) clearTimeout(quoteTimer.current)
    // Removed right away: the provider may be unmounted when a sale's answer arrives
    removeStoredCart()
    setState({ lines: [], discountId: undefined, idempKey: makeIdempKey() })
    setQuote(undefined)
    setQuoteError(undefined)
  }, [])

  // Quotes the same cart again (same idempotency key), e.g. after a price change
  const refreshQuote = useCallback(() => {
    if (state.lines.length === 0) return
    setQuoteLoading(true)
    fetchQuote(state.lines, state.discountId)
  }, [fetchQuote, state.lines, state.discountId])

  const setDiscountId = useCallback((id?: string) => {
    updateCart(() => ({ discountId: id }))
  }, [updateCart])

  // Neither a new key nor a new quote
  const setCustomer = useCallback((customer?: CartCustomer) => {
    setState(prev => ({ ...prev, customer }))
  }, [])

  const setSaleSent = useCallback((saleSent: boolean) => {
    setState(prev => ({ ...prev, saleSent }))
  }, [])

  return (
    <CartContext.Provider value={{
      lines: state.lines,
      addProduct, addBundle, removeLine, changeQty, clearCart,
      discountId: state.discountId, setDiscountId,
      customer: state.customer, setCustomer,
      saleSent: !!state.saleSent, setSaleSent,
      idempKey: state.idempKey, regenerateKey,
      quote, quoteLoading, quoteError, refreshQuote,
      catalogMeta, setCatalogMeta,
    }}>
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}
