import { useEffect, useRef } from "react"
import { Link } from "react-router-dom"
import { ArrowLeft } from "lucide-react"

const LETTERS = ["A", "A", "R", "A", "M", "B", "H"]
const BRAND_NAMES = ["Aarambh", "आरंभ", "आरम्भ"]

export default function SideBrand() {
  const rail = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const page = rail.current?.parentElement
    if (!page) return
    const mark = () => {
      page.querySelectorAll<HTMLElement>("a, span, b, strong, h1, p, div, select, button").forEach((element) => {
        if (element.closest("main") || element === rail.current || rail.current?.contains(element)) return
        if (element.tagName === "SELECT") {
          element.classList.add("sb-lang")
          for (let node = element.parentElement; node && node !== page; node = node.parentElement) node.classList.add("sb-wide")
        } else if (element.tagName === "BUTTON") {
          if ((element.textContent?.trim().length ?? 0) > 1) element.classList.add("sb-action")
        } else if (BRAND_NAMES.includes(element.textContent?.trim() ?? "")) element.classList.add("sb-old-brand")
      })
    }
    mark()
    const observer = new MutationObserver(mark)
    observer.observe(page, { childList: true, subtree: true, characterData: true })
    return () => observer.disconnect()
  }, [])

  return (
    <>
      <Link to="/" className="sb-home" aria-label="Home" title="Home">
        <ArrowLeft />
      </Link>
      <div ref={rail} className="sb-rail" role="img" aria-label="Aarambh">
        <style>{css}</style>
        {LETTERS.map((letter, index) => (
          <span key={index} aria-hidden="true">
            {letter}
          </span>
        ))}
      </div>
    </>
  )
}

const css = `
@import url("https://fonts.googleapis.com/css2?family=Cinzel:wght@800&display=swap");

:root {
  --sb-width: clamp(108px, 10vw, 150px);
}

.sb-rail {
  position: fixed;
  top: 132px;
  left: 0;
  z-index: 30;
  display: none;
  flex-direction: column;
  align-items: center;
  width: var(--sb-width);
  color: var(--foreground);
  font-family: "Cinzel", Georgia, serif;
  font-size: min(5rem, calc((100vh - 156px) / 7.7));
  font-weight: 800;
  line-height: 1.08;
  text-shadow: 0 0 22px color-mix(in srgb, var(--foreground) 35%, transparent);
  user-select: none;
  pointer-events: none;
}

.sb-home {
  display: none;
}

.sb-wide.sb-wide {
  max-width: none;
}

.sb-lang.sb-lang {
  width: 6.5rem;
  min-width: 0;
  height: 2.5rem;
  padding: 0 0.5rem;
  border: 2px solid var(--foreground);
  border-radius: 0.75rem;
  background-color: var(--foreground);
  color: var(--background);
  font-size: 0.95rem;
  font-weight: 700;
  cursor: pointer;
}

.sb-lang option {
  background-color: var(--background);
  color: var(--foreground);
}

@media (min-width: 700px) {
  .sb-action.sb-action {
    height: 3rem;
    padding: 0 1.25rem;
    font-size: 1.1rem;
  }
}

@media (min-width: 1100px) {
  .sb-rail {
    display: flex;
  }

  div:not(:has(> main > a[href="/dashboard"])) > .sb-rail {
    top: 88px;
  }

  div:not(:has(> main > a[href="/dashboard"])) > .sb-home {
    position: fixed;
    top: 16px;
    left: calc((var(--sb-width) - 56px) / 2);
    z-index: 40;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 56px;
    height: 56px;
    border: 2px solid color-mix(in srgb, var(--foreground) 35%, transparent);
    border-radius: 18px;
    background: var(--background);
    color: var(--foreground);
    transition: background 0.2s, color 0.2s;
  }

  div:not(:has(> main > a[href="/dashboard"])) > .sb-home:hover {
    background: var(--foreground);
    color: var(--background);
  }

  .sb-home svg {
    width: 2rem;
    height: 2rem;
  }

  .sb-old-brand {
    visibility: hidden;
  }

  main > a[href="/dashboard"] {
    position: fixed;
    top: 16px;
    left: 8px;
    z-index: 40;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    width: calc(var(--sb-width) - 16px);
    margin: 0;
    padding: 10px 6px;
    border: 2px solid color-mix(in srgb, var(--foreground) 35%, transparent);
    border-radius: 18px;
    background: var(--background);
    color: var(--foreground);
    font-size: 0.95rem;
    font-weight: 700;
    line-height: 1.2;
    text-align: center;
    transition: background 0.2s, color 0.2s;
  }

  main > a[href="/dashboard"]:hover {
    background: var(--foreground);
    color: var(--background);
  }

  main > a[href="/dashboard"] svg {
    width: 2rem;
    height: 2rem;
  }
}

@media (min-width: 1100px) and (max-width: 1499.98px) {
  div:has(> .sb-rail) {
    padding-left: var(--sb-width);
  }
}
`