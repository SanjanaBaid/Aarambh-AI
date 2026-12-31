import { useCallback, useEffect, useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { useTranslation } from "react-i18next"
import { ArrowLeft, LocateFixed, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import AppHeader from "@/components/AppHeader"
import SideBrand from "@/components/SideBrand"
import ListenButton from "@/components/ListenButton"
import ExpansionMap from "@/components/ExpansionMap"
import { api, type ExpansionResult, type Town } from "@/services/api"
import { formatInr } from "@/lib/format"

const VEHICLES = { bike: 4, auto: 12, car: 14, tempo: 22 }

const SELECT =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"

export default function ExpansionPage() {
  const { t } = useTranslation()
  const [origin, setOrigin] = useState<[number, number] | null>(null)
  const [locating, setLocating] = useState(false)
  const [towns, setTowns] = useState<Town[]>([])
  const [state, setState] = useState("")
  const [town, setTown] = useState("")
  const [profit, setProfit] = useState("")
  const [items, setItems] = useState("100")
  const [buyers, setBuyers] = useState("1")
  const [vehicle, setVehicle] = useState<keyof typeof VEHICLES>("auto")
  const [perKm, setPerKm] = useState(String(VEHICLES.auto))
  const [other, setOther] = useState("0")
  const [trips, setTrips] = useState("4")
  const [hours, setHours] = useState("8")
  const [result, setResult] = useState<ExpansionResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    api
      .listFinance()
      .then((plans) => {
        const value = plans[0]?.result.unit_economics.contribution_per_unit
        if (value && value > 0) setProfit((current) => current || String(Math.round(value * 100) / 100))
      })
      .catch(() => undefined)
    api
      .listTowns()
      .then(setTowns)
      .catch(() => undefined)
  }, [])

  const states = [...new Set(towns.map((item) => item.state))]
  const local = towns.filter((item) => item.state === state)

  const choose = useCallback((latitude: number, longitude: number) => {
    setOrigin([latitude, longitude])
    setResult(null)
    setError("")
  }, [])

  const pickPoint = useCallback(
    (latitude: number, longitude: number) => {
      setState("")
      setTown("")
      choose(latitude, longitude)
    },
    [choose]
  )

  const locate = () => {
    if (!navigator.geolocation) {
      setError(t("expandPage.noLocation"))
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false)
        pickPoint(position.coords.latitude, position.coords.longitude)
      },
      () => {
        setLocating(false)
        setError(t("expandPage.noLocation"))
      },
      { timeout: 10000 }
    )
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError("")
    if (!origin) {
      setError(t("expandPage.needLocation"))
      return
    }
    if (!(Number(profit) > 0) || !(Number(items) >= 1)) {
      setError(t("expandPage.needNumbers"))
      return
    }
    setLoading(true)
    try {
      setResult(
        await api.planExpansion({
          latitude: origin[0],
          longitude: origin[1],
          profit_per_item: Number(profit),
          items_per_trip: Math.round(Number(items)),
          buyers_per_thousand: Number(buyers) || 1,
          cost_per_km: Number(perKm) || 0,
          other_trip_cost: Number(other) || 0,
          trips_per_month: Math.round(Number(trips)) || 1,
          max_hours: Number(hours) || 8,
        })
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : t("expandPage.failed"))
    } finally {
      setLoading(false)
    }
  }

  const best = result?.opportunities[0]
  const summary = best
    ? t("expandPage.summary", {
        place: best.name,
        net: formatInr(best.net_per_trip),
        km: best.road_km,
        travel: formatInr(best.travel_cost),
      })
    : ""

  const field = (id: string, value: string, set: (v: string) => void, step = "any") => (
    <div className="space-y-2">
      <label htmlFor={id} className="font-medium">
        {t(`expandPage.fields.${id}`)}
      </label>
      <Input id={id} type="number" min={0} step={step} value={value} onChange={(e) => set(e.target.value)} />
    </div>
  )

  return (
    <div className="min-h-screen">
      <SideBrand />
      <AppHeader />
      <main className="mx-auto max-w-4xl space-y-6 px-6 pb-20">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> {t("expandPage.back")}
        </Link>

        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">{t("expandPage.title")}</h1>
          <p className="mt-2 text-muted-foreground">{t("expandPage.subtitle")}</p>
        </div>

        <Card>
          <CardContent className="space-y-4 pt-6">
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" size="lg" className="gap-2" onClick={locate} disabled={locating}>
                <LocateFixed className="h-5 w-5" />
                {locating ? t("expandPage.locating") : t("expandPage.useLocation")}
              </Button>
              <select
                aria-label={t("expandPage.pickState")}
                className={`${SELECT} sm:w-56`}
                value={state}
                onChange={(e) => {
                  setState(e.target.value)
                  setTown("")
                }}
              >
                <option value="">{t("expandPage.pickState")}</option>
                {states.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              {state && (
                <select
                  aria-label={t("expandPage.pickTown")}
                  className={`${SELECT} sm:w-56`}
                  value={town}
                  onChange={(e) => {
                    setTown(e.target.value)
                    const found = local[Number(e.target.value)]
                    if (e.target.value && found) choose(found.latitude, found.longitude)
                  }}
                >
                  <option value="">{t("expandPage.pickTown")}</option>
                  {local.map((item, i) => (
                    <option key={`${item.name}-${item.latitude}`} value={i}>
                      {item.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <p className="text-sm text-muted-foreground">{t("expandPage.mapHint")}</p>
            <ExpansionMap
              origin={origin}
              places={result?.opportunities ?? []}
              onPick={pickPoint}
              label={t("expandPage.title")}
            />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <form onSubmit={submit} noValidate className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {field("profit", profit, setProfit)}
                {field("items", items, setItems, "1")}
                {field("buyers", buyers, setBuyers)}
                <div className="space-y-2">
                  <label htmlFor="vehicle" className="font-medium">
                    {t("expandPage.fields.vehicle")}
                  </label>
                  <select
                    id="vehicle"
                    className={SELECT}
                    value={vehicle}
                    onChange={(e) => {
                      const next = e.target.value as keyof typeof VEHICLES
                      setVehicle(next)
                      setPerKm(String(VEHICLES[next]))
                    }}
                  >
                    {Object.keys(VEHICLES).map((key) => (
                      <option key={key} value={key}>
                        {t(`expandPage.vehicles.${key}`)}
                      </option>
                    ))}
                  </select>
                </div>
                {field("perKm", perKm, setPerKm)}
                {field("other", other, setOther)}
                {field("trips", trips, setTrips, "1")}
                {field("hours", hours, setHours)}
              </div>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" size="lg" disabled={loading} className="gap-2">
                <Search className="h-5 w-5" />
                {loading ? t("expandPage.working") : t("expandPage.find")}
              </Button>
            </form>
          </CardContent>
        </Card>

        {result && (
          <>
            {best ? (
              <Card className="border-2 border-primary">
                <CardContent className="space-y-2 pt-6">
                  <p className="text-lg font-semibold">{summary}</p>
                  <ListenButton text={summary} />
                </CardContent>
              </Card>
            ) : (
              <Card className="border-2 border-destructive">
                <CardContent className="pt-6">
                  <p className="font-semibold">{t("expandPage.none")}</p>
                </CardContent>
              </Card>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              {result.opportunities.map((o, i) => (
                <Card key={`${o.name}-${o.latitude}`}>
                  <CardHeader>
                    <CardTitle>
                      {i + 1}. {o.name}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">
                      {o.state} · {o.road_km} km · {o.hours} {t("expandPage.hoursUnit")}
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-1">
                    <div className="flex justify-between gap-3">
                      <span>{t("expandPage.earnings", { count: o.items_sold })}</span>
                      <span>{formatInr(o.earnings)}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span>{t("expandPage.travel")}</span>
                      <span>− {formatInr(o.travel_cost)}</span>
                    </div>
                    <div className="flex justify-between gap-3 border-t border-border pt-2 text-lg font-bold">
                      <span>{t("expandPage.net")}</span>
                      <span>{formatInr(o.net_per_trip)}</span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {t("expandPage.month", { value: formatInr(o.net_per_month) })}
                    </p>
                    {o.travel_share_percent > 50 && (
                      <p className="text-sm font-medium text-destructive">{t("expandPage.risky")}</p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>

            <p className="text-sm text-muted-foreground">
              {t("expandPage.counts", {
                checked: result.checked,
                loss: result.loss_making,
                far: result.too_far,
              })}{" "}
              {t(`expandPage.source.${result.distance_source}`)}
            </p>
          </>
        )}

        <p className="text-sm text-muted-foreground">{t("expandPage.disclaimer")}</p>
      </main>
    </div>
  )
}
