import type { Metadata } from 'next'

import { CLINICS, pageOf } from '@/lib/links'
import type { PracticePage } from '@/lib/public'
import { fromMinutes } from '@/lib/time'
import { rupees } from '@/lib/types'

// What search engines and AI assistants read about a clinic: titles, descriptions and labelled facts.
// Only facts the clinic entered and visitors can see on the page. Never reviews, ratings or "best":
// medical rules forbid them, and Google ignores reviews a business shows about itself.

type Person = PracticePage['professionals'][number]

/** Made-up clinics that show how a page looks. Search engines must not list them. */
const DEMOS = ['demo-physiotherapy']
export const isDemo = (slug: string) => DEMOS.includes(slug)

export const addressOf = (slug: string, inside = '') => `${CLINICS}${pageOf(slug, inside)}`
const pictureOf = (id: string) => `${CLINICS}/api/pictures/${id}`

const unique = (values: (string | null)[]) => [...new Set(values.map((one) => one?.trim()).filter((one): one is string => Boolean(one)))]
const cut = (text: string, most = 155) => {
  const line = text.replace(/\s+/g, ' ').trim()
  return line.length <= most ? line : `${line.slice(0, most - 1).replace(/\s+\S*$/, '')}…`
}

/** Physiotherapist, or Dentist and Orthodontist. Empty when nobody gave a title, or there are too many to name. */
const professionOf = (practice: PracticePage) => { const titles = unique(practice.professionals.map((one) => one.title)); return titles.length <= 2 ? titles.join(' and ') : '' }
/** Indiranagar, Bengaluru. Someone who only visits homes is found by the first areas they visit. */
export const placeOf = (practice: PracticePage) => unique([practice.area, practice.city]).join(', ') || (practice.clinic_address ? '' : practice.home_areas.slice(0, 2).join(' and '))
/** Physiotherapist in Indiranagar, Bengaluru */
const whoWhere = (profession: string, place: string) => (profession && place ? `${profession} in ${place}` : profession || place)

export function practiceTitle(practice: PracticePage) {
  const name = practice.name.toLowerCase()
  const has = (word: string) => name.includes(word.toLowerCase())
  // "Asha Physio Clinic" already says what it is, so it needs only the place
  const profession = has(professionOf(practice).slice(0, 5)) ? '' : professionOf(practice)
  const place = placeOf(practice).split(', ').filter((one) => !has(one)).join(', ')
  return [practice.name, whoWhere(profession, place)].filter(Boolean).join(', ')
}
export const topicTitle = (practice: PracticePage, topic: string) => `${[topic, whoWhere(professionOf(practice), placeOf(practice))].filter(Boolean).join(': ')} | ${practice.name}`
export const personTitle = (practice: PracticePage, person: Person) => `${[person.name, whoWhere(person.title, placeOf(practice))].filter(Boolean).join(', ')} | ${practice.name}`

export function practiceDescription(practice: PracticePage) {
  const fees = practice.services.filter((one) => one.is_first_visit).flatMap((one) => [one.clinic_fee, one.home_fee]).filter((one) => one !== null)
  const lines = [practice.tagline ?? practice.about ?? whoWhere(professionOf(practice), placeOf(practice))]
  if (fees.length) lines.push(`First visit from ${rupees(Math.min(...fees))}`)
  lines.push('See free times and book online')
  return cut(lines.filter(Boolean).map((one) => one!.replace(/[.\s]+$/, '')).join('. '))
}

/** For every page that people should find. Pages without this stay out of search engines (see app/layout.tsx). */
export function found(practice: PracticePage, { inside = '', title, description, picture }: { inside?: string; title: string; description: string; picture?: string | null }): Metadata {
  const url = addressOf(practice.slug, inside)
  const image = picture ?? practice.professionals.find((one) => one.portrait)?.portrait ?? practice.pictures[0]?.id
  const about = cut(description)
  return {
    title: { absolute: title }, description: about, alternates: { canonical: url },
    robots: isDemo(practice.slug) ? { index: false, follow: false } : { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
    openGraph: { title, description: about, url, siteName: practice.name, locale: 'en_IN', type: 'website', ...(image ? { images: [pictureOf(image)] } : {}) },
    twitter: { card: 'summary_large_image' },
  }
}

// Labelled facts (schema.org) ---------------------------------------------------

type Facts = Record<string, unknown>
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

function kindOf(practice: PracticePage) {
  const titles = practice.professionals.map((one) => one.title)
  if (titles.length && titles.every((one) => /physio/i.test(one))) return 'Physiotherapy'
  if (titles.length && titles.every((one) => /dent|orthodon|endodon|periodon|prosthodon/i.test(one))) return 'Dentist'
  return 'MedicalClinic'
}

/** When at least one person works there. Hours that touch or overlap become one line. */
function openingHours(people: Person[], place: 'clinic' | 'home') {
  return DAYS.flatMap((dayOfWeek, index) => {
    const spans: { starts: number; ends: number }[] = []
    for (const { starts, ends } of people.flatMap((one) => one.hours).filter((one) => one.place === place && one.weekday === index + 1).toSorted((a, b) => a.starts - b.starts)) {
      const last = spans.at(-1)
      if (last && starts <= last.ends) last.ends = Math.max(last.ends, ends)
      else spans.push({ starts, ends })
    }
    return spans.map((one) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek, opens: fromMinutes(one.starts), closes: one.ends >= 1440 ? '23:59' : fromMinutes(one.ends) }))
  })
}

const personFacts = (practice: PracticePage, person: Person): Facts => ({
  '@type': 'Person', name: person.name,
  ...(practice.professionals.length > 1 ? { url: addressOf(practice.slug, `/people/${person.id}`) } : {}),
  ...(person.title ? { jobTitle: person.title } : {}),
  ...(person.qualifications ? { hasCredential: { '@type': 'EducationalOccupationalCredential', name: person.qualifications } } : {}),
  ...(person.registration ? { identifier: { '@type': 'PropertyValue', name: 'Registration number', value: person.registration } } : {}),
  ...(person.languages ? { knowsLanguage: person.languages.split(/,| and /).map((one) => one.trim()).filter(Boolean) } : {}),
  ...(person.portrait ? { image: pictureOf(person.portrait) } : {}),
})

const idOf = (practice: PracticePage) => `${addressOf(practice.slug)}#clinic`

function practiceFacts(practice: PracticePage): Facts {
  const fees = practice.services.flatMap((one) => [one.clinic_fee, one.home_fee]).filter((one) => one !== null)
  const [low, high] = [Math.min(...fees), Math.max(...fees)]
  const pictures = [...practice.pictures.map((one) => one.id), ...practice.professionals.map((one) => one.portrait)].filter((one): one is string => Boolean(one))
  const pin = practice.clinic_address?.match(/\b[1-9]\d{2}\s?\d{3}\b/)?.[0].replace(/\s/, '')
  const phone = practice.phone?.replace(/\D/g, '').replace(/^0+/, '')
  return {
    '@type': kindOf(practice), '@id': idOf(practice), name: practice.name, url: addressOf(practice.slug),
    ...(practice.about ?? practice.tagline ? { description: practice.about ?? practice.tagline } : {}),
    ...(phone ? { telephone: `+${phone.length === 10 ? `91${phone}` : phone}` } : {}),
    // Someone who only visits homes has no address to show, only the places they go to
    address: {
      '@type': 'PostalAddress', addressCountry: 'IN',
      ...(practice.clinic_address ? { streetAddress: practice.clinic_address.replace(/\s*\n\s*/g, ', ') } : {}),
      ...(practice.city ?? practice.area ? { addressLocality: practice.city ?? practice.area } : {}),
      ...(pin ? { postalCode: pin } : {}),
    },
    ...(practice.home_areas.length ? { areaServed: practice.home_areas.map((name) => ({ '@type': 'Place', name: unique([name, practice.city]).join(', ') })) } : {}),
    openingHoursSpecification: openingHours(practice.professionals, practice.clinic_address ? 'clinic' : 'home'),
    ...(fees.length ? { priceRange: low === high ? rupees(low) : `${rupees(low)} to ${rupees(high)}`, currenciesAccepted: 'INR' } : {}),
    ...(pictures.length ? { image: pictures.slice(0, 6).map(pictureOf) } : {}),
    employee: practice.professionals.map((one) => personFacts(practice, one)),
    makesOffer: practice.services.flatMap((service) => ([['At the clinic', service.clinic_fee], ['At home', service.home_fee]] as const).filter((one) => one[1] !== null).map(([where, price]) => ({
      '@type': 'Offer', price, priceCurrency: 'INR', itemOffered: { '@type': 'Service', name: `${service.name}, ${where.toLowerCase()}`, ...(service.about ? { description: service.about } : {}) },
    }))),
    potentialAction: { '@type': 'ReserveAction', name: 'Book a visit', target: addressOf(practice.slug, '/book') },
  }
}

const trail = (practice: PracticePage, name: string, inside: string): Facts => ({
  '@type': 'BreadcrumbList',
  itemListElement: [[practice.name, addressOf(practice.slug)], [name, addressOf(practice.slug, inside)]].map(([title, item], index) => ({ '@type': 'ListItem', position: index + 1, name: title, item })),
})

export const homeFacts = (practice: PracticePage) => [practiceFacts(practice)]
export const topicFacts = (practice: PracticePage, topic: PracticePage['topics'][number]) => {
  const inside = `/treats/${topic.slug}`
  return [
    { '@type': 'MedicalWebPage', '@id': addressOf(practice.slug, inside), url: addressOf(practice.slug, inside), name: topic.name, inLanguage: 'en-IN', ...(topic.summary ? { description: topic.summary } : {}), about: { '@type': 'Thing', name: topic.name }, publisher: { '@id': idOf(practice) } },
    practiceFacts(practice), trail(practice, topic.name, inside),
  ]
}
export const profileFacts = (practice: PracticePage, person: Person) => {
  const inside = `/people/${person.id}`
  return [{ '@type': 'ProfilePage', url: addressOf(practice.slug, inside), mainEntity: { ...personFacts(practice, person), worksFor: { '@id': idOf(practice) } } }, practiceFacts(practice), trail(practice, person.name, inside)]
}
