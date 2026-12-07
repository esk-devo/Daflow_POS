import { useEffect, useState } from 'react'
import { apiClient } from '../../utils/apiClient'
import { useCart } from '../../context/CartContext'
import { CategoryBar } from '../../components/features/sell/CategoryBar'
import { ProductCard } from '../../components/features/sell/ProductCard'
import CartPanel from '../../components/features/sell/CartPanel'
import { VariationPicker } from '../../components/features/sell/VariationPicker'
import { PaymentModal, SaleSuccessDialog, type SaleResult } from '../../components/features/sell/PaymentModal'
import type { PosProduct, PosBundle, PosCategory } from '../../types'

export default function SellPage() {
  const { setCatalogMeta, addProduct, clearCart, catalogMeta } = useCart()
  const [paying, setPaying] = useState(false)
  const [sale, setSale] = useState<SaleResult | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<string | undefined>()
  const [pickerProduct, setPickerProduct] = useState<PosProduct | null>(null)

  const [products, setProducts] = useState<PosProduct[]>([])
  const [, setBundles] = useState<PosBundle[]>([])
  const [categories, setCategories] = useState<PosCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | undefined>()

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(undefined)
      try {
        const [catRes, prodRes, bndRes] = await Promise.all([
          apiClient.get('/catalog'),
          apiClient.get(`/products?limit=24&page=1${selectedCategory ? `&category=${selectedCategory}` : ''}`),
          apiClient.get('/bundles'),
        ])
        if (cancelled) return
        const cd = catRes.data.data
        setCatalogMeta({
          paymentMethods: cd.paymentMethods,
          discounts: cd.discounts,
          currency: cd.currency,
        })
        setCategories(cd.categories)
        setProducts(prodRes.data.data.products)
        setBundles(bndRes.data.data.bundles)
      } catch {
        if (!cancelled) setError('تعذّر تحميل المنتجات')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [setCatalogMeta, selectedCategory])

  const handleAdd = (p: PosProduct) => {
    if (p.hasVariations) {
      setPickerProduct(p)
      return
    }
    addProduct(p._id)
  }

  return (
    <div className="flex h-[calc(100vh-56px)] overflow-hidden">
      <div className="flex-1 flex flex-col overflow-hidden">
        <CategoryBar categories={categories} selected={selectedCategory} onSelect={setSelectedCategory} />
        <div className="flex-1 overflow-y-auto p-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {loading ? (
              <div className="col-span-full flex items-center justify-center py-16 text-muted text-sm">
                جارٍ التحميل...
              </div>
            ) : error && products.length === 0 ? (
              <div className="col-span-full flex flex-col items-center justify-center gap-4 py-16">
                <p className="text-coral-600">{error}</p>
                <button onClick={() => window.location.reload()} className="px-4 py-2 rounded-control bg-primary text-on-primary">
                  إعادة المحاولة
                </button>
              </div>
            ) : products.length === 0 ? (
              <p className="col-span-full text-center text-muted py-16">لا توجد منتجات</p>
            ) : (
              products.map((p) => <ProductCard key={p._id} product={p} onAdd={handleAdd} />)
            )}
          </div>
        </div>
      </div>

      <div className="w-72 shrink-0 border-s border-line bg-surface flex flex-col">
        <CartPanel onCheckout={() => setPaying(true)} />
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

      {pickerProduct && (
        <VariationPicker
          product={pickerProduct}
          onPick={(v) => {
            addProduct(pickerProduct._id, v._id)
            setPickerProduct(null)
          }}
          onClose={() => setPickerProduct(null)}
        />
      )}
    </div>
  )
}
