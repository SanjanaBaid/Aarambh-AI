import { useEffect, useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import {
  ArrowLeft,
  Sparkles,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Trophy,
} from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import AppHeader from "@/components/AppHeader"
import SideBrand from "@/components/SideBrand"
import { formatInr } from "@/lib/format"
import { api, type TrackerInsight, type TrackerPoint, type TrackerSummary } from "@/services/api"

const MILESTONE_LABELS: Record<string, string> = {
  first_sale: "Your first sale",
  first_profit: "First profitable month",
  revenue_10k: "₹10,000 in sales in a month",
  revenue_50k: "₹50,000 in sales in a month",
  revenue_1l: "₹1 lakh in sales in a month",
  units_100: "100 items sold in total",
  units_500: "500 items sold in total",
  growth_3: "Sales grew 3 months in a row",
  profit_3: "Profit 3 months in a row",
}

const tooltipStyle = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  color: "var(--foreground)",
}

const pad = (n: number) => String(n).padStart(2, "0")

function currentMonthKey() {
  const now = new Date()
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}`
}

function monthLabel(key: string) {
  const [year, month] = key.split("-").map(Number)
  return new Date(year, month - 1, 1).toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
  })
}

function previousMonthKey(key: string) {
  const [year, month] = key.split("-").map(Number)
  const date = new Date(year, month - 2, 1)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
}

function formFor(month: string, data: TrackerSummary | null) {
  const point = data?.points.find((p) => p.month === month)
  return {
    month,
    revenue: point ? String(point.revenue) : "",
    expenses: point ? String(point.expenses) : "",
    units: point ? String(point.units_sold) : "",
    notes: point?.notes ?? "",
  }
}

interface Change {
  text: string
  up: boolean
}

function percentChange(percent: number | null, previous: string): Change | null {
  if (percent === null) return null
  return {
    text: `${Math.abs(percent)}% ${percent >= 0 ? "more" : "less"} than ${monthLabel(previous)}`,
    up: percent >= 0,
  }
}

function profitChange(point: TrackerPoint, previous: string): Change | null {
  if (point.profit_change === null) return null
  const percent =
    point.profit_change_percent !== null ? ` (${Math.abs(point.profit_change_percent)}%)` : ""
  return {
    text: `${formatInr(Math.abs(point.profit_change))}${percent} ${
      point.profit_change >= 0 ? "more" : "less"
    } than ${monthLabel(previous)}`,
    up: point.profit_change >= 0,
  }
}

function ChangeLine({ change, previous }: { change: Change | null; previous: string }) {
  if (!change) {
    return (
      <p className="text-sm text-muted-foreground">
        Nothing to compare with in {monthLabel(previous)}
      </p>
    )
  }
  const Icon = change.up ? TrendingUp : TrendingDown
  return (
    <p
      className={`flex items-center gap-1 text-sm ${change.up ? "text-foreground" : "text-destructive"}`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {change.text}
    </p>
  )
}

export default function TrackerPage() {
  const [summary, setSummary] = useState<TrackerSummary | null>(null)
  const [loadError, setLoadError] = useState("")
  const [form, setForm] = useState(formFor(currentMonthKey(), null))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [saved, setSaved] = useState("")
  const [insight, setInsight] = useState<TrackerInsight | null>(null)
  const [insightBusy, setInsightBusy] = useState(false)
  const [insightError, setInsightError] = useState("")

  useEffect(() => {
    api
      .trackerSummary()
      .then((data) => {
        setSummary(data)
        setForm(formFor(currentMonthKey(), data))
      })
      .catch((err) =>
        setLoadError(err instanceof Error ? err.message : "Could not load your tracker")
      )
  }, [])

  const setField = (key: keyof typeof form, value: string) =>
    setForm((f) => ({ ...f, [key]: value }))

  const changeMonth = (month: string) => {
    setSaved("")
    setError("")
    setForm(formFor(month, summary))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError("")
    setSaved("")

    if (!form.month) {
      setError("Choose a month.")
      return
    }
    if ([form.revenue, form.expenses, form.units].some((v) => v.trim() === "")) {
      setError("Fill in all three numbers. Use 0 if there were none.")
      return
    }
    const revenue = Number(form.revenue)
    const expenses = Number(form.expenses)
    const units = Number(form.units)
    if ([revenue, expenses, units].some((n) => !Number.isFinite(n) || n < 0)) {
      setError("Numbers cannot be negative.")
      return
    }
    if (!Number.isInteger(units)) {
      setError("Items sold must be a whole number.")
      return
    }

    setSaving(true)
    try {
      await api.saveTrackerRecord({
        month: form.month,
        revenue,
        expenses,
        units_sold: units,
        notes: form.notes.trim() || undefined,
      })
      setSummary(await api.trackerSummary())
      setInsight(null)
      setSaved(`Saved ${monthLabel(form.month)}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this month")
    } finally {
      setSaving(false)
    }
  }

  const remove = async (month: string) => {
    if (!window.confirm(`Delete the entry for ${monthLabel(month)}?`)) return
    try {
      await api.deleteTrackerRecord(month)
      const data = await api.trackerSummary()
      setSummary(data)
      setInsight(null)
      setSaved("")
      setForm(formFor(form.month, data))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete this month")
    }
  }

  const getInsights = async () => {
    setInsightError("")
    setInsightBusy(true)
    try {
      setInsight(await api.trackerInsights())
    } catch (err) {
      setInsightError(err instanceof Error ? err.message : "Could not get insights")
    } finally {
      setInsightBusy(false)
    }
  }

  const points = summary?.points ?? []
  const latest = points.length > 0 ? points[points.length - 1] : null
  const previous = latest ? previousMonthKey(latest.month) : ""
  const chartData = points.map((p) => ({ ...p, label: monthLabel(p.month) }))
  const editing = points.some((p) => p.month === form.month)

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
          <h1 className="text-3xl font-extrabold sm:text-4xl">Track your growth</h1>
          <p className="mt-2 text-muted-foreground">
            Add your results at the end of every month and see how you are doing compared with
            last month.
          </p>
        </div>

        {loadError && (
          <p role="alert" className="text-sm text-destructive">
            {loadError}
          </p>
        )}

        <Card>
          <CardHeader>
            <CardTitle>{editing ? "Update this month" : "Add a month"}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="month">Month</Label>
                  <Input
                    id="month"
                    type="month"
                    max={currentMonthKey()}
                    value={form.month}
                    onChange={(e) => changeMonth(e.target.value)}
                  />
                  {editing && (
                    <p className="text-xs text-muted-foreground">
                      You already added this month. Saving will update it.
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="revenue">Money you received from sales (₹)</Label>
                  <Input
                    id="revenue"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={form.revenue}
                    onChange={(e) => setField("revenue", e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="expenses">Money you spent on the business (₹)</Label>
                  <Input
                    id="expenses"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={form.expenses}
                    onChange={(e) => setField("expenses", e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Ingredients, rent, transport, salaries, everything.
                  </p>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="units">Items sold</Label>
                  <Input
                    id="units"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    value={form.units}
                    onChange={(e) => setField("units", e.target.value)}
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="notes">Note (optional)</Label>
                  <Input
                    id="notes"
                    maxLength={300}
                    value={form.notes}
                    onChange={(e) => setField("notes", e.target.value)}
                    placeholder="e.g. Diwali orders, shop closed for a week"
                  />
                </div>
              </div>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              {saved && <p className="text-sm font-medium">{saved}</p>}
              <Button type="submit" size="lg" disabled={saving}>
                {saving ? "Saving…" : editing ? "Update month" : "Save month"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {summary && latest === null && (
          <Card>
            <CardContent className="pt-6 text-muted-foreground">
              Add your first month above. After two months you will see how you are growing.
            </CardContent>
          </Card>
        )}

        {latest && summary && (
          <>
            <section className="grid gap-4 sm:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Profit in {monthLabel(latest.month)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1">
                  <div
                    className={`text-3xl font-bold ${latest.profit < 0 ? "text-destructive" : ""}`}
                  >
                    {formatInr(latest.profit)}
                  </div>
                  <ChangeLine change={profitChange(latest, previous)} previous={previous} />
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Sales in {monthLabel(latest.month)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1">
                  <div className="text-3xl font-bold">{formatInr(latest.revenue)}</div>
                  <ChangeLine
                    change={percentChange(latest.revenue_change_percent, previous)}
                    previous={previous}
                  />
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Items sold in {monthLabel(latest.month)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1">
                  <div className="text-3xl font-bold">{latest.units_sold}</div>
                  <ChangeLine
                    change={percentChange(latest.units_change_percent, previous)}
                    previous={previous}
                  />
                </CardContent>
              </Card>
            </section>

            <section className="grid gap-4 sm:grid-cols-3">
              <Card>
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground">Total profit so far</div>
                  <div
                    className={`text-2xl font-bold ${summary.total_profit < 0 ? "text-destructive" : ""}`}
                  >
                    {formatInr(summary.total_profit)}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    over {summary.months_recorded} month{summary.months_recorded === 1 ? "" : "s"}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground">Best month</div>
                  <div className="text-2xl font-bold">
                    {summary.best_month ? monthLabel(summary.best_month) : "None yet"}
                  </div>
                  <div className="text-xs text-muted-foreground">by profit</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground">Profit margin this month</div>
                  <div className="text-2xl font-bold">
                    {latest.margin_percent !== null ? `${latest.margin_percent}%` : "-"}
                  </div>
                  <div className="text-xs text-muted-foreground">of every ₹100 you sell</div>
                </CardContent>
              </Card>
            </section>

            <Card className="border-2 border-primary">
              <CardHeader>
                <CardTitle>Advice for next month</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {!insight && (
                  <Button
                    onClick={getInsights}
                    disabled={insightBusy}
                    variant="outline"
                    className="gap-2"
                  >
                    <Sparkles className="h-4 w-4" />
                    {insightBusy ? "Reading your numbers…" : "Explain my results"}
                  </Button>
                )}
                {insightError && (
                  <p role="alert" className="text-sm text-destructive">
                    {insightError}
                  </p>
                )}
                {insight && (
                  <>
                    <p className="whitespace-pre-wrap">{insight.summary}</p>
                    <ol className="space-y-3">
                      {insight.actions.map((action, i) => (
                        <li key={action} className="flex gap-3">
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                            {i + 1}
                          </span>
                          <span>{action}</span>
                        </li>
                      ))}
                    </ol>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Sales, spending and profit</CardTitle>
              </CardHeader>
              <CardContent className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ left: 8, right: 8, top: 8 }}>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fill: "var(--muted-foreground)" }} />
                    <YAxis
                      width={80}
                      tick={{ fill: "var(--muted-foreground)" }}
                      tickFormatter={(v) => formatInr(Number(v))}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(v, name) => [formatInr(Number(v)), String(name)]}
                    />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="revenue"
                      name="Sales"
                      stroke="var(--chart-1)"
                      strokeWidth={3}
                      dot={{ r: 4 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="expenses"
                      name="Spent"
                      stroke="var(--chart-2)"
                      strokeWidth={3}
                      dot={{ r: 4 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="profit"
                      name="Profit"
                      stroke="var(--chart-3)"
                      strokeWidth={3}
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Items sold each month</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ left: 8, right: 8, top: 8 }}>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fill: "var(--muted-foreground)" }} />
                    <YAxis width={50} tick={{ fill: "var(--muted-foreground)" }} />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(v) => [String(v), "Items sold"]}
                    />
                    <Bar dataKey="units_sold" fill="var(--primary)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Milestones</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                {summary.milestones.map((m) => (
                  <div
                    key={m.key}
                    className={`flex items-center gap-3 rounded-xl border-2 p-3 ${
                      m.achieved ? "border-primary bg-accent" : "border-border text-muted-foreground"
                    }`}
                  >
                    {m.achieved ? (
                      <Trophy className="h-5 w-5 shrink-0" />
                    ) : (
                      <Target className="h-5 w-5 shrink-0" />
                    )}
                    <div>
                      <div className="font-medium">{MILESTONE_LABELS[m.key] ?? m.key}</div>
                      {m.achieved && m.month && (
                        <div className="text-xs">Reached in {monthLabel(m.month)}</div>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Your months</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-4">Month</th>
                      <th className="py-2 pr-4">Sales</th>
                      <th className="py-2 pr-4">Spent</th>
                      <th className="py-2 pr-4">Profit</th>
                      <th className="py-2 pr-4">Items</th>
                      <th className="py-2 pr-4">Note</th>
                      <th className="py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {[...points].reverse().map((p) => (
                      <tr key={p.month} className="border-t border-border">
                        <td className="py-2 pr-4 font-medium">{monthLabel(p.month)}</td>
                        <td className="py-2 pr-4">{formatInr(p.revenue)}</td>
                        <td className="py-2 pr-4">{formatInr(p.expenses)}</td>
                        <td className={`py-2 pr-4 ${p.profit < 0 ? "text-destructive" : ""}`}>
                          {formatInr(p.profit)}
                        </td>
                        <td className="py-2 pr-4">{p.units_sold}</td>
                        <td className="max-w-[180px] truncate py-2 pr-4 text-muted-foreground">
                          {p.notes ?? ""}
                        </td>
                        <td className="py-2 text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete ${monthLabel(p.month)}`}
                            onClick={() => remove(p.month)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  )
}