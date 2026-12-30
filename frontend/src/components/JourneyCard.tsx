import { useState } from "react"
import { Link } from "react-router-dom"
import { useTranslation } from "react-i18next"
import {
  ArrowRight,
  Check,
  CircleDashed,
  CircleCheck,
  Lightbulb,
  PartyPopper,
  Rocket,
  SearchCheck,
  Stamp,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import type { Journey, JourneyCheck, Stage } from "@/services/api"

const STAGES: Stage[] = ["idea", "validating", "registered", "running"]

const ICONS = { idea: Lightbulb, validating: SearchCheck, registered: Stamp, running: Rocket }

const LINKS: Record<JourneyCheck["key"], string | null> = {
  research: "/research",
  steps: null,
  finance: "/finance",
  plan: "/plan",
  registration: "/schemes",
  sales: "/tracker",
  month: "/tracker",
}

interface Props {
  stage: Stage
  journey: Journey | null
  onMove: (stage: Stage) => Promise<void>
}

export default function JourneyCard({ stage, journey, onMove }: Props) {
  const { t } = useTranslation()
  const [picked, setPicked] = useState<Stage | null>(null)
  const [moving, setMoving] = useState(false)
  const current = STAGES.indexOf(stage)
  const selected = picked ?? stage
  const selectedIndex = STAGES.indexOf(selected)
  const checks = journey?.checks[selected] ?? []
  const name = (code: Stage) => t(`dashboard.journey.${code}`)

  const move = async (target: Stage) => {
    if (!window.confirm(t("journey.confirm", { stage: name(target) }))) return
    setMoving(true)
    try {
      await onMove(target)
      setPicked(null)
    } finally {
      setMoving(false)
    }
  }

  const next = STAGES[current + 1]

  return (
    <section
      aria-labelledby="journey-title"
      className="rounded-3xl border-2 border-border bg-card p-4 shadow-lg sm:p-6"
    >
      <h2 id="journey-title" className="text-xl font-extrabold">
        {t("dashboard.yourJourney")}
      </h2>
      <p className="text-sm text-muted-foreground">{t("journey.hint")}</p>

      {journey?.moved && journey.moved.to_stage === stage && (
        <p role="status" className="mt-3 flex items-center gap-2 rounded-2xl bg-accent p-3 font-semibold">
          <PartyPopper className="h-5 w-5 shrink-0" />
          {t("journey.moved", { stage: name(stage) })}
        </p>
      )}

      <ol className="mt-5 grid grid-cols-4">
        {STAGES.map((code, i) => {
          const Icon = ICONS[code]
          return (
            <li key={code} className="relative flex flex-col items-center">
              {i > 0 && (
                <span
                  aria-hidden="true"
                  className={`absolute right-1/2 top-6 h-1 w-full -translate-y-1/2 ${
                    i <= current ? "bg-primary" : "bg-muted"
                  }`}
                />
              )}
              <button
                type="button"
                onClick={() => setPicked(code)}
                aria-pressed={code === selected}
                aria-current={code === stage ? "step" : undefined}
                className="group relative z-10 flex w-full flex-col items-center gap-2 rounded-2xl pb-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span
                  className={`grid h-12 w-12 place-items-center rounded-full border-2 transition-transform group-hover:scale-110 ${
                    i <= current
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card"
                  } ${code === selected ? "ring-4 ring-primary/30" : ""}`}
                >
                  {i < current && journey?.checks[code].every((c) => c.done) ? <Check className="h-6 w-6" /> : <Icon className="h-6 w-6" />}
                </span>
                <span
                  className={`break-words px-1 text-center text-xs sm:text-sm ${
                    code === selected ? "font-bold" : "text-muted-foreground"
                  }`}
                >
                  {name(code)}
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      <div className="mt-4 rounded-2xl bg-muted p-4">
        <p className="font-semibold">{t(`journey.about.${selected}`)}</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {(selected === "running" ? [] : checks).map(({ key, done }) => {
            const to = LINKS[key]
            const label = (
              <>
                {done ? (
                  <CircleCheck className="h-5 w-5 shrink-0" />
                ) : (
                  <CircleDashed className="h-5 w-5 shrink-0 text-muted-foreground" />
                )}
                <span className={done ? "line-through opacity-70" : ""}>{t(`journey.checks.${key}`)}</span>
              </>
            )
            return (
              <li key={key}>
                {to ? (
                  <Link
                    to={to}
                    className="flex h-full items-center gap-2 rounded-xl bg-card p-3 text-sm font-medium transition-colors hover:bg-accent"
                  >
                    {label}
                    <ArrowRight className="ml-auto h-4 w-4 shrink-0" />
                  </Link>
                ) : key === "steps" && (stage === "idea" || stage === "validating") ? (
                  <button
                    type="button"
                    onClick={() => document.getElementById("today-title")?.scrollIntoView({ behavior: "smooth" })}
                    className="flex h-full w-full items-center gap-2 rounded-xl bg-card p-3 text-left text-sm font-medium transition-colors hover:bg-accent"
                  >
                    {label}
                    <ArrowRight className="ml-auto h-4 w-4 shrink-0" />
                  </button>
                ) : (
                  <span className="flex h-full items-center gap-2 rounded-xl bg-card p-3 text-sm font-medium">
                    {label}
                  </span>
                )}
              </li>
            )
          })}
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          {selected !== stage && (
            <Button disabled={moving} variant={selectedIndex > current ? "default" : "outline"} onClick={() => move(selected)}>
              {t("journey.moveHere")}
            </Button>
          )}
          {selected === stage && next && (
            <Button disabled={moving} className="h-auto min-h-9 whitespace-normal py-1.5" onClick={() => move(next)}>
              {t(`journey.finish.${stage}`)}
            </Button>
          )}
        </div>
      </div>
    </section>
  )
}
