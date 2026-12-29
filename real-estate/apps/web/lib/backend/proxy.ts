import { createServerAuth, getSessionCookie } from '@aws-amplifygen3/auth-js/server'
import { NextResponse, type NextRequest } from 'next/server'

import { backendEnv } from './env'

/** Sends signed-out visitors to the login page and keeps a live session from expiring. */
export async function updateSession(request: NextRequest) {
  const { url, key } = backendEnv()
  const baseUrl = `${url}/auth`

  if (!getSessionCookie(request, { baseUrl })) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  const response = NextResponse.next()

  await createServerAuth({
    baseUrl,
    publishableKey: key,
    cookies: request.cookies,
    setCookies: (changed) => {
      for (const { name, value, options } of changed) response.cookies.set(name, value, options)
    },
  }).getSession()

  return response
}
