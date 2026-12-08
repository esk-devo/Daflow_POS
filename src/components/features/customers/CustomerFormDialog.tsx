import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { apiClient } from '../../../utils/apiClient'
import { imageUrl } from '../../../utils/imageUrl'
import type { PosCustomer } from '../../../types'

interface Props {
  // Without a customer the dialog creates one
  customer?: PosCustomer
  onSaved: (customer: PosCustomer) => void
  onClose: () => void
}

type ApiError = { response?: { data?: { message?: string; messageAr?: string } } }
// What failed, kept as is so the text follows the screen language
type Failure = 'badType' | 'tooLarge' | 'unknown' | { message?: string; messageAr?: string }

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_PHOTO_BYTES = 3 * 1024 * 1024

const inputClass =
  'w-full h-11 px-3 rounded-control border border-line bg-surface text-ink focus-visible:border-primary'

export function CustomerFormDialog({ customer, onSaved, onClose }: Props) {
  const { t, i18n } = useTranslation()
  const isAr = i18n.language === 'ar'
  const dialogRef = useRef<HTMLFormElement>(null)
  const [fields, setFields] = useState({
    name: customer?.name ?? '',
    phone: customer?.phone ?? '',
    secondaryPhone: customer?.secondaryPhone ?? '',
    email: customer?.email ?? '',
    customerType: customer?.customerType ?? 'individual',
    companyName: customer?.companyName ?? '',
    taxNumber: customer?.taxNumber ?? '',
    notes: customer?.notes ?? '',
  })
  // The current path, a new data URL, or '' for no photo
  const [avatar, setAvatar] = useState(customer?.avatar ?? '')
  const [pending, setPending] = useState(false)
  const pendingRef = useRef(false)
  const [failure, setFailure] = useState<Failure | null>(null)

  // The dialog stays open while the customer is being saved
  const close = useCallback(() => {
    if (!pendingRef.current) onClose()
  }, [onClose])

  useEffect(() => {
    dialogRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [close])

  function pickPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    // So the same file can be picked again
    e.target.value = ''
    if (!file) return
    if (!PHOTO_TYPES.includes(file.type)) return setFailure('badType')
    if (file.size > MAX_PHOTO_BYTES) return setFailure('tooLarge')
    setFailure(null)
    const reader = new FileReader()
    reader.onload = () => setAvatar(reader.result as string)
    reader.readAsDataURL(file)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (pendingRef.current) return
    pendingRef.current = true
    setPending(true)
    setFailure(null)
    try {
      // Blank fields are sent too, so they clear on edit; phones go as typed
      const options = { timeout: 30_000 }
      const res = customer
        ? await apiClient.put(`/customers/${customer._id}`, { ...fields, avatar }, options)
        : await apiClient.post('/customers', { ...fields, avatar: avatar || undefined }, options)
      onSaved(res.data.data.customer)
      onClose()
    } catch (err) {
      const data = (err as ApiError).response?.data
      // No answer, or one without a message: it may have been saved
      setFailure(data?.message || data?.messageAr ? data : 'unknown')
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }

  const errorText = (f: Failure) => {
    if (f === 'badType') return t('customers.badPhotoType')
    if (f === 'tooLarge') return t('customers.photoTooLarge')
    if (f === 'unknown') return t('customers.saveUnknown')
    return (isAr ? f.messageAr : f.message) ?? t('customers.saveUnknown')
  }

  const input = (
    key: Exclude<keyof typeof fields, 'customerType' | 'notes'>,
    props: { type?: string; required?: boolean; maxLength: number; dir?: 'ltr' },
  ) => (
    <label className="block space-y-1">
      <span className="block">{t(`customers.${key}`)}</span>
      <input
        {...props}
        value={fields[key]}
        onChange={(e) => setFields({ ...fields, [key]: e.target.value })}
        className={inputClass}
      />
    </label>
  )

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4">
      <form
        ref={dialogRef}
        tabIndex={-1}
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-form-title"
        className="flex max-h-[90vh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-shell bg-surface p-6 text-sm text-ink-soft shadow-pop outline-none"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="customer-form-title" className="text-start text-xl font-display font-bold text-ink">
            {t(customer ? 'customers.edit' : 'customers.add')}
          </h2>
          <button
            type="button"
            onClick={close}
            disabled={pending}
            aria-label={t('returns.close')}
            className="size-11 shrink-0 rounded-control border border-line text-xl text-ink-soft disabled:opacity-40"
          >
            ×
          </button>
        </div>

        <fieldset disabled={pending} className="space-y-3">
          {input('name', { required: true, maxLength: 100 })}
          {input('phone', { type: 'tel', required: true, maxLength: 20, dir: 'ltr' })}
          {input('secondaryPhone', { type: 'tel', maxLength: 20, dir: 'ltr' })}
          {input('email', { type: 'email', maxLength: 120, dir: 'ltr' })}
          <label className="block space-y-1">
            <span className="block">{t('customers.type')}</span>
            <select
              value={fields.customerType}
              onChange={(e) => setFields({ ...fields, customerType: e.target.value as PosCustomer['customerType'] })}
              className={inputClass}
            >
              <option value="individual">{t('customers.types.individual')}</option>
              <option value="corporate">{t('customers.types.corporate')}</option>
            </select>
          </label>
          {input('companyName', { maxLength: 120 })}
          {input('taxNumber', { maxLength: 40, dir: 'ltr' })}
          <label className="block space-y-1">
            <span className="block">{t('customers.notes')}</span>
            <textarea
              rows={2}
              maxLength={500}
              value={fields.notes}
              onChange={(e) => setFields({ ...fields, notes: e.target.value })}
              className="w-full rounded-control border border-line bg-surface px-3 py-2 text-ink focus-visible:border-primary"
            />
          </label>
          <div className="space-y-2">
            <label className="block space-y-1">
              <span className="block">{t('customers.avatar')}</span>
              <input type="file" accept={PHOTO_TYPES.join(',')} onChange={pickPhoto} className="block w-full" />
            </label>
            {avatar && (
              <div className="flex items-center gap-3">
                <img src={imageUrl(avatar)} alt="" className="size-16 rounded-control object-cover" />
                <button type="button" onClick={() => setAvatar('')} className="min-h-11 px-3 text-coral-600">
                  {t('customers.removePhoto')}
                </button>
              </div>
            )}
          </div>
        </fieldset>

        {failure && (
          <p role="alert" className="rounded-control bg-coral-50 px-4 py-3 text-coral-600">{errorText(failure)}</p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="min-h-12 shrink-0 rounded-control bg-primary text-on-primary font-medium disabled:opacity-40"
        >
          {t(pending ? 'customers.saving' : 'customers.save')}
        </button>
      </form>
    </div>
  )
}
