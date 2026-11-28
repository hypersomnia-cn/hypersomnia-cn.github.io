import type { NextConfig } from 'next';
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
if (basePath && (!basePath.startsWith('/') || basePath.endsWith('/'))) {
  throw new Error('NEXT_PUBLIC_BASE_PATH must begin with / and have no trailing slash');
}
const config: NextConfig = {
  output: 'export',
  distDir: process.env.IH_E2E_FIXTURE === '1' ? '.local/e2e-out' : '.next',
  trailingSlash: true,
  basePath,
  images: { unoptimized: true },
  reactStrictMode: true,
  agentRules: false,
  experimental: { globalNotFound: true },
};
export default config;
