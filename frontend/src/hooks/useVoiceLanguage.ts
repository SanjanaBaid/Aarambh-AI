import { useTranslation } from "react-i18next"
import { SPEECH_LOCALES } from "@/lib/speech"

export function useVoiceLanguage(): string {
  const { i18n } = useTranslation()
  return i18n.language in SPEECH_LOCALES ? i18n.language : "en"
}
