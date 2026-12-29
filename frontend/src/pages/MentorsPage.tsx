import { useServerText } from "@/lib/useServerText"
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { useTranslation } from "react-i18next"
import { ArrowLeft, ExternalLink } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import AppHeader from "@/components/AppHeader"
import SideBrand from "@/components/SideBrand"
import ListenButton from "@/components/ListenButton"
import { useAuth } from "@/context/AuthContext"
import { api, type Mentor, type Stage } from "@/services/api"

const STAGES: Stage[] = ["idea", "validating", "registered", "running"]

export default function MentorsPage() {
  const { t } = useTranslation()
  const tx = useServerText()
  const { user } = useAuth()
  const [state, setState] = useState(user?.profile?.state ?? "")
  const [stage, setStage] = useState<Stage>(user?.profile?.business_stage ?? "idea")
  const [woman, setWoman] = useState(false)
  const [rural, setRural] = useState(false)
  const [mentors, setMentors] = useState<Mentor[] | null>(null)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      api
        .matchMentors({ state: state.trim(), stage, woman_founder: woman, rural })
        .then((list) => {
          if (!active) return
          setError("")
          setMentors(list)
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : t("mentorsPage.failed"))
        })
    }, 300)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [state, stage, woman, rural, t])

  return (
    <div className="min-h-screen">
      <SideBrand />
      <AppHeader />
      <main className="mx-auto max-w-4xl space-y-6 px-6 pb-20">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> {t("mentorsPage.back")}
        </Link>

        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">{t("mentorsPage.title")}</h1>
          <p className="mt-2 text-muted-foreground">{t("mentorsPage.subtitle")}</p>
        </div>

        <Card>
          <CardContent className="space-y-4 pt-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="state" className="font-medium">
                  {t("mentorsPage.state")}
                </label>
                <Input id="state" maxLength={60} value={state} onChange={(e) => setState(e.target.value)} />
              </div>
              <div className="space-y-2">
                <label htmlFor="stage" className="font-medium">
                  {t("mentorsPage.stage")}
                </label>
                <select
                  id="stage"
                  value={stage}
                  onChange={(e) => setStage(e.target.value as Stage)}
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {STAGES.map((code) => (
                    <option key={code} value={code}>
                      {t(`dashboard.journey.${code}`)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2">
                <input type="checkbox" className="h-5 w-5 accent-primary" checked={woman} onChange={(e) => setWoman(e.target.checked)} />
                {t("mentorsPage.woman")}
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" className="h-5 w-5 accent-primary" checked={rural} onChange={(e) => setRural(e.target.checked)} />
                {t("mentorsPage.rural")}
              </label>
            </div>
          </CardContent>
        </Card>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {!error && mentors === null && <p className="text-muted-foreground">{t("mentorsPage.loading")}</p>}
        {mentors !== null && mentors.length === 0 && (
          <p className="text-muted-foreground">{t("mentorsPage.none")}</p>
        )}

        <div className="space-y-4">
          {mentors?.map((m) => (
            <Card key={m.id}>
              <CardHeader>
                <CardTitle>{tx(m.name)}</CardTitle>
                <p className="text-sm text-muted-foreground">{tx(m.run_by)}</p>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {m.reasons.map((reason) => (
                    <span key={reason} className="rounded-full bg-muted px-3 py-0.5 text-xs">
                      {t(`mentorsPage.reasons.${reason}`)}
                    </span>
                  ))}
                </div>
                <p>{tx(m.offers)}</p>
                <p className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">{t("mentorsPage.who")}: </span>
                  {tx(m.who_can_apply)}
                </p>
                <ListenButton text={`${tx(m.name)}. ${tx(m.offers)} ${tx(m.who_can_apply)}`} />
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                  <a href={m.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold underline">
                    {t("mentorsPage.visit")} <ExternalLink className="h-4 w-4" />
                  </a>
                  <a href={m.source_url} target="_blank" rel="noreferrer" className="text-muted-foreground underline">
                    {t("mentorsPage.checked", { date: m.verified_on })}
                  </a>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </main>
    </div>
  )
}
