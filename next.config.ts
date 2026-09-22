import type { NextConfig } from 'next';
import { ALLOWED_REMOTE_IMAGE_HOSTS } from './src/lib/utils/images';

const nextConfig: NextConfig = {
  images: {
    // Single source of truth shared with the RemoteImage component: any host
    // that is not listed here bypasses the optimizer instead of throwing.
    remotePatterns: ALLOWED_REMOTE_IMAGE_HOSTS.map((hostname) => ({
      protocol: 'https' as const,
      hostname,
    })),
  },
};

export default nextConfig;
