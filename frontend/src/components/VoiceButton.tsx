import { Mic, MicOff } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition"
import { useVoiceLanguage } from "@/hooks/useVoiceLanguage"
import { LANGUAGES } from "@/i18n"

export default function VoiceButton({ onText }: { onText: (text: string) => void }) {
  const { t } = useTranslation()
  const language = useVoiceLanguage()
  const { supported, listening, interim, error, start, stop } = useSpeechRecognition(
    language,
    onText
  )
  const languageName = LANGUAGES.find((l) => l.code === language)?.label ?? language

  if (!supported) {
    return <p className="text-sm text-muted-foreground">{t("voice.unsupported")}</p>
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        type="button"
        variant={listening ? "default" : "outline"}
        onClick={listening ? stop : start}
        aria-pressed={listening}
        className="gap-2"
      >
        {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        {listening ? t("voice.stop") : t("voice.speak")}
      </Button>
      {listening && (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {interim || t("voice.listening")}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {t(`voice.errors.${error}`, { language: languageName })}
        </p>
      )}
    </div>
  )
}
