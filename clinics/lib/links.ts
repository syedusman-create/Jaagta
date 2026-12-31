/** The Jaagta company site. Logos, "by Jaagta" lines and this app's own front page lead there. */
export const JAAGTA = 'https://jaagta.in'
/** Where every clinic's page lives online, for search engines and shared links */
export const CLINICS = 'https://clinics.jaagta.in'
export const JAAGTA_PRODUCT = `${JAAGTA}/clinics`

/**
 * The address of a clinic's page, or of a page inside it: pageOf(slug, '/book').
 * Always build these links here, so they can change in one place, for example when one gets its own domain.
 */
export const pageOf = (slug: string, inside = '') => `/${slug}${inside}`
