import { Volume2, VolumeX } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis"
import { useVoiceLanguage } from "@/hooks/useVoiceLanguage"
import { LANGUAGES } from "@/i18n"

export default function ListenButton({ text }: { text: string }) {
  const { t } = useTranslation()
  const language = useVoiceLanguage()
  const { supported, ready, hasVoice, speaking, speak, stop } = useSpeechSynthesis(language)
  const languageName = LANGUAGES.find((l) => l.code === language)?.label ?? language

  if (!supported || !ready) return null
  if (!hasVoice) {
    return (
      <p className="text-xs text-muted-foreground">{t("voice.noVoice", { language: languageName })}</p>
    )
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => (speaking ? stop() : speak(text))}
      className="gap-2"
    >
      {speaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
      {speaking ? t("voice.stopReading") : t("voice.listen")}
    </Button>
  )
}
