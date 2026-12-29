import type { ReactNode } from 'react'

import { requirePermission } from '@/lib/auth/access'

export default async function Layout({ children }: { children: ReactNode }) {
  await requirePermission('inventory.manage')
  return children
}
