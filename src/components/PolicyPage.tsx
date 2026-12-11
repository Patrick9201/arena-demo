import Link from 'next/link';
import { POLICIES_UPDATED, SUPPORT_EMAIL } from '@/lib/config';

export const POLICY_LINKS = [
  { href: '/terms', label: 'Terms' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/fair-play', label: 'Fair Play' },
  { href: '/dispute-rules', label: 'Dispute rules' },
  { href: '/help', label: 'Help' },
];

/** Shared shell for the policy pages. Every page carries the draft notice until a lawyer has reviewed it. */
export default function PolicyPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <article className="policy mx-auto max-w-2xl">
      <h1 className="text-2xl font-black">{title}</h1>
      <p className="mt-1 text-xs text-muted">Last updated {POLICIES_UPDATED}</p>
      <p role="note" className="mt-4 rounded-lg border border-line bg-panel p-3 text-sm text-muted">
        <b className="text-white">Draft.</b> This page covers the free play-credit demo only. It has not been reviewed by a
        lawyer yet, and it will be replaced by lawyer-reviewed terms before any real-money feature launches.
      </p>
      <div className="mt-6 space-y-4 text-sm leading-relaxed [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-white [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">
        {children}
      </div>
      <p className="mt-10 text-sm text-muted">
        Questions? Email <a className="text-brand" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> or see{' '}
        <Link href="/help" className="text-brand">Help</Link>.
      </p>
    </article>
  );
}
