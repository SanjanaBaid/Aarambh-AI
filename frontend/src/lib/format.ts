import i18n from "@/i18n"

export function dateLocale() {
  return i18n.language === "mr" ? "mr-IN-u-nu-latn" : `${i18n.language}-IN`
}

const UNITS: Record<string, { crore: string; lakh: string }> = {
  en: { crore: "Cr", lakh: "L" },
  hi: { crore: "करोड़", lakh: "लाख" },
  gu: { crore: "કરોડ", lakh: "લાખ" },
  mr: { crore: "कोटी", lakh: "लाख" },
}

export function formatInr(n: number) {
  const sign = n < 0 ? "-" : ""
  const v = Math.abs(n)
  const units = UNITS[i18n.language] ?? UNITS.en
  if (v >= 1e7) return `${sign}₹${(v / 1e7).toFixed(2)} ${units.crore}`
  if (v >= 1e5) return `${sign}₹${(v / 1e5).toFixed(2)} ${units.lakh}`
  return `${sign}₹${Math.round(v).toLocaleString("en-IN")}`
}