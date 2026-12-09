import { useState, type FormEvent, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { apiClient } from '../../../utils/apiClient'
import type { PosProduct } from '../../../types'
import { isCoarsePointer } from '../../../utils/pointer'

interface Props {
  inputRef: RefObject<HTMLInputElement | null>
  onFound: (product: PosProduct, variationId?: string) => void
  // +1 when a lookup starts, -1 when it ends
  onPendingChange: (delta: 1 | -1) => void
}

// Barcode scanners type the code and press Enter
export function ScanInput({ inputRef, onFound, onPendingChange }: Props) {
  const { t, i18n } = useTranslation()
  const [error, setError] = useState<string | null>(null)
  // Set by the "Type code" button: lets the on-screen keyboard open for one edit
  const [manual, setManual] = useState(false)
  const coarse = isCoarsePointer()

  function typeCode() {
    flushSync(() => setManual(true))
    inputRef.current?.focus()
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const input = inputRef.current
    const code = input?.value.trim()
    if (!input || !code) return
    // Cleared before the answer, so a quick second scan is not appended to this one
    input.value = ''
    setError(null)
    onPendingChange(1)
    try {
      const res = await apiClient.get('/products/lookup', { params: { code }, timeout: 15_000 })
      const { product, variationId } = res.data.data as { product: PosProduct; variationId: string | null }
      const variation = variationId ? product.variations.find((v) => v._id === variationId) : undefined

      // The lookup also finds inactive variations, which can't be sold
      if (variationId && !variation?.isActive) setError(t('scan.unavailable'))
      else if ((variation ?? product).stock <= 0) setError(t('scan.soldOut'))
      else onFound(product, variationId ?? undefined)
    } catch (err) {
      const data = (err as { response?: { data?: { message?: string; messageAr?: string } } }).response?.data
      setError((i18n.language === 'ar' ? data?.messageAr : data?.message) ?? t('scan.error'))
    } finally {
      onPendingChange(-1)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="w-full space-y-1 md:w-72 md:max-w-full">
      <div className="flex gap-2">
      <div className="relative min-w-0 flex-1">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          className="pointer-events-none absolute start-3 top-3.5 size-4 text-muted"
        >
          <path d="M4 5v14M8 5v14M11 5v14M15 5v14M20 5v14" />
        </svg>
        {/* Codes are typed left-to-right, but start beside the icon in Arabic too */}
        <input
          ref={inputRef}
          id="scanCode"
          type="text"
          dir="ltr"
          autoFocus={!coarse}
          // A hardware scanner still types here; the keyboard stays closed until asked for
          inputMode={manual ? undefined : 'none'}
          onBlur={() => setManual(false)}
          autoComplete="off"
          spellCheck={false}
          aria-label={t('scan.label')}
          placeholder={t('scan.label')}
          className="field px-9 rtl:text-right"
        />
      </div>
        {/* Only useful where there is no physical keyboard */}
        <button type="button" onClick={typeCode} className="btn btn-secondary hidden shrink-0 whitespace-nowrap px-3 pointer-coarse:inline-flex">
          {t('scan.typeCode')}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-coral-600">
          {error}
        </p>
      )}
    </form>
  )
}
