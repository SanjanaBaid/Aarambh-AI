import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import ThemeToggle from "@/components/ThemeToggle"

export default function AppHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
      <Link to="/" className="text-2xl font-bold tracking-tight">
        Aarambh
      </Link>
      <div className="flex items-center gap-2">
        {children}
        <ThemeToggle />
      </div>
    </header>
  )
}