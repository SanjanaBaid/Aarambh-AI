import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { useTranslation } from "react-i18next"
import AppHeader from "@/components/AppHeader"
import { useAuth } from "@/context/AuthContext"
import { cleanContact } from "@/services/api"

const GROW_MS = 3600
const DARK = "#001420"
const LIGHT = "#fcd5ab"
const BRAND = "Aarambh"
const BRAND_NAMES = [BRAND, "आरंभ", "आरम्भ"]

function isDarkColor(color: string) {
  const context = document.createElement("canvas").getContext("2d")
  if (!context) return true
  context.fillStyle = color
  context.fillRect(0, 0, 1, 1)
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data
  return 0.299 * r + 0.587 * g + 0.114 * b < 128
}

function useIsDark() {
  const probe = useRef<HTMLSpanElement>(null)
  const [isDark, setIsDark] = useState(true)

  useLayoutEffect(() => {
    const read = () => {
      if (probe.current) setIsDark(isDarkColor(getComputedStyle(probe.current).backgroundColor))
    }
    read()
    const observer = new MutationObserver(read)
    const options = { attributes: true, attributeFilter: ["class", "data-theme", "style"] }
    observer.observe(document.documentElement, options)
    observer.observe(document.body, options)
    return () => observer.disconnect()
  }, [])

  return { probe, isDark }
}

function useTypewriter(text: string) {
  const length = Array.from(text).length
  const [count, setCount] = useState(() =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ? Number.MAX_SAFE_INTEGER : 0,
  )

  useEffect(() => {
    if (count >= length) return
    const timer = window.setTimeout(() => setCount(count + 1), 320)
    return () => window.clearTimeout(timer)
  }, [count, length])

  return count
}

function useHeaderBrand() {
  const header = useRef<HTMLDivElement>(null)
  const [brand, setBrand] = useState(BRAND)

  useLayoutEffect(() => {
    header.current?.querySelectorAll<HTMLElement>("a, span, b, strong, h1, p, div").forEach((element) => {
      const text = element.textContent?.trim() ?? ""
      const isBrand = BRAND_NAMES.includes(text) || element.getAttribute("href") === "/"
      if (!isBrand) return
      element.style.visibility = "hidden"
      if (text && text !== brand) setBrand(text)
    })
  })

  return { header, brand }
}

function useMoonGrowth() {
  const [progress, setProgress] = useState(() =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 0,
  )
  const frame = useRef(0)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let start = 0
    const tick = (now: number) => {
      start = start || now
      const next = Math.min((now - start) / GROW_MS, 1)
      setProgress(next)
      if (next < 1) frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame.current)
  }, [])

  const finish = () => {
    cancelAnimationFrame(frame.current)
    setProgress(1)
  }

  return { progress, finish }
}

export default function LoginPage() {
  const { login } = useAuth()
  const { t } = useTranslation()
  const [identifier, setIdentifier] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const { probe, isDark } = useIsDark()
  const { header, brand } = useHeaderBrand()
  const typed = useTypewriter(brand)
  const letters = Array.from(brand)
  const { progress, finish } = useMoonGrowth()

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError("")
    setBusy(true)
    try {
      await login(cleanContact(identifier), password)
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.loginFailed"))
    } finally {
      setBusy(false)
    }
  }

  const eased = progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2
  const angle = ((140 + 430 * eased) * Math.PI) / 180
  const offset = 6 + 100 * progress ** 2.2
  const full = progress === 1
  const theme = {
    "--sky": isDark ? DARK : LIGHT,
    "--moon": isDark ? LIGHT : DARK,
    "--hi": `color-mix(in srgb, ${isDark ? LIGHT : DARK}, white ${isDark ? 75 : 12}%)`,
    "--lo": isDark ? DARK : "black",
  } as CSSProperties

  return (
    <div className="lm-page min-h-screen" style={theme}>
      <style>{css}</style>
      <span ref={probe} className="bg-background text-foreground" hidden />
      <div ref={header} className="lm-bar">
        <AppHeader />
      </div>
      <div className="lm-header">
        <Link to="/" className="lm-brand" aria-label={brand}>
          <span className="lm-typed">{letters.slice(0, typed).join("")}</span>
          <span className="lm-untyped">{letters.slice(typed).join("")}</span>
        </Link>
      </div>
      <div className="lm-stars" aria-hidden="true" />
      <main className="lm-main">
        <div className={full ? "lm-orbit lm-full" : "lm-orbit"} onClick={finish}>
          <div className="lm-moon" aria-hidden="true">
            <div className="lm-halo" />
            <svg className="lm-phase" viewBox="0 0 100 100">
              <defs>
                <mask id="lm-shadow" maskUnits="userSpaceOnUse" x="-10" y="-10" width="120" height="120">
                  <circle cx="50" cy="50" r="50" fill="white" />
                  <circle
                    cx={50 + offset * Math.cos(angle)}
                    cy={50 + offset * Math.sin(angle)}
                    r="50.4"
                    fill="black"
                  />
                </mask>
              </defs>
              <circle className="lm-night" cx="50" cy="50" r="49.8" />
              <circle className="lm-light" cx="50" cy="50" r="50" mask="url(#lm-shadow)" />
            </svg>
            <div className="lm-surface" />
          </div>

          <form onSubmit={onSubmit} onFocus={finish} className="lm-form">
            <h1 className="lm-title">{t("auth.loginTitle")}</h1>
            <p className="lm-subtitle">{t("auth.loginDescription")}</p>

            <div className="lm-field">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="8" r="4.5" />
                <path d="M3.5 21c0-4.7 3.8-7 8.5-7s8.5 2.3 8.5 7z" />
              </svg>
              <input
                id="identifier"
                aria-label={t("auth.contactLabel")}
                placeholder={t("auth.contactLabel")}
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />
            </div>

            <div className="lm-field">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 10V7.5a6 6 0 0 1 12 0V10h1.5v11h-15V10zm2.5 0h7V7.5a3.5 3.5 0 0 0-7 0z" />
              </svg>
              <input
                id="password"
                aria-label={t("auth.passwordLabel")}
                placeholder={t("auth.passwordLabel")}
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <label className="lm-toggle">
              <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
              <span className="lm-switch" />
              {t("auth.showPassword", "Show password")}
            </label>

            {error && (
              <p role="alert" className="lm-error">
                {error}
              </p>
            )}

            <button type="submit" className="lm-button" disabled={busy}>
              {busy ? t("auth.loggingIn") : t("common.login")}
            </button>

            <p className="lm-signup">
              {t("auth.newHere")} <Link to="/signup">{t("auth.createAccountLink")}</Link>
            </p>
          </form>
        </div>
      </main>
    </div>
  )
}

const css = `
.lm-page {
  position: relative;
  isolation: isolate;
  overflow: clip;
  background: var(--sky);
}

.lm-stars {
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background-image:
    radial-gradient(1.5px 1.5px at 20px 30px, var(--moon), transparent),
    radial-gradient(1px 1px at 130px 80px, var(--moon), transparent),
    radial-gradient(1px 1px at 70px 190px, var(--moon), transparent),
    radial-gradient(1.5px 1.5px at 210px 160px, var(--moon), transparent);
  background-size: 260px 240px, 310px 290px, 370px 330px, 430px 390px;
  opacity: 0.35;
  animation: lm-twinkle 4s ease-in-out infinite alternate;
}

.lm-bar header,
.lm-bar header > div {
  max-width: none;
  border: 0;
  background: transparent;
  box-shadow: none;
}

.lm-bar a[href="/"] {
  visibility: hidden;
}

.lm-bar button,
.lm-bar select {
  zoom: 1.3;
  border-color: color-mix(in srgb, var(--moon) 40%, transparent);
  background-color: var(--sky);
  color: var(--moon);
}

.lm-header {
  display: flex;
  justify-content: center;
  padding: 0 16px;
}

.lm-brand {
  color: var(--moon);
  font-size: clamp(3rem, 9vw, 6rem);
  font-weight: 800;
  line-height: 1.2;
  white-space: nowrap;
}

.lm-typed {
  margin-right: -4px;
  border-right: 4px solid var(--moon);
  animation: lm-caret 0.9s step-end infinite;
}

.lm-untyped {
  visibility: hidden;
}

.lm-main {
  display: flex;
  justify-content: center;
  padding: 16px 12px 40px;
}

.lm-orbit {
  --size: max(460px, min(500px, calc(100vh - 210px)));
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--size);
  height: var(--size);
  font-size: calc(var(--size) / 36);
}

.lm-moon {
  position: absolute;
  inset: 0;
}

.lm-halo,
.lm-surface {
  position: absolute;
  inset: 0;
  border-radius: 50%;
}

.lm-halo {
  background: conic-gradient(from 0deg, transparent, var(--moon), transparent 45%, color-mix(in srgb, var(--moon) 45%, transparent) 75%, transparent);
  filter: blur(26px);
  opacity: 0.3;
  animation: lm-spin 9s linear infinite;
}

.lm-full .lm-halo {
  opacity: 0.65;
}

.lm-phase {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  filter:
    drop-shadow(0 0 6px color-mix(in srgb, var(--moon) 75%, transparent))
    drop-shadow(0 0 30px color-mix(in srgb, var(--moon) 40%, transparent));
}

.lm-night {
  fill: color-mix(in srgb, var(--sky) 95%, var(--moon));
}

.lm-light {
  fill: var(--moon);
}

.lm-surface {
  opacity: 0;
  transition: opacity 0.9s ease;
  background:
    radial-gradient(circle at 24% 22%, var(--hi), transparent 42%),
    radial-gradient(circle at 76% 24%, color-mix(in srgb, var(--sky) 7%, transparent) 0 5%, transparent 6%),
    radial-gradient(circle at 17% 66%, color-mix(in srgb, var(--sky) 6%, transparent) 0 7%, transparent 8%),
    radial-gradient(circle at 72% 84%, color-mix(in srgb, var(--sky) 6%, transparent) 0 4%, transparent 5%),
    var(--moon);
  box-shadow:
    inset -22px -22px 50px color-mix(in srgb, var(--lo) 28%, transparent),
    inset 18px 18px 40px color-mix(in srgb, var(--hi) 50%, transparent);
}

.lm-surface::after {
  content: "";
  position: absolute;
  inset: 4.5%;
  border-radius: 50%;
  box-shadow:
    -6px -6px 16px color-mix(in srgb, var(--hi) 55%, transparent),
    8px 8px 20px color-mix(in srgb, var(--lo) 22%, transparent),
    inset 3px 3px 8px color-mix(in srgb, var(--hi) 40%, transparent),
    inset -3px -3px 8px color-mix(in srgb, var(--lo) 12%, transparent);
}

.lm-full .lm-surface {
  opacity: 1;
}

.lm-form {
  position: relative;
  width: 19.5em;
  color: var(--sky);
  text-align: center;
  opacity: 0;
  transform: translateY(14px) scale(0.96);
  pointer-events: none;
  transition: opacity 0.7s ease 0.3s, transform 0.7s ease 0.3s;
}

.lm-full .lm-form {
  opacity: 1;
  transform: none;
  pointer-events: auto;
}

.lm-title {
  margin: 0;
  font-size: 2.2em;
  font-weight: 800;
  line-height: 1.15;
  text-shadow: 2px 2px 3px color-mix(in srgb, var(--lo) 25%, transparent), -1px -1px 1px color-mix(in srgb, var(--hi) 70%, transparent);
}

.lm-subtitle {
  margin: 0.3em 0 1.5em;
  font-size: 0.9em;
  opacity: 0.8;
}

.lm-field {
  display: flex;
  align-items: center;
  gap: 0.8em;
  height: 3.3em;
  margin-bottom: 1.1em;
  padding: 0 1.1em;
  border: 1px solid color-mix(in srgb, var(--sky) 18%, transparent);
  border-radius: 0.9em;
  background: var(--moon);
  box-shadow:
    inset 4px 4px 9px color-mix(in srgb, var(--lo) 24%, transparent),
    inset -4px -4px 9px color-mix(in srgb, var(--hi) 65%, transparent);
  transition: box-shadow 0.25s, border-color 0.25s;
}

.lm-field:focus-within {
  border-color: color-mix(in srgb, var(--sky) 55%, transparent);
  box-shadow:
    inset 4px 4px 9px color-mix(in srgb, var(--lo) 24%, transparent),
    inset -4px -4px 9px color-mix(in srgb, var(--hi) 65%, transparent),
    0 0 12px color-mix(in srgb, var(--lo) 30%, transparent);
}

.lm-field svg {
  flex: none;
  width: 1.15em;
  height: 1.15em;
  fill: currentColor;
  opacity: 0.6;
}

.lm-field:focus-within svg {
  opacity: 1;
}

.lm-field input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--sky);
  font-size: max(16px, 1em);
}

.lm-field input::placeholder {
  color: color-mix(in srgb, var(--sky) 65%, transparent);
  font-size: 0.9em;
}

.lm-field input:-webkit-autofill {
  -webkit-text-fill-color: var(--sky);
  -webkit-box-shadow: 0 0 0 40px var(--moon) inset;
}

.lm-toggle {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.7em;
  width: 100%;
  margin-bottom: 1.3em;
  font-size: 0.9em;
  cursor: pointer;
}

.lm-toggle input {
  position: absolute;
  opacity: 0;
}

.lm-switch {
  position: relative;
  width: 2.8em;
  height: 1.5em;
  border-radius: 1em;
  border: 1px solid color-mix(in srgb, var(--sky) 45%, transparent);
  box-shadow:
    inset 2px 2px 5px color-mix(in srgb, var(--lo) 30%, transparent),
    inset -2px -2px 5px color-mix(in srgb, var(--hi) 70%, transparent);
  transition: background 0.25s;
}

.lm-switch::after {
  content: "";
  position: absolute;
  top: 0.15em;
  left: 0.15em;
  width: 1.2em;
  height: 1.2em;
  border-radius: 50%;
  background: color-mix(in srgb, var(--sky) 55%, var(--moon));
  box-shadow: 1px 1px 4px color-mix(in srgb, var(--lo) 45%, transparent);
  transition: transform 0.25s;
}

.lm-toggle input:checked + .lm-switch {
  background: var(--sky);
}

.lm-toggle input:checked + .lm-switch::after {
  transform: translateX(1.3em);
  background: var(--moon);
}

.lm-toggle input:focus-visible + .lm-switch {
  outline: 2px solid var(--sky);
  outline-offset: 2px;
}

.lm-error {
  margin: -0.4em 0 1em;
  font-size: 0.85em;
  font-weight: 700;
}

.lm-button {
  width: 100%;
  height: 3.3em;
  border: 1px solid color-mix(in srgb, var(--sky) 30%, transparent);
  border-radius: 0.9em;
  background: var(--moon);
  color: var(--sky);
  font-weight: 800;
  text-transform: uppercase;
  cursor: pointer;
  box-shadow:
    6px 6px 14px color-mix(in srgb, var(--lo) 28%, transparent),
    -6px -6px 14px color-mix(in srgb, var(--hi) 65%, transparent);
  transition: transform 0.15s, box-shadow 0.15s;
}

.lm-button:hover:not(:disabled) {
  transform: translateY(-2px);
}

.lm-button:active:not(:disabled) {
  transform: none;
  box-shadow:
    inset 4px 4px 9px color-mix(in srgb, var(--lo) 28%, transparent),
    inset -4px -4px 9px color-mix(in srgb, var(--hi) 65%, transparent);
}

.lm-button:focus-visible {
  outline: 2px solid var(--sky);
  outline-offset: 3px;
}

.lm-button:disabled {
  opacity: 0.6;
  cursor: wait;
}

.lm-signup {
  margin: 1.3em 0 0;
  font-size: 0.9em;
}

.lm-signup a {
  font-weight: 800;
  text-decoration: underline;
}

@media (min-width: 900px) {
  .lm-bar {
    position: absolute;
    inset: 12px 16px auto;
    z-index: 2;
    pointer-events: none;
  }

  .lm-bar button,
  .lm-bar select,
  .lm-bar a {
    pointer-events: auto;
  }

  .lm-header {
    padding-top: 18px;
  }
}

@media (max-width: 560px) {
  .lm-orbit {
    flex-direction: column;
    gap: 28px;
    width: 100%;
    height: auto;
    font-size: 16px;
  }

  .lm-moon {
    position: relative;
    width: 150px;
    height: 150px;
    flex: none;
  }

  .lm-form {
    box-sizing: border-box;
    width: 100%;
    max-width: 22em;
    padding: 2em 1.4em;
    border-radius: 2em;
    background: var(--moon);
  }
}

@keyframes lm-caret {
  50% { border-color: transparent; }
}

@keyframes lm-spin {
  to { transform: rotate(360deg); }
}

@keyframes lm-twinkle {
  to { opacity: 0.7; }
}

@media (prefers-reduced-motion: reduce) {
  .lm-halo,
  .lm-stars,
  .lm-typed {
    animation: none;
  }
}
`