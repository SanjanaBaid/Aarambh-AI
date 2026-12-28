import { useEffect, useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { ArrowLeft, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import AppHeader from "@/components/AppHeader"
import SideBrand from "@/components/SideBrand"
import { useAuth } from "@/context/AuthContext"
import { api, type Flaw, type ResearchReport } from "@/services/api"
import { formatInr } from "@/lib/format"
import DownloadPdfButton from "@/components/DownloadPdfButton"

const severityStyle: Record<Flaw["severity"], string> = {
  high: "border-destructive text-destructive",
  medium: "border-primary bg-accent",
  low: "border-border bg-muted text-muted-foreground",
}

function scoreLabel(score: number) {
  if (score >= 70) return "Promising"
  if (score >= 45) return "Needs work"
  return "Risky"
}

export default function ResearchPage() {
  const { user } = useAuth()
  const [idea, setIdea] = useState(user?.profile?.business_idea ?? "")
  const [report, setReport] = useState<ResearchReport | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    api
      .listResearch()
      .then((reports) => {
        if (reports.length > 0) setReport(reports[0])
      })
      .catch(() => undefined)
  }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError("")
    if (idea.trim().length < 10) {
      setError("Describe your idea in a few more words.")
      return
    }
    setLoading(true)
    try {
      setReport(await api.validateIdea(idea.trim()))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not analyse your idea")
    } finally {
      setLoading(false)
    }
  }

  const r = report?.result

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
          <h1 className="text-3xl font-extrabold sm:text-4xl">Pressure-test your idea</h1>
          <p className="mt-2 text-muted-foreground">
            Find the weak spots before you spend any money.
          </p>
        </div>

        <Card>
          <CardContent className="pt-6">
            <form onSubmit={submit} className="space-y-4">
              <label htmlFor="idea" className="font-medium">
                What do you want to build or sell?
              </label>
              <textarea
                id="idea"
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
                rows={4}
                maxLength={2000}
                placeholder="e.g. Home-made pickles sold to nearby colleges and offices"
                className="w-full rounded-lg border border-input bg-transparent p-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" size="lg" disabled={loading} className="gap-2">
                <Sparkles className="h-5 w-5" />
                {loading ? "Analysing your market…" : "Pressure-test my idea"}
              </Button>
              {loading && (
                <p className="text-sm text-muted-foreground">
                  This takes around 20 seconds. Please keep this page open.
                </p>
              )}
            </form>
          </CardContent>
        </Card>

        {r && report && (
          <>
            <div className="flex justify-end">
              <DownloadPdfButton kind="research" id={report.id} />
            </div>
            <Card>
              <CardContent className="space-y-4 pt-6">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <div className="text-sm text-muted-foreground">Viability score</div>
                    <div className="text-5xl font-extrabold">
                      {r.viability_score}
                      <span className="text-xl text-muted-foreground">/100</span>
                    </div>
                  </div>
                  <div className="rounded-full border-2 border-primary px-4 py-1 font-semibold">
                    {scoreLabel(r.viability_score)}
                  </div>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${r.viability_score}%` }}
                  />
                </div>
                <p className="text-lg font-medium">{r.verdict}</p>
                <p className="text-muted-foreground">{r.summary}</p>
              </CardContent>
            </Card>

            <section className="grid gap-4 sm:grid-cols-3">
              {[
                { label: "TAM", note: "Everyone who could buy", value: r.market_size.tam_inr },
                { label: "SAM", note: "People you can reach", value: r.market_size.sam_inr },
                { label: "SOM", note: "What you can win in year 1", value: r.market_size.som_inr },
              ].map((m) => (
                <Card key={m.label}>
                  <CardHeader>
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      {m.label} · {m.note}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-2xl font-bold">{formatInr(m.value)} / year</CardContent>
                </Card>
              ))}
            </section>

            <Card>
              <CardHeader>
                <CardTitle>How we estimated this</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-muted-foreground">
                <p>
                  <span className="font-medium text-foreground">
                    {Math.round(r.assumptions.target_population).toLocaleString("en-IN")}
                  </span>{" "}
                  possible customers: {r.assumptions.population_basis}
                </p>
                <p>
                  Each spends about{" "}
                  <span className="font-medium text-foreground">
                    {formatInr(r.assumptions.annual_spend_per_customer_inr)}
                  </span>{" "}
                  a year.
                </p>
                <p>
                  You can reach{" "}
                  <span className="font-medium text-foreground">
                    {r.assumptions.serviceable_share_percent}%
                  </span>{" "}
                  of them and win{" "}
                  <span className="font-medium text-foreground">
                    {r.assumptions.obtainable_share_percent}%
                  </span>{" "}
                  of those in the first year.
                </p>
                <p className="pt-2 text-sm">
                  These are AI estimates, not verified market data. Check them by speaking to
                  real customers before you spend money.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Things that could sink this idea</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {r.flaws.map((f) => (
                  <div key={f.title} className="rounded-xl border-2 border-border p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="font-semibold">{f.title}</div>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-xs font-medium uppercase ${severityStyle[f.severity]}`}
                      >
                        {f.severity}
                      </span>
                    </div>
                    <p className="mt-1 text-muted-foreground">{f.detail}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Who you are up against</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                {r.competitors.map((c) => (
                  <div key={c.name} className="rounded-xl border-2 border-border p-4">
                    <div className="font-semibold">{c.name}</div>
                    <div className="text-sm text-muted-foreground">{c.type}</div>
                    <p className="mt-2 text-sm">
                      <span className="font-medium">Strong at:</span> {c.strength}
                    </p>
                    <p className="text-sm">
                      <span className="font-medium">Weak at:</span> {c.weakness}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <section className="grid gap-4 sm:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Your customers</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                    {r.customer_segments.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Gaps you can fill</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                    {r.market_gaps.map((g) => (
                      <li key={g}>{g}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </section>

            <Card className="border-2 border-primary">
              <CardHeader>
                <CardTitle>Tomorrow morning, do this</CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="space-y-3">
                  {r.next_steps.map((s, i) => (
                    <li key={s} className="flex gap-3">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                        {i + 1}
                      </span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  )
}