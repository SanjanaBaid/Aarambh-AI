import { useEffect, useRef, useState, type FormEvent } from "react"
import { useTranslation } from "react-i18next"
import { Calculator, FileText, Lightbulb, PartyPopper, PencilLine, Send, Sparkles, Trash2, TrendingUp, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import ListenButton from "@/components/ListenButton"
import VoiceButton from "@/components/VoiceButton"
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis"
import { useVoiceLanguage } from "@/hooks/useVoiceLanguage"
import { api, type AdvisorMessage, type ContextSource, type Stage } from "@/services/api"

const SOURCE_ICONS = {
  profile: User,
  research: Lightbulb,
  finance: Calculator,
  plan: FileText,
  tracker: TrendingUp,
  progress: PencilLine,
} as const

const SUGGESTIONS = ["first", "price", "month"] as const

export default function AdvisorChat({ onMoved }: { onMoved: () => void }) {
  const { t } = useTranslation()
  const [movedTo, setMovedTo] = useState<Stage | null>(null)
  const voiceLanguage = useVoiceLanguage()
  const { speak } = useSpeechSynthesis(voiceLanguage)
  const [messages, setMessages] = useState<AdvisorMessage[]>([])
  const [sources, setSources] = useState<ContextSource[]>([])
  const [input, setInput] = useState("")
  const [asking, setAsking] = useState("")
  const [error, setError] = useState("")
  const scroller = useRef<HTMLDivElement>(null)

  useEffect(() => {
    api
      .advisorMessages()
      .then(setMessages)
      .catch((err: Error) => setError(err.message))
    api
      .advisorContext()
      .then((result) => setSources(result.used))
      .catch(() => setSources([]))
  }, [])

  useEffect(() => {
    const box = scroller.current
    if (box) box.scrollTop = box.scrollHeight
  }, [messages, asking, movedTo])

  const ask = async (text: string, spoken: boolean) => {
    const trimmed = text.trim()
    if (!trimmed || asking) return
    setInput("")
    setError("")
    setAsking(trimmed)
    try {
      const { messages: added, moved_to } = await api.askAdvisor(trimmed)
      setMessages((m) => [...m, ...added])
      setMovedTo(moved_to)
      if (moved_to) onMoved()
      if (spoken) speak(added[added.length - 1].text)
    } catch (err) {
      setInput(trimmed)
      setError(err instanceof Error ? err.message : t("dashboard.genericError"))
    } finally {
      setAsking("")
    }
  }

  const send = (e: FormEvent) => {
    e.preventDefault()
    ask(input, false)
  }

  const clear = async () => {
    if (!window.confirm(t("advisor.confirmClear"))) return
    setError("")
    try {
      await api.clearAdvisorMessages()
      setMessages([])
      setMovedTo(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : t("dashboard.genericError"))
    }
  }

  const bubble = "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5"

  return (
    <section
      aria-labelledby="ask-title"
      className="overflow-hidden rounded-3xl border-2 border-border bg-card shadow-lg"
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-border p-5">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
          <Sparkles className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1 basis-56">
          <h2 id="ask-title" className="text-xl font-extrabold">
            {t("dashboard.askTitle")}
          </h2>
          {sources.length > 0 && (
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-muted-foreground">{t("advisor.knows")}</span>
              {sources.map((source) => {
                const Icon = SOURCE_ICONS[source]
                return (
                  <span key={source} className="flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 font-medium">
                    <Icon className="h-3 w-3" /> {t(`advisor.sources.${source}`)}
                  </span>
                )
              })}
            </div>
          )}
        </div>
        {messages.length > 0 && (
          <Button variant="ghost" size="sm" className="ml-auto gap-2" onClick={clear}>
            <Trash2 className="h-4 w-4" /> {t("advisor.clear")}
          </Button>
        )}
      </div>

      <div ref={scroller} aria-live="polite" className="max-h-[28rem] min-h-40 space-y-4 overflow-y-auto p-5">
        {messages.length === 0 && !asking && (
          <div className="space-y-3 text-center">
            <p className="text-muted-foreground">{t("dashboard.askHint")}</p>
            <div className="flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => ask(t(`advisor.suggestions.${key}`), false)}
                  className="rounded-full border-2 border-border px-4 py-2 text-sm font-medium transition-colors hover:border-primary hover:bg-accent"
                >
                  {t(`advisor.suggestions.${key}`)}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className={`${bubble} ml-auto w-fit rounded-br-sm bg-primary text-primary-foreground`}>
              {m.text}
            </div>
          ) : (
            <div key={m.id} className="space-y-2">
              <div className={`${bubble} w-fit rounded-bl-sm bg-muted`}>{m.text}</div>
              <ListenButton text={m.text} />
            </div>
          )
        )}
        {movedTo && (
          <p role="status" className="flex items-center gap-2 rounded-2xl bg-accent p-3 text-sm font-semibold">
            <PartyPopper className="h-4 w-4 shrink-0" />
            {t("journey.moved", { stage: t(`dashboard.journey.${movedTo}`) })}
          </p>
        )}
        {asking && (
          <>
            <div className={`${bubble} ml-auto w-fit rounded-br-sm bg-primary text-primary-foreground`}>
              {asking}
            </div>
            <div role="status" className="flex w-fit items-center gap-1.5 rounded-2xl bg-muted px-4 py-3">
              {[0, 150, 300].map((delay) => (
                <span
                  key={delay}
                  className="h-2 w-2 animate-bounce rounded-full bg-foreground"
                  style={{ animationDelay: `${delay}ms` }}
                />
              ))}
              <span className="sr-only">{t("dashboard.thinking")}</span>
            </div>
          </>
        )}
      </div>

      <div className="space-y-3 border-t border-border p-5">
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <form onSubmit={send} className="flex gap-2">
          <Input
            value={input}
            maxLength={1000}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t("dashboard.askPlaceholder")}
            aria-label={t("dashboard.askAria")}
            className="h-11"
          />
          <Button type="submit" size="lg" disabled={!!asking} className="h-11 gap-2">
            <Send className="h-4 w-4" /> <span className="hidden sm:inline">{t("dashboard.send")}</span>
            <span className="sr-only sm:hidden">{t("dashboard.send")}</span>
          </Button>
        </form>
        <div className="flex flex-wrap items-center gap-3">
          <VoiceButton onText={(text) => ask(text, true)} />
          <p className="text-sm text-muted-foreground">{t("voice.tapToSpeak")}</p>
        </div>
      </div>
    </section>
  )
}
