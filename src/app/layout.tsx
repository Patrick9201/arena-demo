import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import { Geist } from 'next/font/google';
import './globals.css';
import Nav from '@/components/Nav';
import { APP_NAME, DISCORD_URL } from '@/lib/config';
import { POLICY_LINKS } from '@/components/PolicyPage';
import Link from 'next/link';

const geist = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });

export const metadata: Metadata = {
  title: `${APP_NAME} – challenge your friends`,
  description: 'Challenge friends to console matches for play credits. Demo, no real money.',
  twitter: { card: 'summary_large_image', site: '@PlayRematchr' },
};

export const viewport: Viewport = { themeColor: '#0b0d12', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${geist.variable} antialiased`}>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-3 focus:py-2 focus:font-semibold focus:text-black">Skip to content</a>
        <Suspense fallback={<div className="h-14 border-b border-line" />}><Nav /></Suspense>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl px-4 pb-24 pt-6"><Suspense fallback={<p className="text-muted">Loading…</p>}>{children}</Suspense></main>
        <footer className="mx-auto max-w-3xl px-4 pb-8 text-center text-xs text-muted">
          <nav aria-label="Policies" className="mb-2 flex flex-wrap justify-center gap-x-4 gap-y-1">
            {POLICY_LINKS.map((l) => <Link key={l.href} href={l.href} className="hover:text-white">{l.label}</Link>)}
            <a href={DISCORD_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white">Discord</a>
          </nav>
          Demo build. Play credits only, no real money, no cash value. 18+.
        </footer>
      </body>
    </html>
  );
}
