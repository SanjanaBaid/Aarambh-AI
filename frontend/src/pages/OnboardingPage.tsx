import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import AppHeader from "@/components/AppHeader"
import SideBrand from "@/components/SideBrand"
import VoiceButton from "@/components/VoiceButton"
import { useAuth } from "@/context/AuthContext"
import { LANGUAGES, setAppLanguage } from "@/i18n"
import type { Language, Stage } from "@/services/api"

const STAGE_CODES: Stage[] = ["idea", "validating", "registered", "running"]

const STATES = [
  "Andhra Pradesh", "Assam", "Bihar", "Chhattisgarh", "Delhi", "Goa", "Gujarat", "Haryana",
  "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra",
  "Odisha", "Punjab", "Rajasthan", "Tamil Nadu", "Telangana", "Uttar Pradesh",
  "Uttarakhand", "West Bengal",
]

function Option({
  selected,
  onClick,
  title,
  text,
}: {
  selected: boolean
  onClick: () => void
  title: string
  text?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`rounded-xl border-2 p-4 text-left transition-colors ${
        selected ? "border-primary bg-accent" : "border-border hover:bg-muted"
      }`}
    >
      <div className="text-lg font-semibold">{title}</div>
      {text && <div className="mt-1 text-sm text-muted-foreground">{text}</div>}
    </button>
  )
}

const TOTAL_STEPS = 4

export default function OnboardingPage() {
  const { user, saveProfile } = useAuth()
  const navigate = useNavigate()
  const { t, i18n } = useTranslation()
  const existing = user?.profile

  const currentLanguage = LANGUAGES.find((l) => l.code === i18n.language)?.code ?? "en"
  const [step, setStep] = useState(0)
  const [language, setLanguage] = useState<Language>(existing?.language ?? currentLanguage)
  const [state, setState] = useState(existing?.state ?? "")
  const [city, setCity] = useState(existing?.city ?? "")
  const [stage, setStage] = useState<Stage>(existing?.business_stage ?? "idea")
  const [idea, setIdea] = useState(existing?.business_idea ?? "")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setLanguage(currentLanguage)
  }, [currentLanguage])

  const canContinue = step !== 1 || (state.trim() !== "" && city.trim() !== "")

  const chooseLanguage = (code: Language) => {
    setLanguage(code)
    setAppLanguage(code)
  }

  const finish = async () => {
    setError("")
    setBusy(true)
    try {
      await saveProfile({
        language,
        state: state.trim(),
        city: city.trim(),
        business_stage: stage,
        business_idea: idea.trim() || null,
      })
      navigate("/dashboard")
    } catch (err) {
      setError(err instanceof Error ? err.message : t("onboarding.saveFailed"))
    } finally {
      setBusy(false)
    }
  }

  const titles = [
    t("onboarding.languageTitle"),
    t("onboarding.placeTitle"),
    t("onboarding.stageTitle"),
    t("onboarding.ideaTitle"),
  ]
  const hints = [
    t("onboarding.languageHint"),
    t("onboarding.placeHint"),
    t("onboarding.stageHint"),
    t("onboarding.ideaHint"),
  ]

  return (
    <div className="min-h-screen">
      <SideBrand />
      <AppHeader />
      <main className="mx-auto max-w-2xl px-6 py-6">
        <div
          className="mb-6 flex gap-2"
          aria-label={t("onboarding.stepOf", { current: step + 1, total: TOTAL_STEPS })}
        >
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <div
              key={i}
              className={`h-2 flex-1 rounded-full ${i <= step ? "bg-primary" : "bg-muted"}`}
            />
          ))}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">{titles[step]}</CardTitle>
            <CardDescription>{hints[step]}</CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            {step === 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {LANGUAGES.map((l) => (
                  <Option
                    key={l.code}
                    title={l.label}
                    selected={language === l.code}
                    onClick={() => chooseLanguage(l.code)}
                  />
                ))}
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="state">{t("onboarding.state")}</Label>
                  <Input
                    id="state"
                    list="states"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder={t("onboarding.statePlaceholder")}
                  />
                  <datalist id="states">
                    {STATES.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="city">{t("onboarding.city")}</Label>
                  <Input
                    id="city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder={t("onboarding.cityPlaceholder")}
                  />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {STAGE_CODES.map((code) => (
                  <Option
                    key={code}
                    title={t(`onboarding.stages.${code}.title`)}
                    text={t(`onboarding.stages.${code}.text`)}
                    selected={stage === code}
                    onClick={() => setStage(code)}
                  />
                ))}
              </div>
            )}

            {step === 3 && (
              <div className="space-y-3">
                <Label htmlFor="idea">{t("onboarding.ideaLabel")}</Label>
                <textarea
                  id="idea"
                  value={idea}
                  onChange={(e) => setIdea(e.target.value)}
                  rows={5}
                  maxLength={2000}
                  placeholder={t("onboarding.ideaPlaceholder")}
                  className="w-full rounded-lg border border-input bg-transparent p-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <VoiceButton
                  onText={(text) => setIdea((previous) => (previous ? `${previous} ${text}` : text))}
                />
                <p className="text-sm text-muted-foreground">{t("voice.tapToSpeak")}</p>
              </div>
            )}

            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}

            <div className="flex justify-between">
              <Button variant="ghost" disabled={step === 0 || busy} onClick={() => setStep(step - 1)}>
                {t("common.back")}
              </Button>
              {step < TOTAL_STEPS - 1 ? (
                <Button size="lg" disabled={!canContinue} onClick={() => setStep(step + 1)}>
                  {t("common.continue")}
                </Button>
              ) : (
                <Button size="lg" disabled={busy} onClick={finish}>
                  {busy ? t("common.saving") : t("common.finish")}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}