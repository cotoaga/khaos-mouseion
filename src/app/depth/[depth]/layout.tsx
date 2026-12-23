import type { ReactNode } from 'react';
import { TIERS } from '@/lib/tiers';

/** Internal prefix: only the middleware leads here. A direct request answers 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return TIERS.map(depth => ({ depth }));
}

export default function DepthLayout({ children }: { children: ReactNode }) {
  return children;
}
