import Link from 'next/link';
import { REFERRAL_CREDITS, REFERRAL_MIN_MATCHES } from '@/lib/config';

/** Shown on home to players who have never played, so the first visit has a clear path. */
export default function GetStarted({ hasOpen }: { hasOpen: boolean }) {
  const steps: [string, string, string][] = [
    ['Call someone out', 'Pick a game and an entry. Send it to a friend or post it open.', '/challenges/new'],
    ...(hasOpen ? [['Or take an open challenge', 'Someone is already waiting for an opponent below.', '/challenges'] as [string, string, string]] : []),
    ['Bring your squad', `Your friend signs up with your link and plays ${REFERRAL_MIN_MATCHES} matches: you both get ${REFERRAL_CREDITS} credits.`, '/invite'],
    ['Find rivals', 'Follow players to see their results in your feed.', '/players'],
  ];
  return (
    <section className="card border-brand/40" data-testid="get-started">
      <p className="font-bold">Start here</p>
      <p className="text-sm text-muted">Three ways to get your first match going.</p>
      <ol className="mt-3 space-y-2">
        {steps.map(([t, d, href], i) => (
          <li key={t}>
            <Link href={href} className="flex items-start gap-3 rounded-lg bg-bg p-3 hover:ring-1 hover:ring-brand/60">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-black text-black">{i + 1}</span>
              <span><span className="block font-semibold">{t}</span><span className="block text-sm text-muted">{d}</span></span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
