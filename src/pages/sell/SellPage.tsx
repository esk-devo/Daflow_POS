import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiClient } from '../../utils/apiClient'
import { useCart } from '../../context/CartContext'
import { rememberCurrency } from '../../utils/customers'
import { CategoryBar } from '../../components/features/sell/CategoryBar'
import { ScanInput } from '../../components/features/sell/ScanInput'
import { ProductCard } from '../../components/features/sell/ProductCard'
import CartPanel from '../../components/features/sell/CartPanel'
import { ProductDetailsDialog } from '../../components/features/sell/ProductDetailsDialog'
import { PaymentModal, SaleSuccessDialog, type SaleResult } from '../../components/features/sell/PaymentModal'
import { DiscountDialog } from '../../components/features/sell/DiscountDialog'
import { CustomerPickerDialog } from '../../components/features/sell/CustomerPickerDialog'
import { BundleCard } from '../../components/features/sell/BundleCard'
import { BundleDetailsDialog } from '../../components/features/sell/BundleDetailsDialog'
import type { PosProduct, PosBundle, PosCategory } from '../../types'

export default function SellPage() {
  const { t, i18n } = useTranslation()
  const { setCatalogMeta, addProduct, addBundle, clearCart, catalogMeta, discountId, setDiscountId, customer, setCustomer, saleSent } = useCart()
  const [paying, setPaying] = useState(false)
  const [discountsOpen, setDiscountsOpen] = useState(false)
  const [customersOpen, setCustomersOpen] = useState(false)
  // A count, because quick scans can overlap
  const [pendingScans, setPendingScans] = useState(0)
  const [sale, setSale] = useState<SaleResult | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<string | undefined>()
  const [searchText, setSearchText] = useState('')
  // The trimmed text that is sent, 300ms after the last key
  const [search, setSearch] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const [detailsProduct, setDetailsProduct] = useState<PosProduct | null>(null)

  const [products, setProducts] = useState<PosProduct[]>([])
  const [bundles, setBundles] = useState<PosBundle[]>([])
  const [detailsBundle, setDetailsBundle] = useState<PosBundle | null>(null)
  const [categories, setCategories] = useState<PosCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | undefined>()

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText.trim()), 300)
    return () => clearTimeout(timer)
  }, [searchText])

  // The catalog and bundles don't depend on the filters, so they are loaded once
  const catalogLoaded = useRef(false)
  useEffect(() => {
    // Cancels the previous request so a slow reply can't overwrite a newer one
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      setLoading(true)
      setError(undefined)
      try {
        const [catRes, prodRes, bndRes] = await Promise.all([
          catalogLoaded.current ? null : apiClient.get('/catalog', { signal }),
          // Undefined params are not sent
          apiClient.get('/products', {
            params: { limit: 24, page: 1, category: selectedCategory, search: search || undefined },
            signal,
          }),
          catalogLoaded.current ? null : apiClient.get('/bundles', { signal }),
        ])
        if (signal.aborted) return
        if (catRes && bndRes) {
          const cd = catRes.data.data
          setCatalogMeta({
            paymentMethods: cd.paymentMethods,
            discounts: cd.discounts,
            currency: cd.currency,
          })
          rememberCurrency(cd.currency)
          setCategories(cd.categories)
          setBundles(bndRes.data.data.bundles)
          catalogLoaded.current = true
        }
        setProducts(prodRes.data.data.products)
      } catch (err) {
        // Axios reports an aborted request as CanceledError
        if (signal.aborted || (err as { name?: string }).name === 'CanceledError') return
        setError('تعذّر تحميل المنتجات')
      } finally {
        // An aborted request must not hide the newer request's loading state
        if (!signal.aborted) setLoading(false)
      }
    }
    load()
    return () => controller.abort()
  }, [setCatalogMeta, selectedCategory, search])

  // Used by the scanner and the details popup; a scan that needs a choice opens the popup
  const handleAdd = (p: PosProduct, variationId?: string) => {
    if (p.hasVariations && !variationId) {
      setDetailsProduct(p)
      return
    }
    addProduct(p._id, variationId)
  }

  // The scanner types into the focused element, so focus returns to the scan input
  const scanRef = useRef<HTMLInputElement>(null)
  const modalOpen = paying || !!sale || !!detailsProduct || discountsOpen || !!detailsBundle
  useEffect(() => {
    if (!modalOpen) scanRef.current?.focus()
  }, [modalOpen])

  return (
    <div
      className="flex h-[calc(100vh-56px)] overflow-hidden lg:h-full"
      // Otherwise the Enter of the next scan would press the last clicked button again
      // The search box keeps its focus while the cashier types in it
      onClick={() => {
        if (!modalOpen && document.activeElement !== searchRef.current) scanRef.current?.focus()
      }}
    >
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="flex shrink-0 flex-wrap items-start gap-2 px-3 pt-3">
          <ScanInput
            inputRef={scanRef}
            onFound={handleAdd}
            onPendingChange={(delta) => setPendingScans((n) => n + delta)}
          />
          {/* Not a form: Enter does nothing here */}
          <div className="relative min-w-48 flex-1">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              className="pointer-events-none absolute start-3 top-3 size-4 text-muted"
            >
              <path d="M20 20l-4-4M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0z" />
            </svg>
            <input
              ref={searchRef}
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              aria-label={t('search.label')}
              placeholder={t('search.label')}
              autoComplete="off"
              className="w-full h-10 ps-9 pe-10 rounded-control border border-line bg-surface text-sm text-ink focus-visible:border-primary"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => {
                  setSearchText('')
                  searchRef.current?.focus()
                }}
                aria-label={t('search.clear')}
                className="absolute end-0 top-0 size-10 text-xl text-ink-soft"
              >
                ×
              </button>
            )}
          </div>
        </div>
        <CategoryBar categories={categories} selected={selectedCategory} onSelect={setSelectedCategory} />
        <div className="flex-1 overflow-y-auto p-3">
          {/* Bundles have no category or search filter, so they keep their own strip */}
          {bundles.length > 0 && (
            <section aria-labelledby="bundles-title" className="mb-3">
              <h2 id="bundles-title" className="mb-2 text-start text-sm font-medium text-ink-soft">
                {i18n.language === 'ar' ? 'العروض' : 'Bundles'}
              </h2>
              <div className="flex gap-3 overflow-x-auto pb-1">
                {bundles.map((b) => <BundleCard key={b._id} bundle={b} onOpen={setDetailsBundle} />)}
              </div>
            </section>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {loading ? (
              <div className="col-span-full flex items-center justify-center py-16 text-muted text-sm">
                جارٍ التحميل...
              </div>
            ) : error ? (
              <div className="col-span-full flex flex-col items-center justify-center gap-4 py-16">
                <p className="text-coral-600">{error}</p>
                <button onClick={() => window.location.reload()} className="px-4 py-2 rounded-control bg-primary text-on-primary">
                  إعادة المحاولة
                </button>
              </div>
            ) : products.length === 0 ? (
              <p className="col-span-full text-center text-muted py-16">{t('search.empty')}</p>
            ) : (
              products.map((p) => <ProductCard key={p._id} product={p} onOpen={setDetailsProduct} />)
            )}
          </div>
        </div>
      </div>

      <div className="w-72 shrink-0 border-s border-line bg-surface flex flex-col">
        <CartPanel
          bundles={bundles}
          scanPending={pendingScans > 0}
          onCheckout={() => setPaying(true)}
          onOpenDiscounts={() => setDiscountsOpen(true)}
          onOpenCustomers={() => setCustomersOpen(true)}
        />
      </div>

      {paying && catalogMeta && (
        <PaymentModal
          paymentMethods={catalogMeta.paymentMethods}
          onSuccess={(result) => {
            clearCart()
            setPaying(false)
            setSale(result)
          }}
          onClose={() => setPaying(false)}
        />
      )}

      {sale && <SaleSuccessDialog sale={sale} onClose={() => setSale(null)} />}

      {discountsOpen && catalogMeta && (
        <DiscountDialog
          discounts={catalogMeta.discounts}
          selectedId={discountId}
          currency={i18n.language === 'ar' ? catalogMeta.currency.symbolAr : catalogMeta.currency.symbol}
          onPick={(id) => {
            setDiscountId(id)
            setDiscountsOpen(false)
          }}
          onClose={() => setDiscountsOpen(false)}
        />
      )}

      {customersOpen && !saleSent && (
        <CustomerPickerDialog
          selectedId={customer?._id}
          onPick={(picked) => {
            setCustomer(picked)
            setCustomersOpen(false)
          }}
          onClose={() => setCustomersOpen(false)}
        />
      )}

      {detailsBundle && (
        <BundleDetailsDialog
          bundle={detailsBundle}
          onAdd={(choices) => {
            addBundle(detailsBundle._id, choices)
            setDetailsBundle(null)
          }}
          onClose={() => setDetailsBundle(null)}
        />
      )}

      {detailsProduct && (
        <ProductDetailsDialog
          // A scan may replace the product: start without a selection
          key={detailsProduct._id}
          product={detailsProduct}
          onAdd={(variationId) => {
            handleAdd(detailsProduct, variationId)
            setDetailsProduct(null)
          }}
          onClose={() => setDetailsProduct(null)}
        />
      )}
    </div>
  )
}
