import { useTranslation } from "react-i18next"
import { Navigate, Outlet } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"

function Loading() {
  const { t } = useTranslation()
  return <div className="grid min-h-screen place-items-center text-muted-foreground">{t("common.loadingDots")}</div>
}

export function PublicOnly() {
  const { user, loading } = useAuth()
  if (loading) return <Loading />
  if (user) return <Navigate to={user.profile ? "/dashboard" : "/onboarding"} replace />
  return <Outlet />
}

export function RequireAuth() {
  const { user, loading } = useAuth()
  if (loading) return <Loading />
  if (!user) return <Navigate to="/login" replace />
  return <Outlet />
}

export function RequireProfile() {
  const { user } = useAuth()
  if (!user?.profile) return <Navigate to="/onboarding" replace />
  return <Outlet />
}