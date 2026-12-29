import data from "@/i18n/server.json"

type Lang = "hi" | "gu" | "mr"

const exact = data.exact as Record<string, Record<Lang, string>>

const patterns = data.patterns.map((p) => {
  const names = [...p.en.matchAll(/\{(\w+)\}/g)].map((m) => m[1])
  const source = p.en
    .split(/\{\w+\}/)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("(.+?)")
  return { regex: new RegExp(`^${source}$`), names, text: p as Record<Lang, string> }
})

const UNITS: Record<Lang, { lakh: string; crore: string }> = {
  hi: { lakh: "लाख", crore: "करोड़" },
  gu: { lakh: "લાખ", crore: "કરોડ" },
  mr: { lakh: "लाख", crore: "कोटी" },
}

export function translateServerText(text: string, language: string): string {
  if (language !== "hi" && language !== "gu" && language !== "mr") return text
  const found = exact[text]
  if (found) return found[language]
  const amount = text.match(/^Rs ([\d,.]+)( lakh| crore)?$/)
  if (amount) {
    const unit = amount[2]?.trim() as "lakh" | "crore" | undefined
    return unit ? `₹${amount[1]} ${UNITS[language][unit]}` : `₹${amount[1]}`
  }
  for (const { regex, names, text: target } of patterns) {
    const match = text.match(regex)
    if (match) {
      return names.reduce(
        (result, name, i) =>
          result.replace(`{${name}}`, () => translateServerText(match[i + 1], language)),
        target[language]
      )
    }
  }
  return text
}
