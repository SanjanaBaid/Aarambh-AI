import { useNavigate } from "react-router-dom"
import { useTranslation } from "react-i18next"
import { FileText, Landmark, Lightbulb, Mic, TrendingUp, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import AppHeader from "@/components/AppHeader"
import { useAuth } from "@/context/AuthContext"

const STAGES = [
  { id: "validate", icon: Lightbulb },
  { id: "plan", icon: FileText },
  { id: "register", icon: Landmark },
  { id: "mentors", icon: Users },
  { id: "grow", icon: TrendingUp },
] as const

const css = `
@import url("https://fonts.googleapis.com/css2?family=Cinzel:wght@800&display=swap");

.lp-header * {
  max-width: none;
}

.lp-header a,
.lp-header a * {
  font-family: "Cinzel", Georgia, serif;
  font-weight: 800;
}

.lp-header a {
  font-size: 1.5rem;
  line-height: 1.2;
}

@media (min-width: 700px) {
  .lp-header a {
    font-size: 3.75rem;
  }

  .lp-header button,
  .lp-header select {
    height: 3.25rem;
    border-radius: 1rem;
    font-size: 1.2rem;
  }

  .lp-header button {
    padding: 0 1.5rem;
  }

  .lp-header select {
    min-width: 9rem;
    padding: 0 1rem;
  }

  .lp-header button:has(> svg:only-child) {
    width: 3.25rem;
    padding: 0;
  }

  .lp-header button > svg:only-child {
    width: 1.6rem;
    height: 1.6rem;
  }
}
`

export default function LandingPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { t } = useTranslation()

  return (
    <div className="min-h-screen">
      <style>{css}</style>
      <div className="lp-header">
        <AppHeader>
          {user ? (
            <Button onClick={() => navigate("/dashboard")}>{t("common.dashboard")}</Button>
          ) : (
            <Button variant="ghost" onClick={() => navigate("/login")}>
              {t("common.login")}
            </Button>
          )}
        </AppHeader>
      </div>

      <main className="mx-auto max-w-6xl px-6 pb-20">
        <section className="py-16 text-center">
          <h1 className="text-4xl font-extrabold leading-tight sm:text-6xl">
            {t("landing.titleLine1")}
            <br />
            <span className="text-muted-foreground">{t("landing.titleLine2")}</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">
            {t("landing.subtitle")}
          </p>
          <Button
            size="lg"
            className="mt-8 gap-2 rounded-full"
            onClick={() => navigate(user ? "/dashboard" : "/signup")}
          >
            <Mic className="h-5 w-5" /> {t("landing.getStarted")}
          </Button>
        </section>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {STAGES.map(({ id, icon: Icon }) => (
            <Card key={id}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Icon className="h-5 w-5" /> {t(`landing.stages.${id}.title`)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground">
                {t(`landing.stages.${id}.text`)}
              </CardContent>
            </Card>
          ))}
        </section>
      </main>
    </div>
  )
}