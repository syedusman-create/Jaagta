import { createClient as createBackendClient } from '@aws-amplifygen3/backend-client-js'
import type { Database } from '@realestate-crm/database'

import { backendEnv } from './env'

function create() {
  const { url, key } = backendEnv()

  // 'cookie' keeps the session where the server can read it too.
  return createBackendClient<Database>(url, key, { auth: { sessionStore: 'cookie' } })
}

let client: ReturnType<typeof create> | undefined

/** The browser's client: one for the page. */
export function createClient() {
  return (client ??= create())
}

/** What to show when signing in or up fails. */
export function authErrorMessage(error: { code?: string; status?: number; message?: string }) {
  switch (error.code) {
    case 'INVALID_EMAIL_OR_PASSWORD':
      return 'The email or password is not right.'
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
      return 'This email already has an account. Sign in instead.'
    case 'PASSWORD_TOO_SHORT':
      return 'Use a longer password, at least 8 characters.'
  }

  if (error.status === 429) return 'Too many tries. Wait a minute, then try again.'
  if (error.status === 0) return 'We could not reach the server. Check your internet and try again.'

  return error.message || 'Something went wrong. Please try again.'
}
