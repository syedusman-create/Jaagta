import { updateSession } from './lib/backend/proxy'
import type { NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  return updateSession(request)
}

export const config = {
  matcher: ['/dashboard/:path*', '/welcome'],
}
