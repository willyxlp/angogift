/** @type {import('next').NextConfig} */
export default {
  transpilePackages: ['@angogift/shared'],
  images: { remotePatterns: [{ protocol: 'https', hostname: '**' }] },
};
