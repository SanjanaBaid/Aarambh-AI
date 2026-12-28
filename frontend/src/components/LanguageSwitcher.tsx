import { useTranslation } from "react-i18next"
import { useAuth } from "@/context/AuthContext"
import { LANGUAGES, setAppLanguage } from "@/i18n"
import type { Language } from "@/services/api"

export default function LanguageSwitcher() {
  const { t, i18n } = useTranslation()
  const { user, saveProfile } = useAuth()

  const change = async (code: string) => {
    setAppLanguage(code)
    if (!user?.profile) return
    try {
      await saveProfile({ ...user.profile, language: code as Language })
    } catch {
      return
    }
  }

  return (
    <select
      aria-label={t("common.language")}
      value={i18n.language}
      onChange={(e) => change(e.target.value)}
      className="h-9 rounded-lg border border-input bg-background px-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {LANGUAGES.map((l) => (
        <option key={l.code} value={l.code}>
          {l.label}
        </option>
      ))}
    </select>
  )
}
