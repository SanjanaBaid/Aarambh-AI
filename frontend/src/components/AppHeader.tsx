import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import LanguageSwitcher from "@/components/LanguageSwitcher"
import ThemeToggle from "@/components/ThemeToggle"

export default function AppHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-5">
      <Link to="/" className="text-2xl font-bold tracking-tight">
        Aarambh
      </Link>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {children}
        <LanguageSwitcher />
        <ThemeToggle />
      </div>
    </header>
  )
}
