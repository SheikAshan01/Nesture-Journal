import type { Metadata } from 'next';
import { getSiteUrl } from '@/lib/seo/site-url';

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: 'Search Stories & Locations | Nesture Journal',
  description: 'Search real estate news, infrastructure reports, states, districts, and market insights on Nesture Journal.',
  alternates: { canonical: `${siteUrl}/search` },
  robots: { index: false, follow: true },
};

export default function SearchLayout({ children }: { children: React.ReactNode }) {
  return children;
}
