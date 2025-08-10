/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: { appDir: true },
  eslint: { ignoreDuringBuilds: true }, // avoid ESLint build failures on Vercel
};
module.exports = nextConfig;
