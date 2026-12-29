import { useTranslation } from "react-i18next"
import { translateServerText } from "@/lib/serverText"

export function useServerText() {
  const { i18n } = useTranslation()
  return (text: string) => translateServerText(text, i18n.language)
}
