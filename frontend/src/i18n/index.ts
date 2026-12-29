import i18n from "i18next"
import { initReactI18next } from "react-i18next"
import { en } from "./en"
import { gu } from "./gu"
import { hi } from "./hi"
import { mr } from "./mr"

export const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी" },
  { code: "gu", label: "ગુજરાતી" },
  { code: "mr", label: "मराठी" },
] as const

const STORAGE_KEY = "aarambh-lang"

function initialLanguage(): string {
  const saved = localStorage.getItem(STORAGE_KEY)
  return LANGUAGES.some((l) => l.code === saved) && saved ? saved : "en"
}

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
    gu: { translation: gu },
    mr: { translation: mr },
  },
  lng: initialLanguage(),
  fallbackLng: "en",
  interpolation: { escapeValue: false },
})

i18n.on("languageChanged", (code) => {
  document.documentElement.lang = code
})
document.documentElement.lang = i18n.language

export function setAppLanguage(code: string) {
  localStorage.setItem(STORAGE_KEY, code)
  i18n.changeLanguage(code)
}

export default i18n
