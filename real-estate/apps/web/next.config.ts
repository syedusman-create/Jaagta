import type { NextConfig } from 'next'

import { JAAGTA_PRODUCT } from './lib/links'

const nextConfig: NextConfig = {
  // Titles and descriptions come in the first part of every page, because AI crawlers don't wait for the rest
  htmlLimitedBots: /.*/,
  // The company site describes this product, so there is no second front page here
  redirects: async () => [
    { source: '/', destination: JAAGTA_PRODUCT, permanent: true },
    { source: '/:name(sign-in|signin)', destination: '/login', permanent: true },
  ],
  transpilePackages: ['@realestate-crm/database', '@realestate-crm/domain'],
  // Photos arrive one at a time, already made smaller in the browser
  experimental: { serverActions: { bodySizeLimit: '4mb' } },
  // Amplify sets these for each deployment; this passes them on to the browser code.
  env: {
    AMPLIFY_BACKEND_URL: process.env.AMPLIFY_BACKEND_URL ?? '',
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? '',
  },
}

export default nextConfig
