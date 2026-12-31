/** Labelled facts for search engines and AI assistants. Visitors don't see this. */
export function Facts({ facts }: { facts: unknown[] }) {
  // Agencies type these words, so nothing in them may close the script
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@graph': facts }).replace(/</g, '\\u003c') }} />
}
