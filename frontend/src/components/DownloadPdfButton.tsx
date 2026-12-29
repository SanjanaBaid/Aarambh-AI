import { useState } from "react"
import { Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { api } from "@/services/api"

export default function DownloadPdfButton({
  kind,
  id,
}: {
  kind: "research" | "finance" | "plan"
  id: number
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const download = async () => {
    setError("")
    setBusy(true)
    try {
      await api.downloadPdf(kind, id)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button variant="outline" onClick={download} disabled={busy} className="gap-2">
        <Download className="h-4 w-4" />
        {busy ? "Preparing PDF…" : "Download PDF"}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}