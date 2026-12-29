import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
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
