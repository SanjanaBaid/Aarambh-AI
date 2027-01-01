import { useEffect, useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { useTranslation } from "react-i18next"
import PlanDetails from "@/components/PlanDetails"
import TypeSelect from "@/components/TypeSelect"
import { detectBusinessType, type BusinessType } from "@/lib/businessType"
import { ArrowLeft, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import AppHeader from "@/components/AppHeader"
import SideBrand from "@/components/SideBrand"
import ListenButton from "@/components/ListenButton"
import DownloadPdfButton from "@/components/DownloadPdfButton"
import { useAuth } from "@/context/AuthContext"
import { api, type BusinessPlan } from "@/services/api"
import { formatInr } from "@/lib/format"

const CANVAS = [
  "customer_segments",
  "value_propositions",
  "channels",
  "customer_relationships",
  "revenue_streams",
  "key_resources",
  "key_activities",
  "key_partners",
  "cost_structure",
] as const

const SECTIONS = [
  "executive_summary",
  "problem",
  "solution",
  "target_market",
  "marketing",
  "operations",
] as const

const GRANT = [
  "project_title",
  "applicant_background",
  "project_description",
  "social_impact",
  "fund_utilisation",
] as const

const TABS = ["canvas", "plan", "pitch", "grant"] as const

const AREA =
  "w-full rounded-lg border border-input bg-transparent p-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"

export default function BusinessPlanPage() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [idea, setIdea] = useState(user?.profile?.business_idea ?? "")
  const [chosenType, setChosenType] = useState<BusinessType | null>(null)
  const [details, setDetails] = useState<string[]>([])
  const businessType = chosenType ?? detectBusinessType(idea)
  const [amount, setAmount] = useState("")
  const [use, setUse] = useState("")
  const [plan, setPlan] = useState<BusinessPlan | null>(null)
  const [tab, setTab] = useState<(typeof TABS)[number]>("canvas")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    api
      .listPlans()
      .then((plans) => {
        if (plans.length > 0) setPlan(plans[0])
      })
      .catch(() => undefined)
  }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError("")
    if (idea.trim().length < 10) {
      setError(t("planPage.shortIdea"))
      return
    }
    setLoading(true)
    try {
      setPlan(
        await api.createPlan({
          idea: [
            idea.trim(),
            `Type: ${businessType}`,
            ...["Customers", "Place and time", "Why choose us", "Operations"].map(
              (label, i) => details[i]?.trim() && `${label}: ${details[i].trim()}`
            ),
          ]
            .filter(Boolean)
            .join("\n")
            .slice(0, 2000),
          funding_needed: Number(amount) || 0,
          funding_use: use.trim(),
        })
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : t("planPage.failed"))
    } finally {
      setLoading(false)
    }
  }

  const r = plan?.result

  return (
    <div className="min-h-screen">
      <SideBrand />
      <AppHeader />
      <main className="mx-auto max-w-4xl space-y-6 px-6 pb-20">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> {t("planPage.back")}
        </Link>

        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">{t("planPage.title")}</h1>
          <p className="mt-2 text-muted-foreground">{t("planPage.subtitle")}</p>
        </div>

        <Card>
          <CardContent className="pt-6">
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="idea" className="font-medium">
                  {t("planPage.idea")}
                </label>
                <textarea
                  id="idea"
                  value={idea}
                  onChange={(e) => setIdea(e.target.value)}
                  rows={3}
                  maxLength={2000}
                  className={AREA}
                />
              </div>
              <TypeSelect value={businessType} onChange={setChosenType} />
              <PlanDetails type={businessType} answers={details} onChange={setDetails} />
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="amount" className="font-medium">
                    {t("planPage.amount")}
                  </label>
                  <Input
                    id="amount"
                    inputMode="numeric"
                    maxLength={10}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="use" className="font-medium">
                    {t("planPage.use")}
                  </label>
                  <Input id="use" maxLength={500} value={use} onChange={(e) => setUse(e.target.value)} />
                </div>
              </div>
              <p className="text-sm text-muted-foreground">{t("planPage.tip")}</p>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" size="lg" disabled={loading} className="gap-2">
                <Sparkles className="h-5 w-5" />
                {loading ? t("planPage.working") : t("planPage.create")}
              </Button>
            </form>
          </CardContent>
        </Card>

        {r && plan && (
          <>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold">{r.business_name}</h2>
                <p className="text-muted-foreground">{r.one_liner}</p>
              </div>
              <DownloadPdfButton kind="plan" id={plan.id} />
            </div>

            {r.key_numbers.length > 0 && (
              <section className="grid gap-4 sm:grid-cols-3">
                {r.key_numbers.map((n) => (
                  <Card key={n.code}>
                    <CardContent className="pt-6">
                      <div className="text-sm text-muted-foreground">
                        {t(`planPage.numbers.${n.code}`)}
                      </div>
                      <div className="text-2xl font-bold">
                        {n.code === "break_even_units"
                          ? Math.round(n.value).toLocaleString("en-IN")
                          : formatInr(n.value)}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </section>
            )}

            <div className="flex flex-wrap gap-2">
              {TABS.map((name) => (
                <Button
                  key={name}
                  type="button"
                  variant={tab === name ? "default" : "outline"}
                  aria-pressed={tab === name}
                  onClick={() => setTab(name)}
                >
                  {t(`planPage.tabs.${name}`)}
                </Button>
              ))}
            </div>

            {tab === "canvas" && (
              <section className="grid gap-4 sm:grid-cols-3">
                {CANVAS.map((key) => (
                  <Card key={key}>
                    <CardHeader>
                      <CardTitle className="text-base">{t(`planPage.canvas.${key}`)}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                        {r.canvas[key].map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                ))}
              </section>
            )}

            {tab === "plan" && (
              <>
                {SECTIONS.map((key) => (
                  <Card key={key}>
                    <CardHeader>
                      <CardTitle>{t(`planPage.sections.${key}`)}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <p className="whitespace-pre-wrap text-muted-foreground">{r.plan[key]}</p>
                      <ListenButton text={r.plan[key]} />
                    </CardContent>
                  </Card>
                ))}
                <Card>
                  <CardHeader>
                    <CardTitle>{t("planPage.milestones")}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {r.plan.milestones.map((m, i) => (
                      <p key={i}>
                        <span className="font-semibold">{m.period}: </span>
                        <span className="text-muted-foreground">{m.goal}</span>
                      </p>
                    ))}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>{t("planPage.risks")}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {r.plan.risks.map((item, i) => (
                      <div key={i} className="rounded-xl border-2 border-border p-4">
                        <div className="font-semibold">{item.risk}</div>
                        <p className="mt-1 text-muted-foreground">{item.response}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </>
            )}

            {tab === "pitch" && (
              <>
                <Card className="border-2 border-primary">
                  <CardContent className="space-y-2 pt-6">
                    <p className="text-lg font-medium">{r.pitch.elevator_pitch}</p>
                    <ListenButton text={r.pitch.elevator_pitch} />
                  </CardContent>
                </Card>
                <section className="grid gap-4 sm:grid-cols-2">
                  {r.pitch.slides.map((slide, i) => (
                    <Card key={i}>
                      <CardHeader>
                        <CardTitle className="text-base">
                          {i + 1}. {slide.title}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                          {slide.points.map((point, j) => (
                            <li key={j}>{point}</li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  ))}
                </section>
              </>
            )}

            {tab === "grant" && (
              <Card>
                <CardContent className="space-y-4 pt-6">
                  {GRANT.map((key) => (
                    <div key={key}>
                      <h3 className="font-semibold">{t(`planPage.grant.${key}`)}</h3>
                      <p className="whitespace-pre-wrap text-muted-foreground">{r.grant[key]}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            <p className="text-sm text-muted-foreground">{t("planPage.note")}</p>
          </>
        )}
      </main>
    </div>
  )
}
