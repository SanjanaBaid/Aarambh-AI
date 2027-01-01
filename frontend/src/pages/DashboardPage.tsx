import { useCallback, useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useTranslation } from "react-i18next"
import {
  Calculator,
  FileText,
  Landmark,
  Lightbulb,
  LogOut,
  MapPin,
  TrendingUp,
  Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import AppHeader from "@/components/AppHeader"
import SideBrand from "@/components/SideBrand"
import JourneyCard from "@/components/JourneyCard"
import MonthCard from "@/components/MonthCard"
import AdvisorChat from "@/components/AdvisorChat"
import TodayCard from "@/components/TodayCard"
import { useAuth } from "@/context/AuthContext"
import { api, type Journey, type Stage } from "@/services/api"
import "@/dashboard-theme.css"

const MODULES = [
  { id: "research", icon: Lightbulb, to: "/research" },
  { id: "finance", icon: Calculator, to: "/finance" },
  { id: "plan", icon: FileText, to: "/plan" },
  { id: "schemes", icon: Landmark, to: "/schemes" },
  { id: "mentors", icon: Users, to: "/mentors" },
  { id: "tracker", icon: TrendingUp, to: "/tracker" },
] as const

export default function DashboardPage() {
  const { user, logout, refreshUser } = useAuth()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const profile = user?.profile
  const [journey, setJourney] = useState<Journey | null>(null)
  const [error, setError] = useState("")
  const savedStage = profile?.business_stage
  const stage: Stage = journey?.stage ?? savedStage ?? "idea"
  const working = stage === "idea" || stage === "validating"

  const showError = useCallback((err: Error) => setError(err.message), [])

  const loadJourney = useCallback(() => {
    api.checkJourney().then(setJourney).catch(showError)
  }, [showError])

  useEffect(loadJourney, [loadJourney])

  useEffect(() => {
    if (journey && journey.stage !== savedStage) refreshUser().catch(showError)
  }, [journey, savedStage, refreshUser, showError])

  const move = async (target: Stage) => {
    setError("")
    try {
      setJourney(await api.setStage(target))
    } catch (err) {
      showError(err as Error)
    }
  }

  return (
    <div className="dash min-h-screen">
      <SideBrand />
      <AppHeader>
        <Button variant="outline" className="gap-2" onClick={() => navigate("/expand")}>
          <MapPin className="h-4 w-4" /> {t("expandPage.button")}
        </Button>
        <Button variant="outline" className="gap-2" onClick={() => navigate("/documents")}>
          <FileText className="h-4 w-4" /> {t("common.myDocuments")}
        </Button>
        <Button
          variant="outline"
          className="gap-2"
          onClick={() => {
            if (!window.confirm(t("common.confirmLogout"))) return
            logout()
            navigate("/")
          }}
        >
          <LogOut className="h-4 w-4" /> {t("common.logout")}
        </Button>
      </AppHeader>

      <main className="mx-auto max-w-6xl space-y-8 px-6 pb-20">
        <section>
          <h1 className="text-3xl font-extrabold sm:text-4xl">
            {t("dashboard.greeting", { name: user?.full_name.split(" ")[0] })}
          </h1>
          <p className="mt-2 text-muted-foreground">
            {[profile?.city, profile?.state].filter(Boolean).join(", ")}
            {profile?.business_idea ? ` · ${profile.business_idea}` : ""}
          </p>
        </section>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <JourneyCard stage={stage} journey={journey} onMove={move} />

        {journey &&
          (working ? (
            <TodayCard stage={stage} onProgress={loadJourney} onAdvance={move} />
          ) : (
            <MonthCard status={journey.this_month} />
          ))}

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map(({ id, icon: Icon, to }) => {
            const card = (
              <Card className={to ? "h-full transition-colors hover:bg-muted" : "h-full"}>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <Icon className="h-5 w-5" /> {t(`dashboard.modules.${id}.title`)}
                    </span>
                    {!to && (
                      <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                        {t("dashboard.soon")}
                      </span>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-muted-foreground">
                  {t(`dashboard.modules.${id}.text`)}
                </CardContent>
              </Card>
            )
            return to ? (
              <Link key={id} to={to} className="block">
                {card}
              </Link>
            ) : (
              <div key={id}>{card}</div>
            )
          })}
        </section>

        <AdvisorChat onMoved={loadJourney} />
      </main>
    </div>
  )
}