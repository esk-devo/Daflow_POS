import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import ar from './locales/ar.json'
import en from './locales/en.json'

i18n.use(initReactI18next).init({
  resources: { ar: { translation: ar }, en: { translation: en } },
  lng: localStorage.getItem('daflow_pos_lang') ?? 'ar',
  fallbackLng: 'ar',
  interpolation: { escapeValue: false },
})

// The page is served as rtl; a saved English choice flips it before the first render
if (i18n.language !== 'ar') {
  document.documentElement.lang = i18n.language
  document.documentElement.dir = 'ltr'
}

export default i18n