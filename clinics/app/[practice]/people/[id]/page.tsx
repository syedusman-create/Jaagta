import type { Metadata } from 'next'
import Link from 'next/link'

import { Credentials, Experience } from '@/components/public/person'
import { Picture } from '@/components/public/picture'
import { buttonVariants } from '@/components/ui/button'
import { pageOf } from '@/lib/links'
import { leavePractice, readPractice } from '@/lib/site'

type Props = { params: Promise<{ practice: string; id: string }> }

async function read({ params }: Props) {
  const { practice: slug, id } = await params
  const practice = await readPractice(slug)
  const person = practice?.professionals.find((one) => one.id === id)
  return practice && person ? { practice, person } : null
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await read(props)
  return found ? { title: { absolute: `${found.person.name}, ${found.practice.name}` }, description: `${found.person.title}. ${found.person.qualifications}.` } : {}
}

export default async function PersonPage(props: Props) {
  const found = await read(props)
  if (!found) {
    const { practice, id } = await props.params
    return leavePractice(practice, `/people/${id}`)
  }
  const { practice, person } = found
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-14">
      <Link href={pageOf(practice.slug, '#people')} className="text-sm font-semibold text-brand-gold-dark hover:underline">{practice.name}</Link>
      <div className={`mt-6 grid items-start gap-12 ${person.portrait ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-16' : ''}`}>
        {person.portrait ? <Picture id={person.portrait} alt={person.name} eager className="aspect-[4/5] w-full rounded-2xl object-top" /> : null}
        <div className="space-y-10">
          <div>
            <h1 className="text-4xl tracking-tight sm:text-5xl">{person.name}</h1>
            <p className="mt-2 text-lg font-semibold text-brand-gold-dark">{person.title}</p>
            {person.story ? <p className="mt-6 max-w-2xl text-lg leading-8 whitespace-pre-line text-foreground/85">{person.story}</p> : null}
            <Link href={pageOf(practice.slug, `/book?with=${person.id}`)} className={buttonVariants({ className: 'mt-7 h-12 px-6 text-base' })}>Book a visit</Link>
          </div>
          <Credentials person={person} />
          {person.treats.length ? <section><h2 className="text-2xl tracking-tight">Treats</h2><ul className="mt-4 grid gap-x-10 border-t sm:grid-cols-2">{person.treats.map((one) => { const topic = practice.topics.find((other) => other.name.toLowerCase() === one.toLowerCase()); return <li key={one} className="border-b py-3 leading-7">{topic ? <Link href={pageOf(practice.slug, `/treats/${topic.slug}`)} className="font-medium underline">{one}</Link> : one}</li> })}</ul></section> : null}
          {person.experience.length ? <section><h2 className="mb-5 text-2xl tracking-tight">Training and work</h2><Experience lines={person.experience} /></section> : null}
        </div>
      </div>
    </main>
  )
}
