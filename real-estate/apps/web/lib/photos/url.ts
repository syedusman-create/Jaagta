/** The address of a home's photo. The small one is for cards and lists. */
export function photoUrl(id: string, size: 'small' | 'large' = 'large') {
  return `/photos/${id}${size === 'small' ? '-small' : ''}.jpg`
}
