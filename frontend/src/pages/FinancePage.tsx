import { useEffect, useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { ArrowLeft, Calculator } from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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
import DownloadPdfButton from "@/components/DownloadPdfButton"
import { formatInr } from "@/lib/format"
import {
  api,
  type FinancialInputs,
  type FinancialPlan,
  type FinancialWarning,
} from "@/services/api"

type FieldKey =
  | "name"
  | "price"
  | "variableCost"
  | "fixedCosts"
  | "ownerPay"
  | "investment"
  | "cash"
  | "units"
  | "growth"

const FIELDS: { key: FieldKey; label: string; help: string; kind: "text" | "number" }[] = [
  { key: "name", label: "What do you sell?", help: "Optional. For example: pickles, tiffin, tailoring.", kind: "text" },
  { key: "price", label: "Selling price of one item (₹)", help: "What a customer pays you for one item.", kind: "number" },
  { key: "variableCost", label: "Cost of making or buying one item (₹)", help: "Ingredients, packaging, delivery. For ONE item only.", kind: "number" },
  { key: "fixedCosts", label: "Monthly costs that do not change (₹)", help: "Rent, electricity, a helper's salary, phone bill. Do not include your own pay here.", kind: "number" },
  { key: "ownerPay", label: "What you want to take home each month (₹)", help: "Your own pay. Use 0 if you are not paying yourself yet.", kind: "number" },
  { key: "investment", label: "One-time setup cost (₹)", help: "Equipment, deposit, first stock. Use 0 if none.", kind: "number" },
  { key: "cash", label: "Money you have right now (₹)", help: "Savings or loan money you can put into the business.", kind: "number" },
  { key: "units", label: "Items you expect to sell in the first month", help: "Be honest. A lower number is safer.", kind: "number" },
  { key: "growth", label: "Expected growth each month (%)", help: "Use 0 if you are not sure.", kind: "number" },
]

const EMPTY: Record<FieldKey, string> = {
  name: "",
  price: "",
  variableCost: "",
  fixedCosts: "",
  ownerPay: "0",
  investment: "0",
  cash: "",
  units: "",
  growth: "0",
}

const severityStyle: Record<FinancialWarning["severity"], string> = {
  high: "border-destructive text-destructive",
  medium: "border-primary bg-accent",
  low: "border-border bg-muted text-muted-foreground",
}

function toValues(i: FinancialInputs): Record<FieldKey, string> {
  return {
    name: i.product_name ?? "",
    price: String(i.price_per_unit),
    variableCost: String(i.variable_cost_per_unit),
    fixedCosts: String(i.fixed_costs_per_month),
    ownerPay: String(i.owner_pay_per_month ?? 0),
    investment: String(i.initial_investment),
    cash: String(i.starting_cash),
    units: String(i.units_month_1),
    growth: String(i.monthly_growth_percent),
  }
}

function monthOrNever(month: number | null, months: number) {
  return month === null ? `Not in ${months} months` : `Month ${month}`
}

const tooltipStyle = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  color: "var(--foreground)",
}

export default function FinancePage() {
  const [values, setValues] = useState(EMPTY)
  const [plan, setPlan] = useState<FinancialPlan | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    api
      .listFinance()
      .then((plans) => {
        if (plans.length > 0) {
          setPlan(plans[0])
          setValues(toValues(plans[0].inputs))
        }
      })
      .catch(() => undefined)
  }, [])

  const set = (key: FieldKey, value: string) => setValues((v) => ({ ...v, [key]: value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError("")

    const num = (s: string) => Number(s.replace(/,/g, ""))
    const price = num(values.price)
    const variableCost = num(values.variableCost)
    const fixedCosts = num(values.fixedCosts)
    const ownerPay = num(values.ownerPay || "0")
    const investment = num(values.investment || "0")
    const cash = num(values.cash || "0")
    const units = num(values.units)
    const growth = num(values.growth || "0")

    const all = [price, variableCost, fixedCosts, ownerPay, investment, cash, units, growth]
    if (all.some((n) => !Number.isFinite(n))) {
      setError("Please enter numbers only.")
      return
    }
    if (price <= 0) {
      setError("The selling price must be more than 0.")
      return
    }
    if ([variableCost, fixedCosts, ownerPay, investment, cash, units].some((n) => n < 0)) {
      setError("Costs and quantities cannot be negative.")
      return
    }
    if (!Number.isInteger(units)) {
      setError("Items sold must be a whole number.")
      return
    }
    if (growth < -50 || growth > 50) {
      setError("Monthly growth must be between -50 and 50.")
      return
    }

    setLoading(true)
    try {
      setPlan(
        await api.analyzeFinance({
          product_name: values.name.trim() || undefined,
          price_per_unit: price,
          variable_cost_per_unit: variableCost,
          fixed_costs_per_month: fixedCosts,
          owner_pay_per_month: ownerPay,
          initial_investment: investment,
          starting_cash: cash,
          units_month_1: units,
          monthly_growth_percent: growth,
          months: 12,
        })
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not run the numbers")
    } finally {
      setLoading(false)
    }
  }

  const r = plan?.result
  const ue = r?.unit_economics
  const sm = r?.summary
  const flat = r?.cautious ?? null
  const months = r?.projection.length ?? 12
  const cashData = r
    ? r.projection.map((row, i) => ({
        month: row.month,
        cash: row.cash_balance,
        flat_cash: flat?.months[i]?.cash_balance,
      }))
    : []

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
          <h1 className="text-3xl font-extrabold sm:text-4xl">Run your numbers</h1>
          <p className="mt-2 text-muted-foreground">
            See your profit, break-even point and cash for the next 12 months.
          </p>
        </div>

        <Card>
          <CardContent className="pt-6">
            <form onSubmit={submit} className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                {FIELDS.map((f) => (
                  <div key={f.key} className="space-y-1">
                    <Label htmlFor={f.key}>{f.label}</Label>
                    <Input
                      id={f.key}
                      type={f.kind}
                      inputMode={f.kind === "number" ? "decimal" : undefined}
                      step={f.kind === "number" ? "any" : undefined}
                      value={values[f.key]}
                      onChange={(e) => set(f.key, e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">{f.help}</p>
                  </div>
                ))}
              </div>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" size="lg" disabled={loading} className="gap-2">
                <Calculator className="h-5 w-5" />
                {loading ? "Working it out…" : "Calculate"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {r && ue && sm && plan && (
          <>
            <div className="flex justify-end">
              <DownloadPdfButton kind="finance" id={plan.id} />
            </div>

            <section className="grid gap-4 sm:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    You earn on every item
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{formatInr(ue.contribution_per_unit)}</div>
                  <div className="text-sm text-muted-foreground">
                    {ue.margin_percent}% of the selling price
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {ue.break_even_units_without_pay !== null
                      ? "To cover costs and your own pay, sell each month"
                      : "To cover your costs, sell each month"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {ue.break_even_units !== null && ue.break_even_revenue !== null ? (
                    <>
                      <div className="text-3xl font-bold">{ue.break_even_units} items</div>
                      <div className="text-sm text-muted-foreground">
                        That is {formatInr(ue.break_even_revenue)} of sales
                      </div>
                      {ue.break_even_units_without_pay !== null && (
                        <div className="mt-1 text-sm text-muted-foreground">
                          Your costs alone need {ue.break_even_units_without_pay} items.
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-xl font-bold">Not possible at this price</div>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Cash after setup
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{formatInr(sm.opening_cash)}</div>
                  <div className="text-sm text-muted-foreground">
                    Lowest point: {formatInr(sm.lowest_cash)}
                    {sm.lowest_cash_month > 0 ? ` in month ${sm.lowest_cash_month}` : " at launch"}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Setup cost earned back
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">
                    {plan.inputs.initial_investment <= 0
                      ? "No setup cost"
                      : sm.payback_month !== null
                        ? `Month ${sm.payback_month}`
                        : "Not in 12 months"}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Profit over 12 months: {formatInr(sm.total_profit)}
                  </div>
                </CardContent>
              </Card>
            </section>

            {r.warnings.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Watch out for</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {r.warnings.map((w) => (
                    <div
                      key={w.code}
                      className={`flex items-start justify-between gap-3 rounded-xl border-2 p-4 ${severityStyle[w.severity]}`}
                    >
                      <p className="text-foreground">{w.message}</p>
                      <span className="shrink-0 text-xs font-medium uppercase">{w.severity}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {plan.advice && (
              <Card className="border-2 border-primary">
                <CardHeader>
                  <CardTitle>What this means for you</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="whitespace-pre-wrap">{plan.advice.explanation}</p>
                  <ol className="space-y-3">
                    {plan.advice.actions.map((a, i) => (
                      <li key={a} className="flex gap-3">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                          {i + 1}
                        </span>
                        <span>{a}</span>
                      </li>
                    ))}
                  </ol>
                </CardContent>
              </Card>
            )}

            {flat ? (
              <Card>
                <CardHeader>
                  <CardTitle>If sales stay flat</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p
                    className={
                      flat.summary.cash_runs_out_month !== null || flat.summary.total_profit < 0
                        ? "font-medium text-destructive"
                        : "font-medium"
                    }
                  >
                    {flat.summary.cash_runs_out_month !== null
                      ? `If your sales do not grow, your cash runs out in month ${flat.summary.cash_runs_out_month}.`
                      : flat.summary.total_profit < 0
                        ? "If your sales do not grow, you lose money over the year."
                        : "Your plan still makes a profit if sales stay flat."}
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[420px] text-left text-sm">
                      <thead className="text-muted-foreground">
                        <tr>
                          <th className="py-2 pr-4" />
                          <th className="py-2 pr-4">Your plan</th>
                          <th className="py-2">If sales stay flat</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-t border-border">
                          <td className="py-2 pr-4">Profit over {months} months</td>
                          <td className="py-2 pr-4 font-medium">{formatInr(sm.total_profit)}</td>
                          <td className="py-2 font-medium">{formatInr(flat.summary.total_profit)}</td>
                        </tr>
                        <tr className="border-t border-border">
                          <td className="py-2 pr-4">Lowest cash</td>
                          <td className="py-2 pr-4 font-medium">{formatInr(sm.lowest_cash)}</td>
                          <td className="py-2 font-medium">{formatInr(flat.summary.lowest_cash)}</td>
                        </tr>
                        <tr className="border-t border-border">
                          <td className="py-2 pr-4">First profitable month</td>
                          <td className="py-2 pr-4 font-medium">
                            {monthOrNever(sm.first_profitable_month, months)}
                          </td>
                          <td className="py-2 font-medium">
                            {monthOrNever(flat.summary.first_profitable_month, months)}
                          </td>
                        </tr>
                        <tr className="border-t border-border">
                          <td className="py-2 pr-4">Cash runs out</td>
                          <td className="py-2 pr-4 font-medium">
                            {monthOrNever(sm.cash_runs_out_month, months)}
                          </td>
                          <td className="py-2 font-medium">
                            {monthOrNever(flat.summary.cash_runs_out_month, months)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <p className="text-sm text-muted-foreground">
                Your plan assumes no growth in sales, so it is already the careful case.
              </p>
            )}

            <Card>
              <CardHeader>
                <CardTitle>Your cash month by month</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={cashData} margin={{ left: 8, right: 8, top: 8 }}>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                    <XAxis dataKey="month" tick={{ fill: "var(--muted-foreground)" }} />
                    <YAxis
                      width={80}
                      tick={{ fill: "var(--muted-foreground)" }}
                      tickFormatter={(v) => formatInr(Number(v))}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      labelFormatter={(m) => `Month ${m}`}
                      formatter={(v, name) => [formatInr(Number(v)), String(name)]}
                    />
                    {flat && <Legend />}
                    <Line
                      type="monotone"
                      dataKey="cash"
                      name="Your plan"
                      stroke="var(--primary)"
                      strokeWidth={3}
                      dot={false}
                    />
                    {flat && (
                      <Line
                        type="monotone"
                        dataKey="flat_cash"
                        name="If sales stay flat"
                        stroke="var(--chart-2)"
                        strokeWidth={3}
                        strokeDasharray="6 4"
                        dot={false}
                      />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Profit each month</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={r.projection} margin={{ left: 8, right: 8, top: 8 }}>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                    <XAxis dataKey="month" tick={{ fill: "var(--muted-foreground)" }} />
                    <YAxis
                      width={80}
                      tick={{ fill: "var(--muted-foreground)" }}
                      tickFormatter={(v) => formatInr(Number(v))}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      labelFormatter={(m) => `Month ${m}`}
                      formatter={(v) => [formatInr(Number(v)), "Profit"]}
                    />
                    <Bar dataKey="profit">
                      {r.projection.map((row) => (
                        <Cell
                          key={row.month}
                          fill={row.profit < 0 ? "var(--destructive)" : "var(--primary)"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>The full table</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-4">Month</th>
                      <th className="py-2 pr-4">Items sold</th>
                      <th className="py-2 pr-4">Sales</th>
                      <th className="py-2 pr-4">Profit</th>
                      <th className="py-2">Cash</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.projection.map((row) => (
                      <tr key={row.month} className="border-t border-border">
                        <td className="py-2 pr-4">{row.month}</td>
                        <td className="py-2 pr-4">{row.units}</td>
                        <td className="py-2 pr-4">{formatInr(row.revenue)}</td>
                        <td className="py-2 pr-4">{formatInr(row.profit)}</td>
                        <td className="py-2">{formatInr(row.cash_balance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="pt-4 text-xs text-muted-foreground">
                  Profit is what is left after your costs and your own pay. These numbers come from
                  what you typed in. Check your costs against real bills and quotes before you spend
                  money.
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  )
}