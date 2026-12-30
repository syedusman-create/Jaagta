import { cache } from 'react'
import { cookies } from 'next/headers'
import { createServerAuth } from '@aws-amplifygen3/auth-js/server'
import { createClient as createBackendClient } from '@aws-amplifygen3/backend-client-js'

import { backendEnv } from './env'
import { limitFetch } from './limit'

const limitedFetch = limitFetch(4)

// Once per request while a page renders, however many components ask.
const getSession = cache(async () => {
  // Read first: it tells Next.js that the page can't be built ahead of time.
  const jar = await cookies()
  const { url, key } = backendEnv()
  const { data, error } = await createServerAuth({
    baseUrl: `${url}/auth`,
    publishableKey: key,
    cookies: jar,
  }).getSession()

  // A server that can't be reached is not the same as being signed out.
  if (error && (!error.status || error.status >= 500 || error.status === 429)) {
    throw new Error('The sign-in service is not answering. Please try again.')
  }

  return data.session
})

/**
 * The server's client, acting as the signed-in person. The database decides
 * what they can see: every query carries their own token.
 */
export async function createClient() {
  const session = await getSession()
  const { url, key } = backendEnv()
  const token = session?.access_token
  const backend = createBackendClient<any>(url, key, {
    global: { fetch: limitedFetch },
    ...(token ? { webTokenProvider: () => token } : {}),
  })

  return {
    from: (table: string) => backend.from(table),
    rpc: (name: string, args?: Record<string, unknown>) => backend.rpc(name, args),
    auth: {
      async getUser() {
        return { data: { user: session?.user ?? null }, error: null }
      },
      async getClaims() {
        return { data: session?.user ? { claims: { sub: session.user.id } } : null, error: null }
      },
    },
  }
}

export type BackendClient = Awaited<ReturnType<typeof createClient>>
