import { useState, type CSSProperties } from "react"
import { useNavigate } from "react-router-dom"
import { useTranslation } from "react-i18next"
import { FileText, Landmark, Lightbulb, Mic, TrendingUp, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import AppHeader from "@/components/AppHeader"
import { useAuth } from "@/context/AuthContext"

const STAGES = [
  { id: "validate", icon: Lightbulb, color: "#ffb627" },
  { id: "plan", icon: FileText, color: "#ff7a59" },
  { id: "register", icon: Landmark, color: "#f25c9a" },
  { id: "mentors", icon: Users, color: "#9b7bff" },
  { id: "grow", icon: TrendingUp, color: "#22c7b0" },
] as const

const css = `
@import url("https://fonts.googleapis.com/css2?family=Cinzel:wght@800&display=swap");

.lp {
  --background: #fff6ec; --foreground: #231447; --muted: #fbe6dc;
  --muted-foreground: #5b4b7a; --primary: #231447; --primary-foreground: #fff6ec;
  --border: #e9cfe0; --input: #e9cfe0;
  background: radial-gradient(circle at 10% 0%, #ffd58a66, transparent 40%),
    radial-gradient(circle at 95% 25%, #f25c9a33, transparent 40%),
    radial-gradient(circle at 50% 100%, #22c7b033, transparent 45%), var(--background);
  color: var(--foreground);
  overflow-x: hidden;
}
.dark .lp {
  --background: #150c2e; --foreground: #fff1dc; --muted: #2a1c52;
  --muted-foreground: #cbbbe8; --primary: #fff1dc; --primary-foreground: #150c2e;
  --border: #3d2b70; --input: #3d2b70;
}

.lp-header * { max-width: none; }
.lp-header a, .lp-header a * { font-family: "Cinzel", Georgia, serif; font-weight: 800; }
.lp-header a { font-size: 1.5rem; line-height: 1.2; }
.lp-header button, .lp-header select { border-radius: 999px; }
@media (min-width: 700px) {
  .lp-header a { font-size: 5.5rem; }
  .lp-header button, .lp-header select { height: 2.75rem; font-size: 1rem; }
  .lp-header button { padding: 0 1.25rem; }
  .lp-header select { padding: 0 1rem; }
  .lp-header button:has(> svg:only-child) { width: 2.75rem; padding: 0; }
}

.lp-line2 {
  background: linear-gradient(90deg, #f59e0b, #f25c9a, #8b5cf6);
  -webkit-background-clip: text; background-clip: text; color: transparent;
}

.lp .lp-cta {
  height: 4rem; padding: 0 2.5rem; border-radius: 999px; font-size: 1.25rem; font-weight: 700;
  color: #231447; background: linear-gradient(90deg, #ffb627, #ff7a59);
  animation: lp-ripple 2.4s ease-out infinite;
}
@keyframes lp-ripple {
  0% { box-shadow: 0 0 0 0 #ff7a5999, 0 0 0 0 #ffb62766; }
  100% { box-shadow: 0 0 0 1.25rem #ff7a5900, 0 0 0 2.5rem #ffb62700; }
}

.lp-flow { display: flex; flex-direction: column; align-items: center; }
.lp-step { display: flex; flex-direction: column; align-items: center; }
.lp-step + .lp-step::before {
  content: ""; width: 4px; height: 2rem;
  background: linear-gradient(var(--from), var(--c));
}
.lp-node {
  width: 9.5rem; height: 9.5rem; border-radius: 50%; border: 4px solid var(--c);
  background: color-mix(in srgb, var(--c) 14%, var(--background));
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: .5rem; padding: .75rem; font-weight: 700; text-align: center; cursor: pointer;
  transition: transform .2s, background .2s, box-shadow .2s;
}
.lp-node:hover { transform: scale(1.07); }
.lp-node:focus-visible { outline: 3px solid var(--foreground); outline-offset: 4px; }
.lp-node[aria-pressed="true"] {
  background: var(--c); color: #1b0f36; transform: scale(1.08);
  box-shadow: 0 0 0 8px color-mix(in srgb, var(--c) 30%, transparent);
}
@media (min-width: 900px) {
  .lp-flow, .lp-step { flex-direction: row; justify-content: center; }
  .lp-step + .lp-step::before {
    width: 2.5rem; height: 4px;
    background: linear-gradient(90deg, var(--from), var(--c));
  }
}

.lp-detail {
  border: 3px solid var(--c); border-radius: 999px; padding: 1.5rem 2.5rem;
  background: color-mix(in srgb, var(--c) 14%, var(--background));
}

@media (prefers-reduced-motion: reduce) {
  .lp .lp-cta { animation: none; }
  .lp-node { transition: none; }
}
`

export default function LandingPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { t } = useTranslation()
  const [active, setActive] = useState(0)
  const current = STAGES[active]

  return (
    <div className="lp min-h-screen">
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
        <section className="py-14 text-center">
          <h1 className="text-4xl font-extrabold leading-tight sm:text-6xl">
            {t("landing.titleLine1")}
            <br />
            <span className="lp-line2">{t("landing.titleLine2")}</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-xl text-muted-foreground">
            {t("landing.subtitle")}
          </p>
          <Button
            className="lp-cta mt-10 gap-3"
            onClick={() => navigate(user ? "/dashboard" : "/signup")}
          >
            <Mic className="size-6" /> {t("landing.getStarted")}
          </Button>
        </section>

        <section>
          <div className="lp-flow">
            {STAGES.map(({ id, icon: Icon, color }, i) => (
              <div
                key={id}
                className="lp-step"
                style={{ "--c": color, "--from": STAGES[i - 1]?.color ?? color } as CSSProperties}
              >
                <button
                  type="button"
                  className="lp-node"
                  aria-pressed={i === active}
                  onClick={() => setActive(i)}
                >
                  <Icon className="size-8" />
                  <span>{t(`landing.stages.${id}.title`)}</span>
                </button>
              </div>
            ))}
          </div>

          <div
            className="lp-detail mx-auto mt-10 max-w-2xl text-center"
            style={{ "--c": current.color } as CSSProperties}
            aria-live="polite"
          >
            <h2 className="text-2xl font-bold">{t(`landing.stages.${current.id}.title`)}</h2>
            <p className="mt-2 text-lg">{t(`landing.stages.${current.id}.text`)}</p>
          </div>
        </section>
      </main>
    </div>
  )
}
