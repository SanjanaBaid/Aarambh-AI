import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import AppHeader from "@/components/AppHeader"
import { useAuth } from "@/context/AuthContext"
import type { Language, Stage } from "@/services/api"

const LANGUAGES: { code: Language; label: string }[] = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी" },
  { code: "gu", label: "ગુજરાતી" },
  { code: "mr", label: "मराठी" },
  { code: "bn", label: "বাংলা" },
  { code: "ta", label: "தமிழ்" },
  { code: "te", label: "తెలుగు" },
]

const STAGES: { code: Stage; title: string; text: string }[] = [
  { code: "idea", title: "Just an idea", text: "I want to start something but haven't begun." },
  { code: "validating", title: "Testing my idea", text: "I'm checking if people will buy." },
  { code: "registered", title: "Ready to launch", text: "I'm registered or about to start selling." },
  { code: "running", title: "Already running", text: "I have a business and want to grow it." },
]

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
  const existing = user?.profile

  const [step, setStep] = useState(0)
  const [language, setLanguage] = useState<Language>(existing?.language ?? "en")
  const [state, setState] = useState(existing?.state ?? "")
  const [city, setCity] = useState(existing?.city ?? "")
  const [stage, setStage] = useState<Stage>(existing?.business_stage ?? "idea")
  const [idea, setIdea] = useState(existing?.business_idea ?? "")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  const canContinue = step !== 1 || (state.trim() !== "" && city.trim() !== "")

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
      setError(err instanceof Error ? err.message : "Could not save your details")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="mx-auto max-w-2xl px-6 py-6">
        <div className="mb-6 flex gap-2" aria-label={`Step ${step + 1} of ${TOTAL_STEPS}`}>
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <div
              key={i}
              className={`h-2 flex-1 rounded-full ${i <= step ? "bg-primary" : "bg-muted"}`}
            />
          ))}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">
              {step === 0 && "Which language are you most comfortable in?"}
              {step === 1 && "Where will your business be?"}
              {step === 2 && "Where are you right now?"}
              {step === 3 && "Tell us about your idea"}
            </CardTitle>
            <CardDescription>
              {step === 0 && "Aarambh will talk to you in this language."}
              {step === 1 && "We use this to find nearby markets, schemes and mentors."}
              {step === 2 && "Pick the one that fits best. You can change it later."}
              {step === 3 && "A few words are enough. You can skip this for now."}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            {step === 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {LANGUAGES.map((l) => (
                  <Option
                    key={l.code}
                    title={l.label}
                    selected={language === l.code}
                    onClick={() => setLanguage(l.code)}
                  />
                ))}
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="state">State</Label>
                  <Input
                    id="state"
                    list="states"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="Start typing, e.g. Gujarat"
                  />
                  <datalist id="states">
                    {STATES.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="city">Town or city</Label>
                  <Input
                    id="city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Ahmedabad"
                  />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {STAGES.map((s) => (
                  <Option
                    key={s.code}
                    title={s.title}
                    text={s.text}
                    selected={stage === s.code}
                    onClick={() => setStage(s.code)}
                  />
                ))}
              </div>
            )}

            {step === 3 && (
              <div className="space-y-2">
                <Label htmlFor="idea">What do you want to build or sell?</Label>
                <textarea
                  id="idea"
                  value={idea}
                  onChange={(e) => setIdea(e.target.value)}
                  rows={5}
                  maxLength={2000}
                  placeholder="e.g. Home-made pickles sold to nearby colleges and offices"
                  className="w-full rounded-lg border border-input bg-transparent p-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            )}

            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}

            <div className="flex justify-between">
              <Button variant="ghost" disabled={step === 0 || busy} onClick={() => setStep(step - 1)}>
                Back
              </Button>
              {step < TOTAL_STEPS - 1 ? (
                <Button size="lg" disabled={!canContinue} onClick={() => setStep(step + 1)}>
                  Continue
                </Button>
              ) : (
                <Button size="lg" disabled={busy} onClick={finish}>
                  {busy ? "Saving…" : "Finish"}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}