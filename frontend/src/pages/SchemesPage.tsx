import { useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { ArrowLeft, ExternalLink, Search, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import AppHeader from "@/components/AppHeader"
import SideBrand from "@/components/SideBrand"
import { useAuth } from "@/context/AuthContext"
import {
  api,
  type Advice,
  type AskResult,
  type ChecklistResult,
  type MatchInput,
  type MatchResult,
  type Sector,
  type Stage,
} from "@/services/api"

const SECTORS: { value: Sector; label: string }[] = [
  { value: "manufacturing", label: "Making things (manufacturing)" },
  { value: "service", label: "Services" },
  { value: "trade", label: "Buying and selling (trading)" },
  { value: "food_processing", label: "Making food products" },
  { value: "artisan_craft", label: "Craft or traditional trade (tailor, potter, carpenter)" },
  { value: "agri_allied", label: "Farm-allied (dairy, poultry, fishery)" },
]

const GENDERS = [
  { value: "female", label: "Woman" },
  { value: "male", label: "Man" },
  { value: "transgender", label: "Transgender" },
  { value: "prefer_not", label: "Prefer not to say" },
]

const CATEGORIES = [
  { value: "general", label: "General" },
  { value: "obc", label: "OBC" },
  { value: "sc", label: "SC" },
  { value: "st", label: "ST" },
  { value: "prefer_not", label: "Prefer not to say" },
]

const STAGES = [
  { value: "idea", label: "Just an idea" },
  { value: "validating", label: "Testing my idea" },
  { value: "registered", label: "Ready to launch" },
  { value: "running", label: "Already running" },
]

const EXAMPLES = [
  "How can a woman get a business loan without collateral?",
  "What is the GST registration limit for services?",
  "Do I need an FSSAI licence for a home kitchen?",
]

const STATUS_STYLE = {
  required: "border-destructive text-destructive",
  check: "border-primary bg-accent",
  recommended: "border-primary",
  not_yet: "border-border text-muted-foreground",
}

const STATUS_LABEL = {
  required: "Required",
  check: "Check",
  recommended: "Recommended",
  not_yet: "Not needed yet",
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

const selectClass =
  "h-9 w-full rounded-lg border border-input bg-background px-3 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"

function SelectField({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={selectClass}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}

function CheckField({
  id,
  label,
  checked,
  onChange,
}: {
  id: string
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label htmlFor={id} className="flex items-center gap-2">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-[var(--primary)]"
      />
      <span>{label}</span>
    </label>
  )
}

function SourceLink({ url, verifiedOn }: { url: string; verifiedOn: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 text-sm underline"
    >
      <ExternalLink className="h-3.5 w-3.5" />
      Official source, checked {formatDate(verifiedOn)}
    </a>
  )
}

function AdviceCard({ advice }: { advice: Advice | null }) {
  if (!advice) return null
  return (
    <Card className="border-2 border-primary">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-5 w-5" /> What to do next
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="whitespace-pre-wrap">{advice.summary}</p>
        <ol className="space-y-3">
          {advice.actions.map((action, i) => (
            <li key={action} className="flex gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                {i + 1}
              </span>
              <span>{action}</span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  )
}

interface FindForm {
  sector: Sector
  gender: MatchInput["gender"]
  category: MatchInput["social_category"]
  age: string
  stage: Stage
  cost: string
  innovative: boolean
}

function FindTab() {
  const { user } = useAuth()
  const [form, setForm] = useState<FindForm>({
    sector: "manufacturing",
    gender: "prefer_not",
    category: "prefer_not",
    age: "",
    stage: user?.profile?.business_stage ?? "idea",
    cost: "",
    innovative: false,
  })
  const [result, setResult] = useState<MatchResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError("")
    const age = Number(form.age)
    const cost = Number(form.cost)
    if (form.age.trim() === "" || !Number.isInteger(age) || age < 10 || age > 100) {
      setError("Enter your age in years.")
      return
    }
    if (form.cost.trim() === "" || !Number.isFinite(cost) || cost < 0) {
      setError("Enter the amount you plan to invest in rupees. Use 0 if you are not sure.")
      return
    }
    setBusy(true)
    try {
      setResult(
        await api.matchSchemes({
          sector: form.sector,
          gender: form.gender,
          social_category: form.category,
          age,
          stage: form.stage,
          project_cost_inr: cost,
          innovative: form.innovative,
        })
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not find schemes")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="pt-6">
          <form onSubmit={submit} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <SelectField
                id="sector"
                label="What kind of business?"
                value={form.sector}
                onChange={(v) => setForm({ ...form, sector: v as Sector })}
                options={SECTORS}
              />
              <SelectField
                id="stage"
                label="Where are you now?"
                value={form.stage}
                onChange={(v) => setForm({ ...form, stage: v as Stage })}
                options={STAGES}
              />
              <SelectField
                id="gender"
                label="You are"
                value={form.gender}
                onChange={(v) => setForm({ ...form, gender: v as FindForm["gender"] })}
                options={GENDERS}
              />
              <SelectField
                id="category"
                label="Your category"
                value={form.category}
                onChange={(v) => setForm({ ...form, category: v as FindForm["category"] })}
                options={CATEGORIES}
              />
              <div className="space-y-1">
                <Label htmlFor="age">Your age</Label>
                <Input
                  id="age"
                  type="number"
                  inputMode="numeric"
                  min="10"
                  max="100"
                  value={form.age}
                  onChange={(e) => setForm({ ...form, age: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="cost">How much will you invest in total? (₹)</Label>
                <Input
                  id="cost"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={form.cost}
                  onChange={(e) => setForm({ ...form, cost: e.target.value })}
                />
                <p className="text-xs text-muted-foreground">
                  Machines, stock, deposit and other setup costs together.
                </p>
              </div>
            </div>
            <CheckField
              id="innovative"
              label="My business is a new product or technology that can grow beyond my town"
              checked={form.innovative}
              onChange={(checked) => setForm({ ...form, innovative: checked })}
            />
            <p className="text-sm text-muted-foreground">
              Your answers are used only to find schemes. They are not saved.
            </p>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" size="lg" disabled={busy} className="gap-2">
              <Search className="h-5 w-5" />
              {busy ? "Searching…" : "Find schemes for me"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {result && (
        <>
          <AdviceCard advice={result.advice} />

          {result.matches.length === 0 && (
            <Card>
              <CardContent className="pt-6 text-muted-foreground">
                None of the schemes in our list fit these answers. Ask at your nearest bank or
                District Industries Centre about other options.
              </CardContent>
            </Card>
          )}

          {result.matches.map((m) => (
            <Card key={m.id}>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center justify-between gap-2">
                  <span>{m.title}</span>
                  <span
                    className={`rounded-full border px-3 py-0.5 text-xs font-medium ${
                      m.fit === "likely" ? "border-primary bg-accent" : "border-border"
                    }`}
                  >
                    {m.fit === "likely" ? "Likely fit" : "Check details"}
                  </span>
                </CardTitle>
                <p className="text-sm text-muted-foreground">{m.authority}</p>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="font-medium">{m.benefit_line}</p>
                <div>
                  <div className="text-sm font-semibold">Why it fits you</div>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">
                    {m.reasons.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </div>
                {m.checks.length > 0 && (
                  <div>
                    <div className="text-sm font-semibold">Confirm before you apply</div>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">
                      {m.checks.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className="text-sm text-muted-foreground">Status: {m.status_note}</p>
                <SourceLink url={m.source_url} verifiedOn={m.verified_on} />
              </CardContent>
            </Card>
          ))}

          {result.not_now.length > 0 && (
            <details className="rounded-xl border-2 border-border p-4">
              <summary className="cursor-pointer font-medium">
                Schemes that do not fit right now ({result.not_now.length})
              </summary>
              <ul className="mt-3 space-y-3">
                {result.not_now.map((n) => (
                  <li key={n.id}>
                    <div className="font-medium">{n.title}</div>
                    <div className="text-sm text-muted-foreground">{n.reason}</div>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </div>
  )
}

interface RegisterForm {
  sector: Sector
  turnover: string
  state: string
  sellsOnline: boolean
  otherStates: boolean
  food: boolean
  innovative: boolean
}

function RegisterTab() {
  const { user } = useAuth()
  const [form, setForm] = useState<RegisterForm>({
    sector: "trade",
    turnover: "",
    state: user?.profile?.state ?? "",
    sellsOnline: false,
    otherStates: false,
    food: false,
    innovative: false,
  })
  const [result, setResult] = useState<ChecklistResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError("")
    const turnover = Number(form.turnover)
    if (form.turnover.trim() === "" || !Number.isFinite(turnover) || turnover < 0) {
      setError("Enter your expected sales for the next 12 months in rupees. Use 0 if you have not started.")
      return
    }
    setBusy(true)
    try {
      setResult(
        await api.schemeChecklist({
          sector: form.sector,
          annual_turnover_inr: turnover,
          state: form.state.trim() || undefined,
          sells_online: form.sellsOnline,
          sells_to_other_states: form.otherStates,
          handles_food: form.food,
          innovative: form.innovative,
        })
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not build your checklist")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="pt-6">
          <form onSubmit={submit} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <SelectField
                id="reg-sector"
                label="What kind of business?"
                value={form.sector}
                onChange={(v) => setForm({ ...form, sector: v as Sector })}
                options={SECTORS}
              />
              <div className="space-y-1">
                <Label htmlFor="turnover">Expected sales in the next 12 months (₹)</Label>
                <Input
                  id="turnover"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={form.turnover}
                  onChange={(e) => setForm({ ...form, turnover: e.target.value })}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="reg-state">State</Label>
                <Input
                  id="reg-state"
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  placeholder="e.g. Gujarat"
                />
                <p className="text-xs text-muted-foreground">
                  A few states have lower GST limits, so this matters.
                </p>
              </div>
            </div>
            <div className="space-y-3">
              <CheckField
                id="food"
                label="I make or sell food items"
                checked={form.food}
                onChange={(checked) => setForm({ ...form, food: checked })}
              />
              <CheckField
                id="online"
                label="I sell online or through a marketplace"
                checked={form.sellsOnline}
                onChange={(checked) => setForm({ ...form, sellsOnline: checked })}
              />
              <CheckField
                id="states"
                label="I sell to customers in other states"
                checked={form.otherStates}
                onChange={(checked) => setForm({ ...form, otherStates: checked })}
              />
              <CheckField
                id="reg-innovative"
                label="My business is a new product or technology that can grow beyond my town"
                checked={form.innovative}
                onChange={(checked) => setForm({ ...form, innovative: checked })}
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" size="lg" disabled={busy}>
              {busy ? "Working it out…" : "Show my checklist"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {result && (
        <>
          <AdviceCard advice={result.advice} />
          {result.items.map((item) => (
            <Card key={item.id}>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center justify-between gap-2">
                  <span>{item.title}</span>
                  <span
                    className={`rounded-full border px-3 py-0.5 text-xs font-medium ${STATUS_STYLE[item.status]}`}
                  >
                    {STATUS_LABEL[item.status]}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="font-medium">{item.reason}</p>
                <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                  {item.details.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
                <p className="text-sm text-muted-foreground">Status: {item.status_note}</p>
                <SourceLink url={item.source_url} verifiedOn={item.verified_on} />
              </CardContent>
            </Card>
          ))}
        </>
      )}
    </div>
  )
}

interface Exchange {
  question: string
  result: AskResult
}

function AskTab() {
  const [question, setQuestion] = useState("")
  const [history, setHistory] = useState<Exchange[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const ask = async (text: string) => {
    const trimmed = text.trim()
    if (trimmed.length < 3 || busy) return
    setError("")
    setBusy(true)
    try {
      const result = await api.askSchemes(trimmed)
      setHistory((h) => [{ question: trimmed, result }, ...h])
      setQuestion("")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not answer your question")
    } finally {
      setBusy(false)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    ask(question)
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-4 pt-6">
          <form onSubmit={submit} className="flex gap-2">
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about a scheme, loan or registration, in your own language"
              aria-label="Your question"
              maxLength={500}
            />
            <Button type="submit" size="lg" disabled={busy}>
              {busy ? "Searching…" : "Ask"}
            </Button>
          </form>
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => ask(example)}
                disabled={busy}
                className="rounded-full border-2 border-border px-3 py-1 text-sm hover:bg-muted"
              >
                {example}
              </button>
            ))}
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </CardContent>
      </Card>

      {history.map((entry, index) => (
        <Card key={`${index}-${entry.question}`}>
          <CardHeader>
            <CardTitle className="text-base">{entry.question}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {entry.result.covered ? (
              <>
                <p className="whitespace-pre-wrap">{entry.result.answer}</p>
                <div className="space-y-1">
                  <div className="text-sm font-semibold">Sources</div>
                  {entry.result.sources.map((s) => (
                    <div key={s.id}>
                      <span className="text-sm">{s.title}: </span>
                      <SourceLink url={s.url} verifiedOn={s.verified_on} />
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-muted-foreground">
                I do not have verified information on this yet. Please check the official portal
                or ask at your nearest bank or District Industries Centre.
              </p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

type Tab = "find" | "register" | "ask"

const TABS: { id: Tab; label: string }[] = [
  { id: "find", label: "Find my schemes" },
  { id: "register", label: "Registrations I need" },
  { id: "ask", label: "Ask a question" },
]

export default function SchemesPage() {
  const [tab, setTab] = useState<Tab>("find")

  return (
    <div className="min-h-screen">
      <SideBrand />
      <AppHeader />
      <main className="mx-auto max-w-4xl space-y-6 px-6 pb-20">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to dashboard
        </Link>

        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">Schemes and registrations</h1>
          <p className="mt-2 text-muted-foreground">
            Find government schemes you can use and the registrations your business needs. Every
            figure comes from an official source, with the date we last checked it.
          </p>
        </div>

        <div role="tablist" className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-full border-2 px-4 py-2 font-medium ${
                tab === t.id ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "find" && <FindTab />}
        {tab === "register" && <RegisterTab />}
        {tab === "ask" && <AskTab />}

        <p className="text-sm text-muted-foreground">
          Rules and limits change. Always confirm on the official portal or at your bank before you
          apply. This guide does not promise that any application will be approved.
        </p>
      </main>
    </div>
  )
}