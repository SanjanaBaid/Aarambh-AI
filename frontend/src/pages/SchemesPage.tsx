import { useServerText } from "@/lib/useServerText"
import { useTranslation } from "react-i18next"
import { dateLocale } from "@/lib/format"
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

const SECTORS: Sector[] = [
  "manufacturing",
  "service",
  "trade",
  "food_processing",
  "artisan_craft",
  "agri_allied",
]
const GENDERS = ["female", "male", "transgender", "prefer_not"] as const
const CATEGORIES = ["general", "obc", "sc", "st", "prefer_not"] as const
const STAGES: Stage[] = ["idea", "validating", "registered", "running"]
const EXAMPLES = ["loan", "gst", "fssai"] as const

const STATUS_STYLE = {
  required: "border-destructive text-destructive",
  check: "border-primary bg-accent",
  recommended: "border-primary",
  not_yet: "border-border text-muted-foreground",
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(dateLocale(), {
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
  const { t } = useTranslation()
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 text-sm underline"
    >
      <ExternalLink className="h-3.5 w-3.5" />
      {t("schemesPage.source", { date: formatDate(verifiedOn) })}
    </a>
  )
}

function AdviceCard({ advice }: { advice: Advice | null }) {
  const { t } = useTranslation()
  if (!advice) return null
  return (
    <Card className="border-2 border-primary">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-5 w-5" /> {t("schemesPage.whatNext")}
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
  const { t } = useTranslation()
  const tx = useServerText()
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
      setError(t("schemesPage.find.ageError"))
      return
    }
    if (form.cost.trim() === "" || !Number.isFinite(cost) || cost < 0) {
      setError(t("schemesPage.find.costError"))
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
      setError(err instanceof Error ? err.message : t("schemesPage.find.failed"))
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
                label={t("schemesPage.find.sector")}
                value={form.sector}
                onChange={(v) => setForm({ ...form, sector: v as Sector })}
                options={SECTORS.map((v) => ({ value: v, label: t(`schemesPage.sectors.${v}`) }))}
              />
              <SelectField
                id="stage"
                label={t("schemesPage.find.stage")}
                value={form.stage}
                onChange={(v) => setForm({ ...form, stage: v as Stage })}
                options={STAGES.map((v) => ({ value: v, label: t(`schemesPage.stages.${v}`) }))}
              />
              <SelectField
                id="gender"
                label={t("schemesPage.find.gender")}
                value={form.gender}
                onChange={(v) => setForm({ ...form, gender: v as FindForm["gender"] })}
                options={GENDERS.map((v) => ({ value: v, label: t(`schemesPage.genders.${v}`) }))}
              />
              <SelectField
                id="category"
                label={t("schemesPage.find.category")}
                value={form.category}
                onChange={(v) => setForm({ ...form, category: v as FindForm["category"] })}
                options={CATEGORIES.map((v) => ({ value: v, label: t(`schemesPage.categories.${v}`) }))}
              />
              <div className="space-y-1">
                <Label htmlFor="age">{t("schemesPage.find.age")}</Label>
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
                <Label htmlFor="cost">{t("schemesPage.find.cost")}</Label>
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
                  {t("schemesPage.find.costHelp")}
                </p>
              </div>
            </div>
            <CheckField
              id="innovative"
              label={t("schemesPage.find.innovative")}
              checked={form.innovative}
              onChange={(checked) => setForm({ ...form, innovative: checked })}
            />
            <p className="text-sm text-muted-foreground">
              {t("schemesPage.find.privacy")}
            </p>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" size="lg" disabled={busy} className="gap-2">
              <Search className="h-5 w-5" />
              {busy ? t("schemesPage.find.searching") : t("schemesPage.find.button")}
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
                {t("schemesPage.find.none")}
              </CardContent>
            </Card>
          )}

          {result.matches.map((m) => (
            <Card key={m.id}>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center justify-between gap-2">
                  <span>{tx(m.title)}</span>
                  <span
                    className={`rounded-full border px-3 py-0.5 text-xs font-medium ${
                      m.fit === "likely" ? "border-primary bg-accent" : "border-border"
                    }`}
                  >
                    {m.fit === "likely"
                      ? t("schemesPage.find.likely")
                      : t("schemesPage.find.checkDetails")}
                  </span>
                </CardTitle>
                <p className="text-sm text-muted-foreground">{tx(m.authority)}</p>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="font-medium">{tx(m.benefit_line)}</p>
                <div>
                  <div className="text-sm font-semibold">{t("schemesPage.find.why")}</div>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">
                    {m.reasons.map((r) => (
                      <li key={r}>{tx(r)}</li>
                    ))}
                  </ul>
                </div>
                {m.checks.length > 0 && (
                  <div>
                    <div className="text-sm font-semibold">{t("schemesPage.find.confirm")}</div>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">
                      {m.checks.map((c) => (
                        <li key={c}>{tx(c)}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className="text-sm text-muted-foreground">
                  {t("schemesPage.find.statusNote", { note: tx(m.status_note) })}
                </p>
                <SourceLink url={m.source_url} verifiedOn={m.verified_on} />
              </CardContent>
            </Card>
          ))}

          {result.not_now.length > 0 && (
            <details className="rounded-xl border-2 border-border p-4">
              <summary className="cursor-pointer font-medium">
                {t("schemesPage.find.notNow", { count: result.not_now.length })}
              </summary>
              <ul className="mt-3 space-y-3">
                {result.not_now.map((n) => (
                  <li key={n.id}>
                    <div className="font-medium">{tx(n.title)}</div>
                    <div className="text-sm text-muted-foreground">{tx(n.reason)}</div>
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
  const { t } = useTranslation()
  const tx = useServerText()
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
      setError(t("schemesPage.register.turnoverError"))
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
      setError(err instanceof Error ? err.message : t("schemesPage.register.failed"))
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
                label={t("schemesPage.find.sector")}
                value={form.sector}
                onChange={(v) => setForm({ ...form, sector: v as Sector })}
                options={SECTORS.map((v) => ({ value: v, label: t(`schemesPage.sectors.${v}`) }))}
              />
              <div className="space-y-1">
                <Label htmlFor="turnover">{t("schemesPage.register.turnover")}</Label>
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
                <Label htmlFor="reg-state">{t("schemesPage.register.state")}</Label>
                <Input
                  id="reg-state"
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  placeholder="e.g. Gujarat"
                />
                <p className="text-xs text-muted-foreground">
                  {t("schemesPage.register.stateHelp")}
                </p>
              </div>
            </div>
            <div className="space-y-3">
              <CheckField
                id="food"
                label={t("schemesPage.register.food")}
                checked={form.food}
                onChange={(checked) => setForm({ ...form, food: checked })}
              />
              <CheckField
                id="online"
                label={t("schemesPage.register.online")}
                checked={form.sellsOnline}
                onChange={(checked) => setForm({ ...form, sellsOnline: checked })}
              />
              <CheckField
                id="states"
                label={t("schemesPage.register.otherStates")}
                checked={form.otherStates}
                onChange={(checked) => setForm({ ...form, otherStates: checked })}
              />
              <CheckField
                id="reg-innovative"
                label={t("schemesPage.find.innovative")}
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
              {busy ? t("financePage.working") : t("schemesPage.register.button")}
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
                  <span>{tx(item.title)}</span>
                  <span
                    className={`rounded-full border px-3 py-0.5 text-xs font-medium ${STATUS_STYLE[item.status]}`}
                  >
                    {t(`schemesPage.status.${item.status}`)}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="font-medium">{tx(item.reason)}</p>
                <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                  {item.details.map((d) => (
                    <li key={d}>{tx(d)}</li>
                  ))}
                </ul>
                <p className="text-sm text-muted-foreground">
                  {t("schemesPage.find.statusNote", { note: tx(item.status_note) })}
                </p>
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
  const { t } = useTranslation()
  const tx = useServerText()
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
      setError(err instanceof Error ? err.message : t("schemesPage.ask.failed"))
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
              placeholder={t("schemesPage.ask.placeholder")}
              aria-label={t("schemesPage.ask.aria")}
              maxLength={500}
            />
            <Button type="submit" size="lg" disabled={busy}>
              {busy ? t("schemesPage.find.searching") : t("schemesPage.ask.button")}
            </Button>
          </form>
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => ask(t(`schemesPage.examples.${key}`))}
                disabled={busy}
                className="rounded-full border-2 border-border px-3 py-1 text-sm hover:bg-muted"
              >
                {t(`schemesPage.examples.${key}`)}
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
                  <div className="text-sm font-semibold">{t("schemesPage.ask.sources")}</div>
                  {entry.result.sources.map((s) => (
                    <div key={s.id}>
                      <span className="text-sm">{tx(s.title)}: </span>
                      <SourceLink url={s.url} verifiedOn={s.verified_on} />
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-muted-foreground">
                {t("schemesPage.ask.notCovered")}
              </p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

type Tab = "find" | "register" | "ask"

const TABS: Tab[] = ["find", "register", "ask"]

export default function SchemesPage() {
  const { t } = useTranslation()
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
          <ArrowLeft className="h-4 w-4" /> {t("common.backDash")}
        </Link>

        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">{t("schemesPage.title")}</h1>
          <p className="mt-2 text-muted-foreground">
            {t("schemesPage.subtitle")}
          </p>
        </div>

        <div role="tablist" className="flex flex-wrap gap-2">
          {TABS.map((id) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`rounded-full border-2 px-4 py-2 font-medium ${
                tab === id ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"
              }`}
            >
              {t(`schemesPage.tabs.${id}`)}
            </button>
          ))}
        </div>

        {tab === "find" && <FindTab />}
        {tab === "register" && <RegisterTab />}
        {tab === "ask" && <AskTab />}

        <p className="text-sm text-muted-foreground">
          {t("schemesPage.disclaimer")}
        </p>
      </main>
    </div>
  )
}