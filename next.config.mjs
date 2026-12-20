const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/**'
      }
    ],
    formats: ['image/avif', 'image/webp']
  }
};

export default nextConfig;
