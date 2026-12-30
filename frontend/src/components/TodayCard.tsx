import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { useTranslation } from "react-i18next"
import {
  ArrowRight,
  Check,
  Clock,
  History,
  PartyPopper,
  PencilLine,
  Repeat,
  Sparkles,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import ListenButton from "@/components/ListenButton"
import { api, type Language, type Stage, type Task, type Today } from "@/services/api"

const PAGES = {
  research: "/research",
  finance: "/finance",
  plan: "/plan",
  schemes: "/schemes",
  mentors: "/mentors",
  tracker: "/tracker",
  expand: "/expand",
} as const

const pending = new Map<string, Promise<Today>>()

function loadToday(key: string, language: Language) {
  const running = pending.get(key)
  if (running) return running
  const request = api.today(language).finally(() => pending.delete(key))
  pending.set(key, request)
  return request
}

function Ring({ done, total }: { done: number; total: number }) {
  const length = 2 * Math.PI * 26
  return (
    <div className="relative grid h-16 w-16 shrink-0 place-items-center">
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="32" cy="32" r="26" fill="none" strokeWidth="7" className="stroke-muted" />
        <circle
          cx="32"
          cy="32"
          r="26"
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - (total ? done / total : 0))}
          className="stroke-primary transition-all duration-500"
        />
      </svg>
      <span className="text-sm font-bold">
        {done}/{total}
      </span>
    </div>
  )
}

function useDay() {
  const { i18n } = useTranslation()
  return (value: string) =>
    new Date(`${value}T00:00:00`).toLocaleDateString(`${i18n.language}-IN`, {
      day: "numeric",
      month: "short",
    })
}

interface RowProps {
  task: Task
  number: number
  today: string
  onUpdate: (task: Task, change: { done?: boolean; skip?: boolean; note?: string }) => Promise<boolean>
}

function TaskRow({ task, number, today, onUpdate }: RowProps) {
  const { t } = useTranslation()
  const day = useDay()
  const done = task.status === "done"
  const [writing, setWriting] = useState(false)
  const [note, setNote] = useState(task.note ?? "")
  const [saving, setSaving] = useState(false)

  const tick = async () => {
    const saved = await onUpdate(task, { done: !done })
    if (saved && !done && !task.note) setWriting(true)
  }

  const save = async () => {
    setSaving(true)
    if (await onUpdate(task, { note })) setWriting(false)
    setSaving(false)
  }

  return (
    <li
      className={`rounded-2xl border-2 p-4 transition-colors ${
        done ? "border-primary bg-accent" : "border-border"
      }`}
    >
      <div className="flex items-start gap-3 sm:gap-4">
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={task.title}
          onClick={tick}
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-primary text-lg font-bold transition-transform hover:scale-110 ${
            done ? "bg-primary text-primary-foreground" : ""
          }`}
        >
          {done ? <Check className="h-6 w-6" /> : number}
        </button>
        <div className="min-w-0 flex-1 space-y-2">
          <h3 className={`text-lg font-bold leading-snug ${done ? "line-through" : ""}`}>{task.title}</h3>
          <div className="flex flex-wrap gap-2 text-xs font-medium">
            <span className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1">
              <Clock className="h-3.5 w-3.5" /> {t("advisor.minutes", { n: task.minutes })}
            </span>
            {!done && task.created_day < today && (
              <span className="flex items-center gap-1.5 rounded-full border border-primary px-3 py-1">
                <Repeat className="h-3.5 w-3.5" /> {t("advisor.carried", { date: day(task.created_day) })}
              </span>
            )}
          </div>
          <p>{task.how}</p>
          <p className="text-sm text-muted-foreground">
            <span className="font-semibold">{t("advisor.why")} </span>
            {task.why}
          </p>

          {task.note && !writing && (
            <p className="whitespace-pre-wrap break-words rounded-xl bg-muted p-3 text-sm">
              <span className="font-semibold">{t("advisor.yourNote")} </span>
              {task.note}
            </p>
          )}

          {writing && (
            <div className="space-y-2">
              <label htmlFor={`note-${task.id}`} className="block text-sm font-semibold">
                {t("advisor.noteLabel")}
              </label>
              <textarea
                id={`note-${task.id}`}
                value={note}
                maxLength={500}
                rows={3}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t("advisor.notePlaceholder")}
                className="w-full rounded-xl border border-input bg-background p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <div className="flex gap-2">
                <Button size="sm" disabled={saving} onClick={save}>
                  {t("advisor.save")}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setWriting(false)}>
                  {t("advisor.later")}
                </Button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-sm font-semibold">
            {!writing && (
              <button
                type="button"
                className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-primary-foreground"
                onClick={() => {
                  setNote(task.note ?? "")
                  setWriting(true)
                }}
              >
                <PencilLine className="h-4 w-4" /> {t("advisor.writeProgress")}
              </button>
            )}
            {!done && (
              <button
                type="button"
                className="text-muted-foreground underline-offset-4 hover:underline"
                onClick={() => onUpdate(task, { skip: true })}
              >
                {t("advisor.skip")}
              </button>
            )}
            {task.area in PAGES && (
              <Link to={PAGES[task.area as keyof typeof PAGES]} className="ml-auto flex items-center gap-1 underline-offset-4 hover:underline">
                {t("advisor.open", { page: "" })} <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </li>
  )
}

const REGISTER = {
  en: ["You are ready for the next level: Registered", "Last step: register your business. Udyam registration is free on the government portal.", "See how to register", "I have registered", "Have you finished registering your business?"],
  hi: ["आप अगले स्तर के लिए तैयार हैं: पंजीकृत", "आखिरी कदम: अपना व्यवसाय पंजीकृत करें। सरकारी पोर्टल पर उद्यम पंजीकरण मुफ़्त है।", "पंजीकरण कैसे करें", "मैंने पंजीकरण कर लिया", "क्या आपने अपने व्यवसाय का पंजीकरण पूरा कर लिया है?"],
  gu: ["તમે આગલા સ્તર માટે તૈયાર છો: નોંધાયેલ", "છેલ્લું પગલું: તમારો વ્યવસાય નોંધાવો. સરકારી પોર્ટલ પર ઉદ્યમ નોંધણી મફત છે.", "કેવી રીતે નોંધણી કરવી", "મેં નોંધણી કરી લીધી", "શું તમે વ્યવસાયની નોંધણી પૂરી કરી લીધી છે?"],
  mr: ["तुम्ही पुढच्या टप्प्यासाठी तयार आहात: नोंदणीकृत", "शेवटची पायरी: तुमचा व्यवसाय नोंदवा. सरकारी पोर्टलवर उद्यम नोंदणी मोफत आहे.", "नोंदणी कशी करावी", "मी नोंदणी केली", "तुम्ही व्यवसायाची नोंदणी पूर्ण केली आहे का?"],
}

interface TodayProps {
  stage: Stage
  onProgress: () => void
  onRegistered: () => void
}

export default function TodayCard({ stage, onProgress, onRegistered }: TodayProps) {
  const { t, i18n } = useTranslation()
  const day = useDay()
  const language = i18n.language as Language
  const register = REGISTER[language as keyof typeof REGISTER] ?? REGISTER.en
  const key = `${language}-${stage}`
  const [loaded, setLoaded] = useState<{ key: string; data: Today } | null>(null)
  const [error, setError] = useState("")
  const [attempt, setAttempt] = useState(0)
  const [history, setHistory] = useState<Task[] | null>(null)

  useEffect(() => {
    let active = true
    loadToday(key, language)
      .then((data) => {
        if (!active) return
        setLoaded({ key, data })
        setError("")
      })
      .catch((err: Error) => active && setError(err.message))
    return () => {
      active = false
    }
  }, [key, language, attempt])

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") setAttempt((n) => n + 1)
    }
    document.addEventListener("visibilitychange", refresh)
    return () => document.removeEventListener("visibilitychange", refresh)
  }, [])

  const data = loaded?.key === key ? loaded.data : null

  const update = async (task: Task, change: { done?: boolean; skip?: boolean; note?: string }) => {
    setError("")
    try {
      const saved = await api.updateTask(task.id, change)
      setLoaded(
        (old) =>
          old && {
            ...old,
            data: {
              ...old.data,
              completed:
                old.data.completed + (saved.status === "done" ? 1 : 0) - (task.status === "done" ? 1 : 0),
              tasks: old.data.tasks.map((item) => (item.id === saved.id ? saved : item)),
            },
          }
      )
      setHistory(null)
      if (change.skip) setAttempt((n) => n + 1)
      if (change.done !== undefined || change.note) onProgress()
      return true
    } catch (err) {
      setError(err instanceof Error ? err.message : t("advisor.failed"))
      return false
    }
  }

  const toggleHistory = async () => {
    if (history) {
      setHistory(null)
      return
    }
    try {
      setHistory(await api.taskHistory())
    } catch (err) {
      setError(err instanceof Error ? err.message : t("advisor.failed"))
    }
  }

  const tasks = data?.tasks.filter((task) => task.status !== "skipped") ?? []
  const done = tasks.filter((task) => task.status === "done").length
  const allDone = tasks.length > 0 && done === tasks.length
  const spoken = tasks
    .filter((task) => task.status === "open")
    .map((task, i) => `${i + 1}. ${task.title}. ${task.how}`)
    .join(" ")

  return (
    <section
      aria-labelledby="today-title"
      className="overflow-hidden rounded-3xl border-2 border-primary/40 bg-card shadow-lg"
    >
      <div className="flex flex-wrap items-center gap-4 bg-gradient-to-r from-accent/80 to-transparent p-5 sm:p-6">
        <Ring done={done} total={tasks.length || 3} />
        <div className="min-w-0 flex-1 basis-52">
          <h2 id="today-title" className="flex items-center gap-2 text-2xl font-extrabold">
            <Sparkles className="h-6 w-6 shrink-0" /> {t("advisor.title")}
          </h2>
          <p className="text-muted-foreground">{t("advisor.subtitle")}</p>
        </div>
        {spoken && <ListenButton key={spoken} text={spoken} />}
      </div>

      <div className="space-y-3 p-4 sm:p-6">
        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-destructive">{error}</p>
            {!data && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setError("")
                  setAttempt((n) => n + 1)
                }}
              >
                {t("advisor.retry")}
              </Button>
            )}
          </div>
        )}

        {!data && !error && (
          <div aria-live="polite" className="space-y-3">
            <p className="text-sm text-muted-foreground">{t("advisor.loading")}</p>
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        )}

        {data && (
          <ol className="space-y-3">
            {tasks.map((task, i) => (
              <TaskRow key={task.id} task={task} number={i + 1} today={data.day} onUpdate={update} />
            ))}
          </ol>
        )}

        {allDone && (
          <p role="status" className="flex items-center gap-2 font-semibold">
            <PartyPopper className="h-5 w-5 shrink-0" /> {t("advisor.celebrate")}
          </p>
        )}

        {allDone && stage === "validating" && (
          <div className="space-y-3 rounded-2xl border-2 border-primary bg-accent p-4">
            <h3 className="text-lg font-bold">{register[0]}</h3>
            <p>{register[1]}</p>
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={() => window.confirm(register[4]) && onRegistered()}>
                {register[3]}
              </Button>
              <Link to="/schemes" className="font-semibold underline">
                {register[2]}
              </Link>
            </div>
          </div>
        )}

        {data && data.completed > 0 && (
          <div className="border-t border-border pt-3">
            <Button variant="ghost" size="sm" className="gap-2" aria-expanded={!!history} onClick={toggleHistory}>
              <History className="h-4 w-4" /> {t("advisor.history", { total: data.completed })}
            </Button>
            {history && (
              <ul className="mt-2 max-h-64 space-y-2 overflow-y-auto">
                {history.map((task) => (
                  <li key={task.id} className="flex gap-3 rounded-xl bg-muted p-3 text-sm">
                    <Check className="mt-0.5 h-4 w-4 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="font-semibold">{task.title}</span>
                      {task.note && <span className="block text-muted-foreground">{task.note}</span>}
                    </span>
                    {task.closed_day && <span className="shrink-0 text-xs">{day(task.closed_day)}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  )
}