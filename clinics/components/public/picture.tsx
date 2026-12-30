import { cn } from '@/lib/utils'

export function Picture({ id, alt, width, height, className, eager }: { id: string; alt: string; width?: number; height?: number; className?: string; eager?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/api/pictures/${id}`} alt={alt} width={width} height={height} loading={eager ? 'eager' : 'lazy'} decoding="async" className={cn('bg-muted object-cover', className)} />
}
