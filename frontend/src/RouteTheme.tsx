import { useEffect } from "react"
import { useLocation } from "react-router-dom"
import "@/theme.css"

export default function RouteTheme() {
  const { pathname } = useLocation()
  useEffect(() => {
    document.documentElement.dataset.page = pathname.slice(1)
  }, [pathname])
  return null
}
