// What a buyer pays on top of the price. Rates checked in December 2026: check them again before changing the date.
export const CHECKED = 'December 2026'

const KARNATAKA = ['bengaluru', 'bangalore', 'mysuru', 'mysore', 'mangaluru', 'mangalore', 'hubballi', 'hubli', 'belagavi']
export const inKarnataka = (city: string | null) => Boolean(city && KARNATAKA.some((one) => city.toLowerCase().includes(one)))

/** Karnataka's stamp duty, with the cess (10% of the duty) and the city surcharge (2% of it), and the registration fee. */
export function karnatakaFees(price: number) {
  const duty = price <= 2_000_000 ? 0.02 : price <= 4_500_000 ? 0.03 : 0.05
  return { stamp: price * duty * 1.12, registration: price * 0.02 }
}

/** GST on a home that is still being built. The 1% also needs a small home, which the page says. */
export const gstOn = (price: number) => price * (price <= 4_500_000 ? 0.01 : 0.05)

export function monthlyPayment(loan: number, yearlyRate: number, years: number) {
  const rate = yearlyRate / 1200
  const months = years * 12
  return rate ? (loan * rate) / (1 - (1 + rate) ** -months) : loan / months
}
