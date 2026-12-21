'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useTheme } from '@/components/common/ThemeProvider';
import {
  ArrowRight,
  Check,
  Youtube,
  Instagram,
  Linkedin,
  Twitter,
  Facebook,
  Globe,
  ShieldCheck,
} from 'lucide-react';

const SECTOR_LINKS = [
  { name: 'Residential', slug: 'residential' },
  { name: 'Commercial', slug: 'commercial' },
  { name: 'International', slug: 'international' },
  { name: 'Finance & REITs', slug: 'finance' },
  { name: 'Legal & RERA', slug: 'legal' },
  { name: 'Realty Tech', slug: 'realty-tech' },
  { name: 'Development', slug: 'development' },
  { name: 'General', slug: 'general' },
];

export default function Footer() {
  const { theme } = useTheme();
  const hiddenPages = theme.hiddenPages || [];
  const isPageVisible = (p: string) => !hiddenPages.includes(p);
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (res.ok) {
        setSubscribed(true);
        setEmail('');
      } else {
        const data = await res.json().catch(() => ({}));
        setErrorMsg(data?.error || 'Could not subscribe. Please check your email.');
      }
    } catch {
      setErrorMsg('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <footer
      data-nj-section="site-footer"
      data-nj-section-label="Site Footer"
      style={{
        backgroundColor: 'var(--primary-navy, #071B2B)',
        borderColor: 'var(--navy-border, #183B54)',
      }}
      className="site-footer w-full bg-navy-900 text-white border-t pt-8 sm:pt-10 pb-6 transition-colors duration-200"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        <div
          style={{ borderColor: 'var(--navy-border, #183B54)' }}
          className="footer-links grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-7 lg:gap-8 pb-7 sm:pb-8 border-b"
        >
          {/* Col 1: Brand Info (4 Cols) */}
          <div className="sm:col-span-2 lg:col-span-4 space-y-3.5">
            <Link href="/" className="flex items-center space-x-2.5 sm:space-x-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 flex-shrink-0 flex items-center justify-center bg-white/95 rounded-xl p-1 shadow-xs">
                <img
                  src="/images/nesture-official-logo.png"
                  alt="Nesture Journal"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <div className="flex items-baseline space-x-1.5">
                  <span className="font-serif font-extrabold text-lg sm:text-xl tracking-tight text-white">
                    NESTURE
                  </span>
                  <span className="font-serif font-extrabold text-lg sm:text-xl tracking-tight text-emerald-brand">
                    JOURNAL
                  </span>
                </div>
                <div className="text-[7px] sm:text-[8px] font-sans tracking-[0.16em] sm:tracking-[0.22em] text-gray-300 uppercase font-medium">
                  REAL ESTATE &nbsp;|&nbsp; NEWS &nbsp;|&nbsp; INSIGHTS
                </div>
              </div>
            </Link>

            <p className="text-xs text-gray-200/90 leading-relaxed max-w-md pt-1">
              Nesture Journal is a dedicated real estate news and insights platform, covering residential, commercial, investment, policy, technology and global market trends, with a focus on clear, credible and timely information.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {isPageVisible('/articles') && (
                <Link
                  href="/articles"
                  style={{
                    backgroundColor: 'var(--navy-deep, #040e17)',
                    borderColor: 'var(--navy-border, #183B54)',
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[10px] font-mono text-gray-100 hover:text-white hover:border-emerald-brand transition"
                >
                  <Globe size={11} style={{ color: 'var(--emerald-brand, #008F5A)' }} />
                  <span>India • States &amp; UTs • Global</span>
                </Link>
              )}
              <span
                style={{
                  backgroundColor: 'var(--navy-deep, #040e17)',
                  borderColor: 'var(--navy-border, #183B54)',
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[10px] font-mono text-gray-100"
              >
                <ShieldCheck size={11} style={{ color: 'var(--emerald-brand, #008F5A)' }} />
                <span>Verified Intelligence</span>
              </span>
            </div>
          </div>

          {/* Col 2: Sectors & Markets (2 Cols) */}
          <div className="lg:col-span-2 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white">
              Sectors
            </h4>
            <ul className="grid grid-cols-2 sm:grid-cols-1 gap-x-4 gap-y-2 text-xs text-gray-200">
              {SECTOR_LINKS.slice(0, 6)
                .filter((sec) => isPageVisible(`/category/${sec.slug}`))
                .map((sec) => (
                <li key={sec.slug}>
                  <Link
                    href={`/category/${sec.slug}`}
                    className="hover:text-white hover:underline decoration-emerald-brand underline-offset-4 transition"
                  >
                    {sec.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 3 & 4: About Journal & Support (3 Cols with 2 sub-columns) */}
          <div className="sm:col-span-1 lg:col-span-3 grid grid-cols-2 gap-6">
            <div className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-white">
                About Journal
              </h4>
              <ul className="space-y-2 text-xs text-gray-200">
                {isPageVisible('/about') && (
                  <li>
                    <Link href="/about" className="hover:text-white hover:underline decoration-emerald-brand underline-offset-4 transition">
                      About Us
                    </Link>
                  </li>
                )}
                {isPageVisible('/editorial-policy') && (
                  <li>
                    <Link href="/editorial-policy" className="hover:text-white hover:underline decoration-emerald-brand underline-offset-4 transition">
                      Editorial Policy
                    </Link>
                  </li>
                )}
                {isPageVisible('/market-intelligence') && (
                  <li>
                    <Link href="/market-intelligence" className="hover:text-white hover:underline decoration-emerald-brand underline-offset-4 transition">
                      Market Intel
                    </Link>
                  </li>
                )}
                {isPageVisible('/realty-stocks') && (
                  <li>
                    <Link href="/realty-stocks" className="hover:text-white hover:underline decoration-emerald-brand underline-offset-4 transition">
                      Realty Stocks
                    </Link>
                  </li>
                )}
              </ul>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-white">
                Support
              </h4>
              <ul className="space-y-2 text-xs text-gray-200">
                {isPageVisible('/contact') && (
                  <li>
                    <Link href="/contact" className="hover:text-white hover:underline decoration-emerald-brand underline-offset-4 transition">
                      Contact Us
                    </Link>
                  </li>
                )}
                {isPageVisible('/privacy-policy') && (
                  <li>
                    <Link href="/privacy-policy" className="hover:text-white hover:underline decoration-emerald-brand underline-offset-4 transition">
                      Privacy Policy
                    </Link>
                  </li>
                )}
                {isPageVisible('/terms') && (
                  <li>
                    <Link href="/terms" className="hover:text-white hover:underline decoration-emerald-brand underline-offset-4 transition">
                      Terms of Use
                    </Link>
                  </li>
                )}
              </ul>
            </div>
          </div>

          {/* Col 5: Get Updates Newsletter (3 Cols) */}
          <div className="sm:col-span-2 lg:col-span-3 space-y-3">
            <div className="flex items-center space-x-2 text-white">
              <span className="font-serif font-bold text-sm">Get Daily Realty Briefings</span>
            </div>
            <p className="text-xs text-gray-200/90 leading-normal">
              Subscribe to receive real estate news, RERA rulings, NSE realty benchmarks and exclusive market analysis.
            </p>

            <form onSubmit={handleSubscribe} className="pt-1">
              <div
                style={{
                  backgroundColor: 'var(--navy-deep, #040e17)',
                  borderColor: 'var(--navy-border, #183B54)',
                }}
                className="flex items-center rounded-lg border overflow-hidden focus-within:border-emerald-brand transition max-w-full"
              >
                <input
                  type="email"
                  required
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (subscribed) setSubscribed(false);
                    if (errorMsg) setErrorMsg('');
                  }}
                  className="w-full min-w-0 px-3 py-2 bg-transparent text-xs text-white placeholder-gray-300 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  aria-label="Subscribe"
                  className="bg-emerald-brand hover:bg-emerald-hover disabled:opacity-60 text-white px-3 py-2.5 transition flex items-center justify-center flex-shrink-0"
                >
                  {subscribed ? <Check size={16} /> : <ArrowRight size={16} />}
                </button>
              </div>
              {subscribed && (
                <div className="text-[11px] text-emerald-300 font-medium mt-1.5">
                  Check your email for a confirmation link.
                </div>
              )}
              {errorMsg && (
                <div className="text-[11px] text-rose-300 font-medium mt-1.5">
                  {errorMsg}
                </div>
              )}
            </form>
          </div>
        </div>

        {/* Bottom Bar: Copyright & Socials */}
        <div className="footer-credits pt-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-300 text-center sm:text-left">
          <div>
            &copy; 2026 Nesture Journal. All Rights Reserved.
          </div>

          <div className="flex items-center space-x-4">
            <a
              href="https://youtube.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-300 hover:text-white transition"
              aria-label="YouTube"
            >
              <Youtube size={17} />
            </a>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-300 hover:text-white transition"
              aria-label="Instagram"
            >
              <Instagram size={17} />
            </a>
            <a
              href="https://linkedin.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-300 hover:text-white transition"
              aria-label="LinkedIn"
            >
              <Linkedin size={17} />
            </a>
            <a
              href="https://x.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-300 hover:text-white transition"
              aria-label="X / Twitter"
            >
              <Twitter size={17} />
            </a>
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-300 hover:text-white transition"
              aria-label="Facebook"
            >
              <Facebook size={17} />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
