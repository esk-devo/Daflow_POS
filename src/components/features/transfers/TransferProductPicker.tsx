import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiClient } from '../../../utils/apiClient'
import type { PosProduct } from '../../../types'
import { ProductCard } from '../sell/ProductCard'
import { ProductDetailsDialog } from '../sell/ProductDetailsDialog'

interface Props {
  disabled: boolean
  onAdd: (product: PosProduct, variationId?: string) => void
}

// The sell screen's product search and variation picker, for choosing what to send
export function TransferProductPicker({ disabled, onAdd }: Props) {
  const { t } = useTranslation()
  const [searchText, setSearchText] = useState('')
  // The trimmed text that is sent, 300ms after the last key
  const [search, setSearch] = useState('')
  const [products, setProducts] = useState<PosProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [picked, setPicked] = useState<PosProduct | null>(null)
  const closeDetails = useCallback(() => setPicked(null), [])

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText.trim()), 300)
    return () => clearTimeout(timer)
  }, [searchText])

  useEffect(() => {
    // Cancels the previous request so a slow reply can't overwrite a newer one
    const controller = new AbortController()
    setLoading(true)
    setError(false)
    apiClient
      .get('/products', { params: { limit: 24, page: 1, search: search || undefined }, signal: controller.signal })
      .then((res) => {
        setProducts(res.data.data.products)
        setLoading(false)
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setError(true)
        setLoading(false)
      })
    return () => controller.abort()
  }, [search, retry])

  return (
    <section aria-label={t('transfers.products')}>
      <fieldset disabled={disabled} className="min-w-0 space-y-3 disabled:opacity-50">
        <input
          type="text"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          aria-label={t('search.label')}
          placeholder={t('search.label')}
          autoComplete="off"
          className="w-full h-11 px-3 rounded-control border border-line bg-surface text-sm text-ink focus-visible:border-primary"
        />
        {loading ? (
          <p className="py-16 text-center text-sm text-muted">{t('orders.loading')}</p>
        ) : error ? (
          <div className="flex flex-col items-center gap-4 py-16">
            <p role="alert" className="text-coral-600">{t('orders.loadError')}</p>
            <button type="button" onClick={() => setRetry((n) => n + 1)} className="px-4 py-2 rounded-control bg-primary text-on-primary">
              {t('server.retry')}
            </button>
          </div>
        ) : products.length === 0 ? (
          <p className="py-16 text-center text-muted">{t('search.empty')}</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {products.map((p) => <ProductCard key={p._id} product={p} onOpen={setPicked} />)}
          </div>
        )}
      </fieldset>

      {picked && !disabled && (
        <ProductDetailsDialog
          product={picked}
          addLabel={t('transfers.addItem')}
          ignoreStock
          onAdd={(variationId) => {
            onAdd(picked, variationId)
            setPicked(null)
          }}
          onClose={closeDetails}
        />
      )}
    </section>
  )
}
