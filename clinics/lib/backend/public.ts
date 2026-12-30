import { createClient } from '@aws-amplifygen3/backend-client-js'

import { backendEnv } from './env'

/** For visitors who never sign in. The database gives them only the public functions. */
export function createPublicClient() {
  const { url, key } = backendEnv()
  return createClient<any>(url, key)
}
