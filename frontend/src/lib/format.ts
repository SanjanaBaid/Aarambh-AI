export function formatInr(n: number) {
  const sign = n < 0 ? "-" : ""
  const v = Math.abs(n)
  if (v >= 1e7) return `${sign}₹${(v / 1e7).toFixed(2)} Cr`
  if (v >= 1e5) return `${sign}₹${(v / 1e5).toFixed(2)} L`
  return `${sign}₹${Math.round(v).toLocaleString("en-IN")}`
}