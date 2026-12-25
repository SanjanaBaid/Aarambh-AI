import { useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  Calculator,
  Check,
  FileText,
  Landmark,
  Lightbulb,
  LogOut,
  Send,
  TrendingUp,
  Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import AppHeader from "@/components/AppHeader"
import { useAuth } from "@/context/AuthContext"
import { api, type Stage } from "@/services/api"

const JOURNEY: { code: Stage; label: string }[] = [
  { code: "idea", label: "Idea" },
  { code: "validating", label: "Validating" },
  { code: "registered", label: "Registered" },
  { code: "running", label: "Running" },
]

const MODULES = [
  { icon: Lightbulb, title: "Market Research", text: "Size your market and spot fatal flaws.", to: "/research" },
  { icon: Calculator, title: "Financial Intelligence", text: "Pricing, break-even and cash flow.", to: "/finance" },
  { icon: FileText, title: "Business Plan", text: "Plans, pitch decks and grant drafts." },
  { icon: Landmark, title: "Schemes & Compliance", text: "GST, licences and government schemes." },
  { icon: Users, title: "Mentors", text: "People who have done it before." },
  { icon: TrendingUp, title: "Growth Tracker", text: "Monthly profit, sales and expansion." },
  { icon: TrendingUp, title: "Growth Tracker", text: "Monthly profit, sales and expansion.", to: "/tracker" },
  { icon: Landmark, title: "Schemes & Compliance", text: "GST, licences and government schemes.", to: "/schemes" },
]

interface Message {
  role: "user" | "assistant"
  text: string
}

export default function DashboardPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [sending, setSending] = useState(false)

  const profile = user?.profile
  const current = JOURNEY.findIndex((j) => j.code === profile?.business_stage)

  const send = async (e: FormEvent) => {
    e.preventDefault()
    const text = input.trim()
    if (!text || sending) return
    setInput("")
    setMessages((m) => [...m, { role: "user", text }])
    setSending(true)
    try {
      const res = await api.chatTest(text)
      setMessages((m) => [...m, { role: "assistant", text: res.reply }])
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong"
      setMessages((m) => [...m, { role: "assistant", text: msg }])
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="min-h-screen">
      <AppHeader>
        <Button variant="outline" className="gap-2" onClick={() => navigate("/documents")}>
          <FileText className="h-4 w-4" /> My documents
        </Button>
        <Button
          variant="outline"
          className="gap-2"
          onClick={() => {
            logout()
            navigate("/")
          }}
        >
          <LogOut className="h-4 w-4" /> Log out
        </Button>
      </AppHeader>

      <main className="mx-auto max-w-6xl space-y-8 px-6 pb-20">
        <section>
          <h1 className="text-3xl font-extrabold sm:text-4xl">
            Namaste, {user?.full_name.split(" ")[0]}
          </h1>
          <p className="mt-2 text-muted-foreground">
            {[profile?.city, profile?.state].filter(Boolean).join(", ")}
            {profile?.business_idea ? ` · ${profile.business_idea}` : ""}
          </p>
        </section>

        <Card>
          <CardHeader>
            <CardTitle>Your journey</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="grid gap-3 sm:grid-cols-4">
              {JOURNEY.map((j, i) => (
                <li
                  key={j.code}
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
                  <span className="font-medium">{j.label}</span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map(({ icon: Icon, title, text, to }) => {
            const card = (
              <Card className={to ? "h-full transition-colors hover:bg-muted" : "h-full"}>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <Icon className="h-5 w-5" /> {title}
                    </span>
                    {!to && (
                      <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                        Soon
                      </span>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-muted-foreground">{text}</CardContent>
              </Card>
            )
            return to ? (
              <Link key={title} to={to} className="block">
                {card}
              </Link>
            ) : (
              <div key={title}>{card}</div>
            )
          })}
        </section>

        <Card>
          <CardHeader>
            <CardTitle>Ask Aarambh</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="max-h-96 space-y-3 overflow-y-auto">
              {messages.length === 0 && (
                <p className="text-muted-foreground">
                  Ask anything about starting or growing your business, in your own language.
                </p>
              )}
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2 ${
                    m.role === "user"
                      ? "ml-auto bg-primary text-primary-foreground"
                      : "bg-muted text-foreground"
                  }`}
                >
                  {m.text}
                </div>
              ))}
              {sending && <p className="text-sm text-muted-foreground">Aarambh is thinking…</p>}
            </div>
            <form onSubmit={send} className="flex gap-2">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type your question…"
                aria-label="Your question"
              />
              <Button type="submit" size="lg" disabled={sending} className="gap-2">
                <Send className="h-4 w-4" /> Send
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}