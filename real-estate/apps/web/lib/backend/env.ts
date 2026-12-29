// Set by Amplify for every deployment (see next.config.ts). Both are safe in the browser.
export function backendEnv() {
  const url = process.env.AMPLIFY_BACKEND_URL
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY

  if (!url || !key) {
    throw new Error('Missing AMPLIFY_BACKEND_URL or AMPLIFY_BACKEND_PUBLISHABLE_KEY')
  }

  return { url, key }
}
