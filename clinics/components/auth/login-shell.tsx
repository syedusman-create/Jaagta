import { JaagtaLogo } from '@/components/brand/logo'
import { JAAGTA } from '@/lib/links'
import {
  ArrowLeft,
  ClipboardList,
  CalendarDays,
  UsersRound,
} from 'lucide-react'

export function LoginShell({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <main className="min-h-screen bg-brand-cream lg:grid lg:grid-cols-[0.95fr_1.05fr]">
      <section className="relative hidden overflow-hidden bg-[linear-gradient(#0b1f33,#2c2f5c_45%,#6d4f7c_85%,#9c6076)] text-white lg:flex lg:flex-col lg:justify-between">

        <div className="relative p-10 xl:p-14">
          <a
            href={JAAGTA}
            className="inline-flex items-center gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-brand-gold"
          >
            <JaagtaLogo className="h-10 w-auto text-brand-ivory" />
            <span className="border-l border-white/25 pl-3 text-sm font-medium text-brand-ivory">
              Clinics
            </span>
          </a>
        </div>

        <div className="relative px-10 pb-14 xl:px-14">
          <h1 className="max-w-xl text-4xl font-semibold leading-tight tracking-[-0.035em] text-brand-ivory xl:text-5xl">
            Every visit of a treatment, booked in one go.
          </h1>

          <p className="mt-6 max-w-lg text-base leading-7 text-white">
            Patients book their first visit on your page. You send a plan, they accept it once, and the whole course is in your diary.
          </p>

          <div className="mt-10 grid max-w-xl gap-3 sm:grid-cols-3">
            <LoginFeature
              icon={<UsersRound className="h-4 w-4" />}
              label="Patients"
            />

            <LoginFeature
              icon={<CalendarDays className="h-4 w-4" />}
              label="Diary"
            />

            <LoginFeature
              icon={<ClipboardList className="h-4 w-4" />}
              label="Plans"
            />
          </div>
        </div>
      </section>

      <section className="flex min-h-screen flex-col">
        <div className="flex items-center justify-between px-5 py-5 sm:px-8 lg:justify-end lg:px-12">
          <a
            href={JAAGTA}
            className="inline-flex items-center gap-2 text-sm font-medium text-brand-navy/60 transition-colors hover:text-brand-navy lg:hidden"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Jaagta website
          </a>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 pb-12 pt-4 sm:px-8 lg:px-12 lg:py-16">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </section>
    </main>
  )
}

function LoginFeature({
  icon,
  label,
}: {
  icon: React.ReactNode
  label: string
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-white/30 bg-[#0b1f33]/40 backdrop-blur px-3 py-3">
      <span className="text-brand-gold-light">{icon}</span>
      <span className="text-xs font-medium text-white">{label}</span>
    </div>
  )
}