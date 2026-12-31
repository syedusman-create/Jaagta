export const STEPS = [
  ['Set your budget', 'Count your savings and ask a bank how much it would lend you. Keep money aside for taxes, fees and moving in.'],
  ['Choose two or three', 'Compare the area, the size, the price and the handover date. Look at the way to work at the hour you would travel.'],
  ['Visit', 'See the site or the home and the streets around it. Ask which floors and facings are still open, and at what price.'],
  ['Check the papers', 'Look up the RERA number yourself, and let a property lawyer read the title and the agreement before you pay.'],
  ['Book and sign', 'Pay the booking amount against a receipt. For a home still being built, the builder may not take more than 10% before you both sign a registered agreement.'],
  ['Register and move in', 'Pay the stamp duty and the registration fee, register the home in your name, and check every room before you take the keys.'],
] as const

export function BuyingSteps({ count = STEPS.length }: { count?: number }) {
  return (
    <ol className="grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
      {STEPS.slice(0, count).map(([title, text], index) => <li key={title} className="grid grid-cols-[2.25rem_1fr]"><span className="text-2xl leading-7 font-bold text-brand-gold-dark">{index + 1}</span><span><span className="block text-xl leading-7 font-bold tracking-tight">{title}</span><span className="mt-1.5 block leading-7 text-brand-navy/80">{text}</span></span></li>)}
    </ol>
  )
}
