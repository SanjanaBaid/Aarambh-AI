import { useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import SideBrand from "@/components/SideBrand"
import AppHeader from "@/components/AppHeader"
import { useAuth } from "@/context/AuthContext"
import { cleanContact, isValidContact } from "@/services/api"

export default function SignupPage() {
  const { signup } = useAuth()
  const { t } = useTranslation()
  const [fullName, setFullName] = useState("")
  const [contact, setContact] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError("")

    if (!isValidContact(contact)) {
      setError(t("auth.invalidContact"))
      return
    }
    if (password.length < 8) {
      setError(t("auth.shortPassword"))
      return
    }

    const c = cleanContact(contact)
    setBusy(true)
    try {
      await signup({
        full_name: fullName.trim(),
        password,
        ...(c.includes("@") ? { email: c } : { phone: c }),
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.signupFailed"))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen">
      <SideBrand />
      <AppHeader />
      <main className="mx-auto flex max-w-md px-6 py-10">
        <Card className="w-full">
          <CardHeader>
            <CardTitle className="text-2xl">{t("auth.signupTitle")}</CardTitle>
            <CardDescription>{t("auth.signupDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">{t("auth.nameLabel")}</Label>
                <Input
                  id="name"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  minLength={2}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="contact">{t("auth.contactLabel")}</Label>
                <Input
                  id="contact"
                  autoComplete="username"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">{t("auth.passwordNewLabel")}</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" size="lg" className="w-full" disabled={busy}>
                {busy ? t("auth.creatingAccount") : t("auth.createAccount")}
              </Button>
              <p className="text-center text-sm text-muted-foreground">
                {t("auth.alreadyRegistered")}{" "}
                <Link to="/login" className="font-medium text-foreground underline">
                  {t("common.login")}
                </Link>
              </p>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
