import { PRIVATE_ROUTE_METADATA } from '@/lib/private-route-metadata.mjs';

export const metadata = PRIVATE_ROUTE_METADATA;

export default function PrivateRouteLayout({ children }) {
  return children;
}
