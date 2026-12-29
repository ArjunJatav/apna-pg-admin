import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Next's own badge would cover the phone menu during development.
  devIndicators: false,
};

export default nextConfig;
