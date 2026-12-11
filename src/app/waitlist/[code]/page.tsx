import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import CopyLink from '@/components/CopyLink';
import { waitlistStatus } from '@/lib/waitlist';
import { DISCORD_URL, WAITLIST_BOOST } from '@/lib/config';
import { oswald, rubik } from '../fonts';

export const metadata: Metadata = { title: 'Your spot – Rematchr', robots: { index: false } };

type Props = {
  params: Promise<{ code: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function Status({ params, searchParams }: Props) {
  const { code } = await params;
  const sp = await searchParams;
  const s = await waitlistStatus(code.toLowerCase());
  if (!s) notFound();
  const share = `/waitlist?r=${s.code}`;
  // Always show the production address (see next.config.ts), so a link copied on a preview
  // deployment still brings friends to the real site.
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  const h = site ? null : await headers();
  const host = h ? h.get('x-forwarded-host') ?? h.get('host') ?? '' : '';
  const full = site ? `${site}${share}` : host ? `${h!.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')}://${host}${share}` : share;
  // One-tap shares. The ?r= code still gives the referral boost; utm tags show which channel worked.
  const tagged = (source: string) => `${full}&utm_source=${source}&utm_campaign=share`;
  // Copy from Marketing. Only the inviter moves up, so it never promises the friend a boost.
  const xText = 'I just got my Founder spot on Rematchr. 1v1s and squad matches on the games we already play, settled with proof. Think you can take me? Join and run it back:';
  const smsText = 'Got on the Rematchr founding list. 1v1s and squad matches, settled with proof. Join with my link so I move up the line:';
  const xHref = `https://x.com/intent/post?text=${encodeURIComponent(xText)}&url=${encodeURIComponent(tagged('x'))}`;
  const smsHref = `sms:?&body=${encodeURIComponent(`${smsText} ${tagged('sms')}`)}`;
  return (
    <>
      <p className="text-sm font-medium uppercase tracking-widest text-white/60">
        {sp.already ? 'You were already on the list' : sp.new ? "You're in" : 'Your spot'}, {s.gamertag}
      </p>
      <p className="display mt-4 text-8xl font-bold sm:text-9xl" data-testid="position">
        <span className="lime">#</span>{s.position.toLocaleString()}
      </p>
      <p className="mt-2 text-white/65">of {s.total.toLocaleString()} in line</p>

      <div className="mt-10 rounded-2xl border border-white/10 bg-[var(--char-2)] p-6 text-left sm:p-8">
        <h2 className="display text-3xl font-semibold">Move up {WAITLIST_BOOST} spots per friend</h2>
        <p className="mt-2 text-sm text-white/65">
          Share your link. Every player who joins with it bumps you up the list.
          {' '}<b className="text-white" data-testid="referrals">{s.referrals}</b> {s.referrals === 1 ? 'friend has' : 'friends have'} joined so far.
        </p>
        <p className="mt-5 break-all rounded-lg border border-white/10 bg-black/40 p-3 font-mono text-sm" data-testid="share-link">{full}</p>
        <div className="mt-4 flex flex-wrap gap-3 [&_button]:!border-[#C6F432] [&_button]:!text-[#C6F432]">
          <a href={xHref} target="_blank" rel="noopener noreferrer" className="lp-btn">Share on X</a>
          <a href={smsHref} className="lp-ghost">Text a friend</a>
          <CopyLink path={share} label="Copy my link" text="Got on the Rematchr founding list. Join with my link so I move up the line:" />
        </div>
      </div>
      <a href={DISCORD_URL} target="_blank" rel="noopener noreferrer" data-testid="discord"
        className="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-[#5865F2]/50 bg-[#5865F2]/10 p-5 text-left transition hover:border-[#5865F2]">
        <span>
          <span className="display block text-2xl font-semibold">Join the Discord</span>
          <span className="text-sm text-white/65">Find rivals, call people out and get launch news first while you wait.</span>
        </span>
        <span aria-hidden="true" className="text-2xl">→</span>
      </a>
      <p className="mt-8 text-sm text-white/55">
        Can&apos;t wait? <Link href="/demo" className="lime underline-offset-4 hover:underline">Try the free play-credit demo</Link> with your friends now.
      </p>
    </>
  );
}

export default function WaitlistStatusPage(props: Props) {
  return (
    <div className={`landing ${oswald.variable} ${rubik.variable} min-h-screen`}>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Link href="/waitlist" className="display text-2xl font-bold tracking-tight">REMATCH<span className="lime">R</span></Link>
      </header>
      <section className="mx-auto max-w-xl px-5 pb-20 pt-10 text-center">
        <Suspense fallback={<p className="text-white/60">Finding your spot…</p>}><Status {...props} /></Suspense>
      </section>
    </div>
  );
}
