import { ArrowRight } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { Facts } from '@/components/public/facts'
import { buttonVariants } from '@/components/ui/button'
import { pageOf } from '@/lib/links'
import { found, topicFacts, topicTitle } from '@/lib/seo'
import { leavePractice, readPractice } from '@/lib/site'
import { rupees } from '@/lib/types'

type Props = { params: Promise<{ practice: string; topic: string }> }

async function read({ params }: Props) {
  const { practice: slug, topic } = await params
  const practice = await readPractice(slug)
  const found = practice?.topics.find((one) => one.slug === topic)
  return practice && found ? { practice, topic: found } : null
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const page = await read(props)
  if (!page) return {}
  const { practice, topic } = page
  return found(practice, { inside: `/treats/${topic.slug}`, title: topicTitle(practice, topic.name), description: [topic.summary, topic.about].filter(Boolean).join(' ') || `${topic.name} at ${practice.name}` })
}

export default async function TopicPage(props: Props) {
  const page = await read(props)
  if (!page) {
    const { practice, topic } = await props.params
    return leavePractice(practice, `/treats/${topic}`)
  }
  const { practice, topic } = page
  const first = practice.services.filter((one) => one.is_first_visit)
  const fees = first.flatMap((one) => [one.clinic_fee, one.home_fee]).filter((one) => one !== null)
  const others = practice.topics.filter((one) => one.slug !== topic.slug)

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-14">
      <Facts facts={topicFacts(practice, topic)} />
      <Link href={pageOf(practice.slug, '#treats')} className="text-sm font-semibold text-brand-gold-dark hover:underline">What we treat</Link>
      <div className="mt-4 grid items-start gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <article>
          <h1 className="text-4xl leading-[1.08] tracking-tight text-balance sm:text-5xl">{topic.name}</h1>
          {topic.summary ? <p className="mt-5 max-w-2xl text-xl leading-8 text-pretty text-foreground/80">{topic.summary}</p> : null}
          {topic.about ? <div className="mt-8 max-w-2xl space-y-5 text-lg leading-8">{topic.about.split(/\n{2,}/).map((part) => <p key={part} className="whitespace-pre-line">{part}</p>)}</div> : null}
          {topic.steps.length ? (
            <section className="mt-12">
              <h2 className="text-2xl tracking-tight">What happens at the visits</h2>
              <ol className="mt-5 max-w-2xl divide-y border-y">{topic.steps.map((step, index) => <li key={step} className="grid grid-cols-[2rem_1fr] gap-3 py-4 leading-7"><span className="font-bold text-brand-gold-dark tabular-nums">{index + 1}</span>{step}</li>)}</ol>
            </section>
          ) : null}
          {topic.urgent ? <section className="mt-12 max-w-2xl rounded-2xl border border-destructive/40 bg-card p-5 sm:p-6"><h2 className="text-xl">Don’t wait for a visit if</h2><p className="mt-2 leading-7 whitespace-pre-line">{topic.urgent}</p><p className="mt-3 leading-7">Go to a hospital, or call <a href="tel:112" className="font-semibold underline">112</a>.</p></section> : null}
          <p className="mt-10 max-w-2xl text-sm leading-6 text-muted-foreground">This is general information. It can’t tell you what you have. Every person is examined first, and results differ.</p>
        </article>
        <aside className="space-y-10 lg:sticky lg:top-24">
          <div className="rounded-2xl bg-brand-navy p-6 text-white">
            <h2 className="text-xl">Start with a first visit</h2>
            <p className="mt-2 leading-7 text-white/80">{first[0] ? `${first[0].minutes} minutes` : 'A first visit'}{fees.length ? `, from ${rupees(Math.min(...fees))}` : ''}. You are examined, and told what was found and what it would take.</p>
            <Link href={pageOf(practice.slug, '/book')} className={buttonVariants({ className: 'mt-5 h-12 w-full text-base' })}>See free times</Link>
          </div>
          {others.length ? <nav aria-label="Also treated"><h2 className="text-lg">Also treated here</h2><ul className="mt-3 divide-y border-y">{others.map((one) => <li key={one.slug}><Link href={pageOf(practice.slug, `/treats/${one.slug}`)} className="flex items-center justify-between py-3 font-medium hover:underline">{one.name}<ArrowRight className="size-4 text-brand-gold-dark" aria-hidden="true" /></Link></li>)}</ul></nav> : null}
        </aside>
      </div>
    </main>
  )
}
