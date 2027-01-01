import { useTranslation } from "react-i18next"
import TypeSelect from "@/components/TypeSelect"
import { detectBusinessType } from "@/lib/businessType"
import { useAuth } from "@/context/AuthContext"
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

const WORDS: Record<string, Record<string, Record<string, string>>> = {
  food: {
    en: { price_per_unit: "Average bill of one customer (₹)", variable_cost_per_unit: "Food and drink cost for one customer (₹)", units_month_1: "Customers you expect to serve in the first month" },
    hi: { price_per_unit: "एक ग्राहक का औसत बिल (₹)", variable_cost_per_unit: "एक ग्राहक पर खाने-पीने की लागत (₹)", units_month_1: "पहले महीने में कितने ग्राहक आएँगे" },
    gu: { price_per_unit: "એક ગ્રાહકનું સરેરાશ બિલ (₹)", variable_cost_per_unit: "એક ગ્રાહક પાછળ ખાણીપીણીનો ખર્ચ (₹)", units_month_1: "પહેલા મહિને કેટલા ગ્રાહક આવશે" },
    mr: { price_per_unit: "एका ग्राहकाचे सरासरी बिल (₹)", variable_cost_per_unit: "एका ग्राहकामागे खाद्यपदार्थांचा खर्च (₹)", units_month_1: "पहिल्या महिन्यात किती ग्राहक येतील" },
  },
  service: {
    en: { price_per_unit: "Charge for one job or visit (₹)", variable_cost_per_unit: "Your cost for one job (₹)", units_month_1: "Jobs you expect in the first month" },
    hi: { price_per_unit: "एक काम का शुल्क (₹)", variable_cost_per_unit: "एक काम पर आपकी लागत (₹)", units_month_1: "पहले महीने में कितने काम मिलेंगे" },
    gu: { price_per_unit: "એક કામનો ચાર્જ (₹)", variable_cost_per_unit: "એક કામ પાછળ તમારો ખર્ચ (₹)", units_month_1: "પહેલા મહિને કેટલાં કામ મળશે" },
    mr: { price_per_unit: "एका कामाचे शुल्क (₹)", variable_cost_per_unit: "एका कामामागे तुमचा खर्च (₹)", units_month_1: "पहिल्या महिन्यात किती कामे मिळतील" },
  },
}

const FIELDS: { key: FieldKey; kind: "text" | "number" }[] = [
  { key: "name", kind: "text" },
  { key: "price", kind: "number" },
  { key: "variableCost", kind: "number" },
  { key: "fixedCosts", kind: "number" },
  { key: "ownerPay", kind: "number" },
  { key: "investment", kind: "number" },
  { key: "cash", kind: "number" },
  { key: "units", kind: "number" },
  { key: "growth", kind: "number" },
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

const tooltipStyle = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  color: "var(--foreground)",
}

export default function FinancePage() {
  const { t, i18n } = useTranslation()
  const { user: founder } = useAuth()
  const [businessType, setBusinessType] = useState(() => detectBusinessType(founder?.profile?.business_idea ?? ""))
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

  const monthOrNever = (month: number | null, months: number) =>
    month === null ? t("financePage.notIn", { months }) : t("financePage.monthN", { n: month })

  const warningText = (w: FinancialWarning) => {
    if (!plan) return w.message
    const { unit_economics: unit, summary, cautious, projection } = plan.result
    const runsOut =
      w.code === "fragile_without_growth" && cautious
        ? cautious.summary.cash_runs_out_month
        : summary.cash_runs_out_month
    return t(`financePage.warn.${w.code}`, {
      defaultValue: w.message,
      amt: formatInr(Math.abs(summary.opening_cash)),
      m: runsOut,
      units: plan.inputs.units_month_1.toLocaleString("en-IN"),
      be: (unit.break_even_units ?? 0).toLocaleString("en-IN"),
      n: projection.length,
      pct: unit.margin_percent.toFixed(0),
    })
  }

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
      setError(t("financePage.errors.numbers"))
      return
    }
    if (price <= 0) {
      setError(t("financePage.errors.price"))
      return
    }
    if ([variableCost, fixedCosts, ownerPay, investment, cash, units].some((n) => n < 0)) {
      setError(t("financePage.errors.negative"))
      return
    }
    if (!Number.isInteger(units)) {
      setError(t("financePage.errors.whole"))
      return
    }
    if (growth < -50 || growth > 50) {
      setError(t("financePage.errors.growth"))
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
      setError(err instanceof Error ? err.message : t("financePage.errors.failed"))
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
          <ArrowLeft className="h-4 w-4" /> {t("common.backDash")}
        </Link>

        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">{t("financePage.title")}</h1>
          <p className="mt-2 text-muted-foreground">
            {t("financePage.subtitle")}
          </p>
        </div>

        <Card>
          <CardContent className="pt-6">
            <form onSubmit={submit} className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <TypeSelect value={businessType} onChange={setBusinessType} />
                </div>
                {FIELDS.map((f) => (
                  <div key={f.key} className="space-y-1">
                    <Label htmlFor={f.key}>{WORDS[businessType]?.[i18n.language]?.[f.key] ?? t(`financePage.fields.${f.key}`)}</Label>
                    <Input
                      id={f.key}
                      type={f.kind}
                      inputMode={f.kind === "number" ? "decimal" : undefined}
                      step={f.kind === "number" ? "any" : undefined}
                      value={values[f.key]}
                      onChange={(e) => set(f.key, e.target.value)}
                    />
                    {!WORDS[businessType]?.[i18n.language]?.[f.key] && (
                      <p className="text-xs text-muted-foreground">{t(`financePage.help.${f.key}`)}</p>
                    )}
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
                {loading ? t("financePage.working") : t("financePage.calculate")}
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
                    {t("financePage.earnEach")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{formatInr(ue.contribution_per_unit)}</div>
                  <div className="text-sm text-muted-foreground">
                    {t("financePage.ofPrice", { percent: ue.margin_percent })}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {ue.break_even_units_without_pay !== null
                      ? t("financePage.coverWithPay")
                      : t("financePage.cover")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {ue.break_even_units !== null && ue.break_even_revenue !== null ? (
                    <>
                      <div className="text-3xl font-bold">{t("financePage.items", { count: ue.break_even_units })}</div>
                      <div className="text-sm text-muted-foreground">
                        {t("financePage.sales", { amount: formatInr(ue.break_even_revenue) })}
                      </div>
                      {ue.break_even_units_without_pay !== null && (
                        <div className="mt-1 text-sm text-muted-foreground">
                          {t("financePage.costsAlone", { count: ue.break_even_units_without_pay })}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-xl font-bold">{t("financePage.notPossible")}</div>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {t("financePage.cashAfter")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{formatInr(sm.opening_cash)}</div>
                  <div className="text-sm text-muted-foreground">
                    {sm.lowest_cash_month > 0
                      ? t("financePage.lowest", {
                          amount: formatInr(sm.lowest_cash),
                          month: sm.lowest_cash_month,
                        })
                      : t("financePage.lowestLaunch", { amount: formatInr(sm.lowest_cash) })}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {t("financePage.payback")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">
                    {plan.inputs.initial_investment <= 0
                      ? t("financePage.noSetup")
                      : monthOrNever(sm.payback_month, months)}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {t("financePage.profit12", { amount: formatInr(sm.total_profit) })}
                  </div>
                </CardContent>
              </Card>
            </section>

            {r.warnings.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>{t("financePage.watch")}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {r.warnings.map((w) => (
                    <div
                      key={w.code}
                      className={`flex items-start justify-between gap-3 rounded-xl border-2 p-4 ${severityStyle[w.severity]}`}
                    >
                      <p className="text-foreground">{warningText(w)}</p>
                      <span className="shrink-0 text-xs font-medium uppercase">{t(`severity.${w.severity}`)}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {plan.advice && (
              <Card className="border-2 border-primary">
                <CardHeader>
                  <CardTitle>{t("financePage.meaning")}</CardTitle>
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
                  <CardTitle>{t("financePage.flatTitle")}</CardTitle>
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
                      ? t("financePage.flatRunsOut", { month: flat.summary.cash_runs_out_month })
                      : flat.summary.total_profit < 0
                        ? t("financePage.flatLoss")
                        : t("financePage.flatOk")}
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[420px] text-left text-sm">
                      <thead className="text-muted-foreground">
                        <tr>
                          <th className="py-2 pr-4" />
                          <th className="py-2 pr-4">{t("financePage.yourPlan")}</th>
                          <th className="py-2">{t("financePage.flatTitle")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-t border-border">
                          <td className="py-2 pr-4">{t("financePage.profitOver", { months })}</td>
                          <td className="py-2 pr-4 font-medium">{formatInr(sm.total_profit)}</td>
                          <td className="py-2 font-medium">{formatInr(flat.summary.total_profit)}</td>
                        </tr>
                        <tr className="border-t border-border">
                          <td className="py-2 pr-4">{t("financePage.lowestCash")}</td>
                          <td className="py-2 pr-4 font-medium">{formatInr(sm.lowest_cash)}</td>
                          <td className="py-2 font-medium">{formatInr(flat.summary.lowest_cash)}</td>
                        </tr>
                        <tr className="border-t border-border">
                          <td className="py-2 pr-4">{t("financePage.firstProfit")}</td>
                          <td className="py-2 pr-4 font-medium">
                            {monthOrNever(sm.first_profitable_month, months)}
                          </td>
                          <td className="py-2 font-medium">
                            {monthOrNever(flat.summary.first_profitable_month, months)}
                          </td>
                        </tr>
                        <tr className="border-t border-border">
                          <td className="py-2 pr-4">{t("financePage.runsOut")}</td>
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
                {t("financePage.noGrowth")}
              </p>
            )}

            <Card>
              <CardHeader>
                <CardTitle>{t("financePage.cashChart")}</CardTitle>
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
                      labelFormatter={(m) => t("financePage.monthN", { n: m })}
                      formatter={(v, name) => [formatInr(Number(v)), String(name)]}
                    />
                    {flat && <Legend />}
                    <Line
                      type="monotone"
                      dataKey="cash"
                      name={t("financePage.yourPlan")}
                      stroke="var(--primary)"
                      strokeWidth={3}
                      dot={false}
                    />
                    {flat && (
                      <Line
                        type="monotone"
                        dataKey="flat_cash"
                        name={t("financePage.flatTitle")}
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
                <CardTitle>{t("financePage.profitChart")}</CardTitle>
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
                      labelFormatter={(m) => t("financePage.monthN", { n: m })}
                      formatter={(v) => [formatInr(Number(v)), t("financePage.th.profit")]}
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
                <CardTitle>{t("financePage.fullTable")}</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-4">{t("financePage.th.month")}</th>
                      <th className="py-2 pr-4">{t("financePage.th.sold")}</th>
                      <th className="py-2 pr-4">{t("financePage.th.sales")}</th>
                      <th className="py-2 pr-4">{t("financePage.th.profit")}</th>
                      <th className="py-2">{t("financePage.th.cash")}</th>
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
                  {t("financePage.footnote")}
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  )
}