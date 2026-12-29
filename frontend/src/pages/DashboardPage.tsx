import { useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useTranslation } from "react-i18next"
import {
  Calculator,
  Check,
  FileText,
  Landmark,
  Lightbulb,
  LogOut,
  MapPin,
  Send,
  TrendingUp,
  Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import AppHeader from "@/components/AppHeader"
import SideBrand from "@/components/SideBrand"
import ListenButton from "@/components/ListenButton"
import VoiceButton from "@/components/VoiceButton"
import { useAuth } from "@/context/AuthContext"
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis"
import { useVoiceLanguage } from "@/hooks/useVoiceLanguage"
import { api, type Stage } from "@/services/api"

const JOURNEY: Stage[] = ["idea", "validating", "registered", "running"]

const MODULES = [
  { id: "research", icon: Lightbulb, to: "/research" },
  { id: "finance", icon: Calculator, to: "/finance" },
  { id: "plan", icon: FileText, to: "/plan" },
  { id: "schemes", icon: Landmark, to: "/schemes" },
  { id: "mentors", icon: Users, to: "/mentors" },
  { id: "tracker", icon: TrendingUp, to: "/tracker" },
] as const

interface Message {
  role: "user" | "assistant"
  text: string
}

export default function DashboardPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const voiceLanguage = useVoiceLanguage()
  const { speak } = useSpeechSynthesis(voiceLanguage)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [sending, setSending] = useState(false)

  const profile = user?.profile
  const current = JOURNEY.findIndex((code) => code === profile?.business_stage)

  const ask = async (text: string, spoken: boolean) => {
    const trimmed = text.trim()
    if (!trimmed || sending) return
    setInput("")
    setMessages((m) => [...m, { role: "user", text: trimmed }])
    setSending(true)
    try {
      const res = await api.chatTest(trimmed)
      setMessages((m) => [...m, { role: "assistant", text: res.reply }])
      if (spoken) speak(res.reply)
    } catch (err) {
      const message = err instanceof Error ? err.message : t("dashboard.genericError")
      setMessages((m) => [...m, { role: "assistant", text: message }])
    } finally {
      setSending(false)
    }
  }

  const send = (e: FormEvent) => {
    e.preventDefault()
    ask(input, false)
  }

  return (
    <div className="min-h-screen">
      <SideBrand />
      <AppHeader>
        <Button variant="outline" className="gap-2" onClick={() => navigate("/expand")}>
          <MapPin className="h-4 w-4" /> {t("expandPage.button")}
        </Button>
        <Button variant="outline" className="gap-2" onClick={() => navigate("/documents")}>
          <FileText className="h-4 w-4" /> {t("common.myDocuments")}
        </Button>
        <Button
          variant="outline"
          className="gap-2"
          onClick={() => {
            logout()
            navigate("/")
          }}
        >
          <LogOut className="h-4 w-4" /> {t("common.logout")}
        </Button>
      </AppHeader>

      <main className="mx-auto max-w-6xl space-y-8 px-6 pb-20">
        <section>
          <h1 className="text-3xl font-extrabold sm:text-4xl">
            {t("dashboard.greeting", { name: user?.full_name.split(" ")[0] })}
          </h1>
          <p className="mt-2 text-muted-foreground">
            {[profile?.city, profile?.state].filter(Boolean).join(", ")}
            {profile?.business_idea ? ` · ${profile.business_idea}` : ""}
          </p>
        </section>

        <Card>
          <CardHeader>
            <CardTitle>{t("dashboard.yourJourney")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="grid gap-3 sm:grid-cols-4">
              {JOURNEY.map((code, i) => (
                <li
                  key={code}
                  className={`flex items-center gap-3 rounded-xl border-2 p-3 ${
                    i === current ? "border-primary bg-accent" : "border-border"
                  }`}
                >
                  <span
                    className={`grid h-8 w-8 place-items-center rounded-full text-sm font-semibold ${
                      i <= current ? "bg-primary text-primary-foreground" : "bg-muted"
                    }`}
                  >
                    {i < current ? <Check className="h-4 w-4" /> : i + 1}
                  </span>
                  <span className="font-medium">{t(`dashboard.journey.${code}`)}</span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map(({ id, icon: Icon, to }) => {
            const card = (
              <Card className={to ? "h-full transition-colors hover:bg-muted" : "h-full"}>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <Icon className="h-5 w-5" /> {t(`dashboard.modules.${id}.title`)}
                    </span>
                    {!to && (
                      <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                        {t("dashboard.soon")}
                      </span>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-muted-foreground">
                  {t(`dashboard.modules.${id}.text`)}
                </CardContent>
              </Card>
            )
            return to ? (
              <Link key={id} to={to} className="block">
                {card}
              </Link>
            ) : (
              <div key={id}>{card}</div>
            )
          })}
        </section>

        <Card>
          <CardHeader>
            <CardTitle>{t("dashboard.askTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="max-h-96 space-y-3 overflow-y-auto">
              {messages.length === 0 && (
                <p className="text-muted-foreground">{t("dashboard.askHint")}</p>
              )}
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={
                    m.role === "user"
                      ? "ml-auto max-w-[85%] whitespace-pre-wrap rounded-2xl bg-primary px-4 py-2 text-primary-foreground"
                      : "max-w-[85%] space-y-2"
                  }
                >
                  {m.role === "user" ? (
                    m.text
                  ) : (
                    <>
                      <div className="whitespace-pre-wrap rounded-2xl bg-muted px-4 py-2 text-foreground">
                        {m.text}
                      </div>
                      <ListenButton text={m.text} />
                    </>
                  )}
                </div>
              ))}
              {sending && <p className="text-sm text-muted-foreground">{t("dashboard.thinking")}</p>}
            </div>
            <form onSubmit={send} className="flex gap-2">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t("dashboard.askPlaceholder")}
                aria-label={t("dashboard.askAria")}
              />
              <Button type="submit" size="lg" disabled={sending} className="gap-2">
                <Send className="h-4 w-4" /> {t("dashboard.send")}
              </Button>
            </form>
            <VoiceButton onText={(text) => ask(text, true)} />
            <p className="text-sm text-muted-foreground">{t("voice.tapToSpeak")}</p>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}