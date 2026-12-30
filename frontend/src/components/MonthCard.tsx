import { Link } from "react-router-dom"
import { useTranslation } from "react-i18next"
import { CalendarCheck, CalendarClock } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import type { Journey } from "@/services/api"

export default function MonthCard({ status }: { status: Journey["this_month"] }) {
  const { t, i18n } = useTranslation()
  const month = new Date(`${status.month}-01T00:00:00`).toLocaleDateString(`${i18n.language}-IN`, {
    month: "long",
    year: "numeric",
  })
  const money = (value: number | null) => `₹${(value ?? 0).toLocaleString("en-IN")}`
  const Icon = status.updated ? CalendarCheck : CalendarClock

  return (
    <section
      aria-labelledby="month-title"
      className="flex flex-wrap items-center gap-4 rounded-3xl border-2 border-primary/40 bg-gradient-to-r from-accent/80 to-card p-5 shadow-lg sm:p-6"
    >
      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
        <Icon className="h-7 w-7" />
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <h2 id="month-title" className="text-2xl font-extrabold">
          {t(status.updated ? "month.doneTitle" : "month.dueTitle", { month })}
        </h2>
        <p className="text-muted-foreground">
          {status.updated
            ? t("month.doneText", { sales: money(status.revenue), profit: money(status.profit) })
            : t("month.dueText")}
        </p>
      </div>
      <Link to="/tracker" className={buttonVariants({ variant: status.updated ? "outline" : "default", size: "lg" })}>
        {t(status.updated ? "month.view" : "month.update")}
      </Link>
    </section>
  )
}
