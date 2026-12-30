export { cn } from "cn"

/** ₹1.25 Cr, ₹85 L, ₹45,000 */
export function formatRupees(value: number | string | null | undefined) {
  const amount = Number(value ?? 0)
  const short = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 2 })
  if (amount >= 10_000_000) return `₹${short(amount / 10_000_000)} Cr`
  if (amount >= 100_000) return `₹${short(amount / 100_000)} L`
  return `₹${short(amount)}`
}

/** primary_sale becomes Primary sale */
export function sentence(value: string | null | undefined) {
  const words = (value ?? '').replaceAll('_', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}
