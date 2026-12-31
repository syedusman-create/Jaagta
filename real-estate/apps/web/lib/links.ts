/** The Jaagta company site. Logos, "by Jaagta" lines and this app's own front page lead there. */
export const JAAGTA = 'https://jaagta.in'
/** Where every agency's website lives online, for search engines */
export const HOMES = 'https://homes.jaagta.in'
export const JAAGTA_PRODUCT = `${JAAGTA}/real-estate`

/**
 * The address of an agency's website, or of a page inside it: pageOf(slug, '/homes').
 * Always build these links here, so they can change in one place, for example when one gets its own domain.
 */
export const pageOf = (slug: string, inside = '') => `/${slug}${inside}`
