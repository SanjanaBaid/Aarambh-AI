import { useTranslation } from "react-i18next"
import { dateLocale } from "@/lib/format"
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { ArrowLeft, Calculator, FileText, Lightbulb } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import AppHeader from "@/components/AppHeader"
import SideBrand from "@/components/SideBrand"
import DownloadPdfButton from "@/components/DownloadPdfButton"
import { api, type DocumentItem } from "@/services/api"

const KINDS = {
  research: { icon: Lightbulb },
  finance: { icon: Calculator },
  plan: { icon: FileText },
}

export default function DocumentsPage() {
  const { t } = useTranslation()
  const [items, setItems] = useState<DocumentItem[] | null>(null)
  const [error, setError] = useState("")

  useEffect(() => {
    api
      .listDocuments()
      .then(setItems)
      .catch((err) =>
        setError(err instanceof Error ? err.message : t("documentsPage.failed"))
      )
  }, [t])

  return (
    <div className="min-h-screen">
      <SideBrand />
      <AppHeader />
      <main className="mx-auto max-w-4xl space-y-6 px-6 pb-20">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> {t("common.backDash")}
        </Link>

        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">{t("documentsPage.title")}</h1>
          <p className="mt-2 text-muted-foreground">
            {t("documentsPage.subtitle")}
          </p>
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        {!error && items === null && <p className="text-muted-foreground">{t("common.loadingDots")}</p>}

        {items !== null && items.length === 0 && (
          <Card>
            <CardContent className="space-y-3 pt-6">
              <p className="text-muted-foreground">{t("documentsPage.empty")}</p>
              <div className="flex flex-wrap gap-4">
                <Link to="/research" className="font-medium underline">
                  {t("documentsPage.goResearch")}
                </Link>
                <Link to="/finance" className="font-medium underline">
                  {t("documentsPage.goFinance")}
                </Link>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="space-y-3">
          {items?.map((item) => {
            const { icon: Icon } = KINDS[item.kind]
            return (
              <Card key={`${item.kind}-${item.id}`}>
                <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-6">
                  <div className="flex min-w-0 items-start gap-3">
                    <Icon className="mt-1 h-5 w-5 shrink-0" />
                    <div className="min-w-0">
                      <div className="truncate font-semibold">
                        {item.kind === "finance" && item.title === "Financial plan"
                          ? t("documentsPage.kinds.finance")
                          : item.title}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {t(`documentsPage.kinds.${item.kind}`)} ·{" "}
                        {new Date(item.created_at).toLocaleDateString(dateLocale(), {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </div>
                    </div>
                  </div>
                  <DownloadPdfButton kind={item.kind} id={item.id} />
                </CardContent>
              </Card>
            )
          })}
        </div>
      </main>
    </div>
  )
}