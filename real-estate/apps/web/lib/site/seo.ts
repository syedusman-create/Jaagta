import type { Metadata } from 'next'

import { HOMES, pageOf } from '@/lib/links'
import { photoUrl } from '@/lib/photos/url'
import { homePlace, homePrice, homeTitle, isNewProject, isRental, siteAreas, whatsappNumber, type AgencySite, type SiteArea, type SiteHome, type SiteProject } from '@/lib/site/types'

// What search engines and AI assistants read about an agency: titles, descriptions and labelled facts.
// Only facts the agency entered and visitors can see on the page.

/** Made-up agencies that show how a website looks. Search engines must not list them. */
const DEMOS = ['blockferns']
export const isDemo = (slug: string) => DEMOS.includes(slug)

export const addressOf = (slug: string, inside = '') => `${HOMES}${pageOf(slug, inside)}`
const pictureOf = (id: string) => `${HOMES}${photoUrl(id)}`

const cut = (text: string, most = 155) => {
  const line = text.replace(/\s+/g, ' ').trim()
  return line.length <= most ? line : `${line.slice(0, most - 1).replace(/\s+\S*$/, '')}…`
}
const list = (values: string[]) => (values.length > 1 ? `${values.slice(0, -1).join(', ')} and ${values.at(-1)}` : values[0] ?? '')
/** The city most homes are in */
export const cityOf = (homes: { city: string | null }[]) => {
  const times = new Map<string, number>()
  for (const { city } of homes) if (city) times.set(city, (times.get(city) ?? 0) + 1)
  return [...times].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}
const inCity = (place: string, city: string | null) => (city && !place.toLowerCase().includes(city.toLowerCase()) ? [place, city].filter(Boolean).join(', ') : place)
/** Flats for sale, Villas to rent, Homes for sale and rent */
function whatOf(homes: SiteHome[]) {
  const NAMES: Partial<Record<SiteHome['property_type'], string>> = { apartment: 'Flats', villa: 'Villas', plot: 'Plots', independent_house: 'Houses', row_house: 'Row houses', office: 'Offices', retail: 'Shops', commercial: 'Commercial spaces' }
  const kinds = new Set(homes.map((one) => one.property_type))
  const name = (kinds.size === 1 && NAMES[homes[0]!.property_type]) || 'Homes'
  const rent = homes.some(isRental)
  return `${name} ${rent && homes.some((one) => !isRental(one)) ? 'for sale and rent' : rent ? 'for rent' : 'for sale'}`
}

/** "Meera Homes, real estate agent in Whitefield and Hebbal, Bengaluru" */
export function siteTitle(site: AgencySite) {
  const areas = siteAreas(site).map((one) => one.name).filter((one) => !site.name.toLowerCase().includes(one.toLowerCase())).slice(0, 2)
  const city = cityOf([...site.homes, ...site.projects])
  // An agency whose headline names the city, and none of its areas, works in all of it
  const line = site.headline?.toLowerCase() ?? ''
  const wide = city && line.includes(city.toLowerCase()) && !areas.some((one) => line.includes(one.toLowerCase()))
  const place = wide ? city : inCity(list(areas), city)
  return `${site.name}, real estate agent${place ? ` in ${place}` : ''}`
}
export function siteDescription(site: AgencySite) {
  const areas = siteAreas(site).filter((one) => one.homes).slice(0, 3).map((one) => one.name)
  const fresh = site.projects.filter(isNewProject).slice(0, 3).map((one) => one.name)
  return [site.headline ?? '', site.homes.length ? `${whatOf(site.homes)}${areas.length ? ` in ${inCity(list(areas), cityOf(site.homes))}` : ''}, with prices and photos` : fresh.length ? `New homes at ${list(fresh)}, with sizes, guide prices and RERA numbers` : site.about ?? `Buy, sell or rent a home with ${site.name}`].map((one) => one.replace(/[.\s]+$/, '')).filter(Boolean).join('. ')
}
/** "Flats for sale in Whitefield and Hebbal, Bengaluru | Meera Homes" */
export const homesTitle = (site: AgencySite) => {
  const areas = siteAreas(site).filter((one) => one.homes).slice(0, 2).map((one) => one.name)
  return `${site.homes.length ? whatOf(site.homes) : 'Homes'}${areas.length ? ` in ${inCity(list(areas), cityOf(site.homes))}` : ''} | ${site.name}`
}
export function areaTitle(site: AgencySite, area: SiteArea, homes: SiteHome[]) {
  const place = inCity(area.name, cityOf(homes))
  return `${homes.length ? `${whatOf(homes)} in ${place}` : `${place}: what it is like to live there`} | ${site.name}`
}
/** The large line at the top of an area's page */
export const areaHeading = (area: SiteArea, homes: SiteHome[]) => (homes.length ? `${whatOf(homes)} in ${area.name}` : `What ${area.name} is like`)
export const homeHeading = (home: SiteHome) => `${homeTitle(home)} ${isRental(home) ? 'for rent' : 'for sale'} in ${[home.project, home.locality].filter(Boolean).join(', ')}${(isRental(home) ? home.rent : home.price) ? `, ${homePrice(home)}` : ''}`

/** For every page that people should find. Pages without this stay out of search engines (see app/layout.tsx). */
export function found(site: AgencySite, { inside = '', title, description, photo, index = true }: { inside?: string; title: string; description: string; photo?: string; index?: boolean }): Metadata {
  const url = addressOf(site.slug, inside)
  const image = photo ?? (site.cover_concept ? null : site.cover) ?? site.homes.find((home) => home.photos.length)?.photos[0]
  const about = cut(description)
  return {
    title: { absolute: title }, description: about, alternates: { canonical: url },
    robots: isDemo(site.slug) || !index ? { index: false, follow: !isDemo(site.slug) } : { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
    openGraph: { title, description: about, url, siteName: site.name, locale: 'en_IN', type: 'website', ...(image ? { images: [photoUrl(image, 'small')] } : {}) },
    twitter: { card: 'summary_large_image' },
  }
}

// Labelled facts (schema.org) ---------------------------------------------------

type Facts = Record<string, unknown>
type Place = { locality: string | null; city: string | null }

const idOf = (site: AgencySite) => `${addressOf(site.slug)}#agency`
const addressFacts = (place: Place): Facts => ({ '@type': 'PostalAddress', ...(place.locality ? { streetAddress: place.locality } : {}), ...(place.city ? { addressLocality: place.city } : {}), addressCountry: 'IN' })
const geoFacts = (project?: SiteProject): Facts => (project && project.latitude !== null && project.longitude !== null ? { geo: { '@type': 'GeoCoordinates', latitude: project.latitude, longitude: project.longitude } } : {})
const rera = (value: string | null): Facts => (value ? { identifier: { '@type': 'PropertyValue', name: 'RERA number', value } } : {})

export function agencyFacts(site: AgencySite): Facts {
  const phone = site.phone ?? site.whatsapp
  const city = cityOf([...site.homes, ...site.projects])
  const pin = site.office_address?.match(/\b[1-9]\d{2}\s?\d{3}\b/)?.[0].replace(/\s/, '')
  const areas = siteAreas(site).map((one) => one.name)
  return {
    '@type': 'RealEstateAgent', '@id': idOf(site), name: site.name, url: addressOf(site.slug),
    ...(site.about ?? site.headline ? { description: site.about ?? site.headline } : {}),
    ...(phone ? { telephone: `+${whatsappNumber(phone)}` } : {}),
    ...(site.email ? { email: site.email } : {}),
    address: { '@type': 'PostalAddress', ...(site.office_address ? { streetAddress: site.office_address.replace(/\s*\n\s*/g, ', ') } : {}), ...(city ? { addressLocality: city } : {}), ...(pin ? { postalCode: pin } : {}), addressCountry: 'IN' },
    ...(areas.length ? { areaServed: areas.map((name) => ({ '@type': 'Place', name: inCity(name, city) })) } : {}),
    ...(site.portrait ? { image: pictureOf(site.portrait) } : {}),
    ...(site.logo ? { logo: pictureOf(site.logo) } : {}),
    ...(site.instagram ? { sameAs: [`https://www.instagram.com/${site.instagram}/`] } : {}),
    ...(site.agent_name ? { employee: { '@type': 'Person', name: site.agent_name, jobTitle: 'Real estate agent', ...(site.languages ? { knowsLanguage: site.languages.split(/,| and /).map((one) => one.trim()).filter(Boolean) } : {}) } } : {}),
    ...rera(site.rera_number),
  }
}

const trail = (site: AgencySite, ...steps: [string, string][]): Facts => ({
  '@type': 'BreadcrumbList',
  itemListElement: [[site.name, ''] as [string, string], ...steps].map(([name, inside], index) => ({ '@type': 'ListItem', position: index + 1, name, item: addressOf(site.slug, inside) })),
})
const listFacts = (site: AgencySite, name: string, homes: SiteHome[]): Facts => ({
  '@type': 'ItemList', name, numberOfItems: homes.length,
  itemListElement: homes.slice(0, 50).map((home, index) => ({ '@type': 'ListItem', position: index + 1, name: homeHeading(home), url: addressOf(site.slug, `/homes/${home.id}`) })),
})
const KINDS: Partial<Record<SiteHome['property_type'], string>> = { apartment: 'Apartment', villa: 'House', independent_house: 'House', row_house: 'House' }

export const siteFacts = (site: AgencySite) => [agencyFacts(site)]
export const homesFacts = (site: AgencySite) => [listFacts(site, `Homes from ${site.name}`, site.homes), agencyFacts(site), trail(site, ['Homes', '/homes'])]
export const areaFacts = (site: AgencySite, area: SiteArea, homes: SiteHome[], inside: string) => [...(homes.length ? [listFacts(site, areaHeading(area, homes), homes)] : []), agencyFacts(site), trail(site, ['Homes', '/homes'], [area.name, inside])]

export const pageFacts = (site: AgencySite, name: string, inside: string) => [agencyFacts(site), trail(site, [name, inside])]

export function homeFactsFor(site: AgencySite, home: SiteHome, project?: SiteProject) {
  const inside = `/homes/${home.id}`
  const area = home.carpet_area ?? home.builtup_area ?? home.super_builtup_area
  const rent = isRental(home)
  const price = rent ? home.rent : home.price
  return [
    {
      '@type': 'RealEstateListing', '@id': addressOf(site.slug, inside), url: addressOf(site.slug, inside), name: homeHeading(home), datePosted: home.listed_at.slice(0, 10),
      ...(home.description ? { description: home.description } : {}),
      ...(home.photos.length ? { image: home.photos.slice(0, 6).map(pictureOf) } : {}),
      mainEntity: {
        '@type': KINDS[home.property_type] ?? 'Place', name: `${homeTitle(home)}, ${home.project}`, address: addressFacts(home), ...geoFacts(project),
        ...(KINDS[home.property_type] ? {
          ...(home.bedrooms ? { numberOfBedrooms: home.bedrooms } : {}),
          ...(home.bathrooms ? { numberOfBathroomsTotal: home.bathrooms } : {}),
          ...(home.floor !== null ? { floorLevel: String(home.floor) } : {}),
          ...(area ? { floorSize: { '@type': 'QuantitativeValue', value: area, unitCode: 'FTK' } } : {}),
        } : {}),
      },
      offers: {
        '@type': 'Offer', availability: 'https://schema.org/InStock', businessFunction: `http://purl.org/goodrelations/v1#${rent ? 'LeaseOut' : 'Sell'}`, offeredBy: { '@id': idOf(site) },
        ...(price ? { price, priceCurrency: 'INR', ...(rent ? { priceSpecification: { '@type': 'UnitPriceSpecification', price, priceCurrency: 'INR', unitCode: 'MON' } } : {}) } : {}),
      },
    },
    agencyFacts(site), trail(site, ['Homes', '/homes'], [`${homeTitle(home)}, ${home.project}`, inside]),
  ]
}
export function projectFacts(site: AgencySite, project: SiteProject, homes: SiteHome[]) {
  const inside = `/projects/${project.slug}`
  return [
    {
      '@type': project.property_type === 'apartment' ? 'ApartmentComplex' : 'Residence', name: project.name, url: addressOf(site.slug, inside), address: addressFacts(project), ...geoFacts(project),
      ...(project.description ? { description: project.description } : {}),
      ...(project.units && project.property_type === 'apartment' ? { numberOfAccommodationUnits: project.units } : {}),
      ...(project.amenities.length ? { amenityFeature: project.amenities.map((name) => ({ '@type': 'LocationFeatureSpecification', name, value: true })) } : {}),
      ...rera(project.rera_number),
    },
    ...(homes.length ? [listFacts(site, `Homes at ${project.name}`, homes)] : []), agencyFacts(site), trail(site, [project.name, inside]),
  ]
}
