import { Navigate, Route, Routes } from "react-router-dom"
import { PublicOnly, RequireAuth, RequireProfile } from "@/components/ProtectedRoute"
import LandingPage from "@/pages/LandingPage"
import LoginPage from "@/pages/LoginPage"
import SignupPage from "@/pages/SignupPage"
import OnboardingPage from "@/pages/OnboardingPage"
import DashboardPage from "@/pages/DashboardPage"
import ResearchPage from "@/pages/ResearchPage"
import FinancePage from "@/pages/FinancePage"
import DocumentsPage from "@/pages/DocumentsPage"
import TrackerPage from "@/pages/TrackerPage"
import SchemesPage from "@/pages/SchemesPage"

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />

      <Route element={<PublicOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route element={<RequireProfile />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/research" element={<ResearchPage />} />
          <Route path="/finance" element={<FinancePage />} />
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/tracker" element={<TrackerPage />} />
          <Route path="/schemes" element={<SchemesPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}