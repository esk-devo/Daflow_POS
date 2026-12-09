// Language and theme switches of the top bar.
// The storage keys are the ones already read at start-up (i18n/index.ts and the script in index.html).
import i18n from '../i18n'

const LANG_KEY = 'daflow_pos_lang'
const THEME_KEY = 'daflow_pos_theme'

// The page direction follows the language, so English is laid out left-to-right
export function applyDirection(lng: string) {
  document.documentElement.lang = lng
  document.documentElement.dir = lng === 'ar' ? 'rtl' : 'ltr'
}

export function setLanguage(lng: 'ar' | 'en') {
  void i18n.changeLanguage(lng)
  applyDirection(lng)
  try {
    localStorage.setItem(LANG_KEY, lng)
  } catch {
    /* storage unavailable: the language still applies for this session */
  }
}

export function isDark(): boolean {
  return document.documentElement.classList.contains('dark')
}

export function setDark(dark: boolean) {
  document.documentElement.classList.toggle('dark', dark)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#091316' : '#F1F5F4')
  try {
    localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light')
  } catch {
    /* storage unavailable: the theme still applies for this session */
  }
}
