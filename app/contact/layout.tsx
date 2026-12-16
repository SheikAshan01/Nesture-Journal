import type { Metadata } from 'next';
import { getSiteUrl } from '@/lib/seo/site-url';

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: 'Contact Editorial Desk | Nesture Journal',
  description:
    'Contact Nesture Journal journalists, pitch real estate research briefs, report corrections, or request advertising guidelines.',
  alternates: { canonical: `${siteUrl}/contact` },
  openGraph: {
    title: 'Contact Editorial Desk | Nesture Journal',
    description: 'Reach out to Nesture Journal editorial and research teams.',
    url: `${siteUrl}/contact`,
    siteName: 'Nesture Journal',
    type: 'website',
  },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
