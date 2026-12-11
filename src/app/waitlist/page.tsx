import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { sql } from '@/lib/db';
import { waitlistCount } from '@/lib/waitlist';
import { DISCORD_URL, GAMES, WAITLIST_BOOST } from '@/lib/config';
import WaitlistForm from '@/components/WaitlistForm';
import { POLICY_LINKS } from '@/components/PolicyPage';
import WaitlistView from '@/components/WaitlistView';
import { oswald, rubik } from './fonts';

export const metadata: Metadata = {
  title: 'Rematchr – fair fights, run it back',
  description: 'Run 1v1s or full team matches like 4v4 Search and Destroy, in the games you already play. Lock in, play, settle it. Join the waitlist for early access.',
  openGraph: {
    title: 'Rematchr – fair fights, run it back',
    description: 'Run 1v1s or full team matches like 4v4 Search and Destroy, in the games you already play. Join the waitlist for early access.',
    type: 'website',
  },
  twitter: { card: 'summary_large_image', site: '@PlayRematchr', title: 'Rematchr – fair fights, run it back' },
};

const STEPS = [
  ['01', 'Call your shot', 'Pick the game, the mode and the rules. Send it to a friend or post it for anyone to take.'],
  ['02', 'Lock it in', 'Both entries are held by Rematchr before kickoff. Nobody can back out after a loss.'],
  ['03', 'Run it', 'Play on your console like always. Both players report the result and drop a screenshot.'],
  ['04', 'Settle it', 'Results match, the winners collect the play credits instantly. Results clash, a real person reviews the proof.'],
] as const;

const WHY = [
  ['Fair by design', 'Screenshot proof on every match, a dispute desk staffed by people, and a public record that follows you. Cheaters run out of opponents fast.'],
  ['Settled fast', 'When both reports agree, the winners collect the play credits the moment the match settles. No chasing a friend to settle up.'],
  ['Your rules', 'Best of three? No snipers? First to ten? Write the rules into the challenge so nobody argues about them after.'],
  ['Your record', 'Every win and loss builds your profile. Show off your record, follow rivals, or keep your amounts private.'],
] as const;

const FAQ = [
  ['Is it skill or luck?', 'Skill. Rematchr is built for skill-based head-to-head matches between players. There is no house to beat and no games of chance. You win by outplaying your opponent.'],
  ['Which games and consoles?', `We are starting with console favorites like ${GAMES.slice(0, 4).join(', ')} and more. Tell us what you play when you sign up so we can prioritize.`],
  ['Where is it available?', 'We are launching in the US first, starting with states where skill-based competition is allowed. Pick your state when you join and we will tell you the moment you are in.'],
  ['How does moving up the list work?', `Every friend who joins with your link moves you up ${WAITLIST_BOOST} spots. The earlier your spot, the earlier you get in.`],
  ['Can I try it now?', 'Yes. Our free demo runs on play credits with no real money, so you can feel how challenges, results and disputes work today.'],
] as const;

async function Counter() {
  const n = await waitlistCount();
  if (n < 10) return <span>Early access is opening soon.</span>;
  return <span><b className="lime">{n.toLocaleString()}</b> players already in line.</span>;
}

async function Inviter({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { r } = await searchParams;
  const code = (Array.isArray(r) ? r[0] : r)?.toLowerCase().trim() || '';
  let inviter: string | undefined;
  if (/^[a-z0-9]{4,16}$/.test(code)) {
    const [row] = await sql<{ gamertag: string }[]>`select gamertag from waitlist where code = ${code}`;
    inviter = row?.gamertag;
  }
  if (!inviter) return null;
  return (
    <p className="mb-4 rounded-lg border border-[#C6F432]/40 bg-[#C6F432]/10 px-3 py-2 text-sm">
      <b className="lime">{inviter}</b> called you out. Join and they move up the list.
    </p>
  );
}

export default function Landing({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <div className={`landing ${oswald.variable} ${rubik.variable} min-h-screen overflow-x-hidden`}>
      <WaitlistView />
      {/* Header */}
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Link href="/waitlist" className="display text-2xl font-bold tracking-tight" aria-label="Rematchr home">
          REMATCH<span className="lime">R</span>
        </Link>
        <nav className="flex items-center gap-2 text-sm sm:gap-3">
          <Link href="/demo" className="hidden text-white/70 hover:text-white sm:inline">Try the free demo</Link>
          <a href="#join" className="lp-btn !px-4 !py-2 text-sm">Join waitlist</a>
        </nav>
      </header>

      {/* Hero */}
      <section className="relative">
        <div className="grid-bg pointer-events-none absolute inset-0 -top-24" aria-hidden="true" />
        <div aria-hidden="true" className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-[#C6F432]/10 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-8 lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:pb-24 lg:pt-14">
          <div>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium uppercase tracking-widest text-white/70">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#C6F432]" /> Early access waitlist
            </p>
            <h1 className="display text-6xl font-bold sm:text-7xl lg:text-8xl">
              Fair fights.<br /><span className="lime">Run it back.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-white/75 sm:text-xl">
              Run 1v1s or full team matches like 4v4 Search and Destroy, in the games you already play. Lock it in, run it, and the winners collect the play credits the moment the match settles.
              No more &ldquo;I&apos;ll send it later.&rdquo;
            </p>
            <p className="mt-6 text-sm text-white/60"><Suspense fallback={<span>Early access is opening soon.</span>}><Counter /></Suspense></p>
          </div>
          <div id="join" className="scroll-mt-6 rounded-2xl border border-white/10 bg-[var(--char-2)]/90 p-5 shadow-2xl shadow-black/50 backdrop-blur sm:p-7">
            <h2 className="display text-3xl font-semibold">Claim your spot</h2>
            <p className="mb-5 mt-1 text-sm text-white/60">First in line, first to play. Invite friends to move up.</p>
            <Suspense fallback={null}><Inviter searchParams={searchParams} /></Suspense>
            <WaitlistForm />
          </div>
        </div>
      </section>

      {/* Games strip */}
      <section aria-label="Games" className="border-y border-white/10 bg-black/30">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-2 px-5 py-5 text-sm font-medium uppercase tracking-widest text-white/50">
          {GAMES.map((g) => <span key={g}>{g}</span>)}
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="display text-4xl font-bold sm:text-5xl">How it <span className="lime">works</span></h2>
        <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([n, t, d]) => (
            <li key={n} className="group rounded-xl border border-white/10 bg-[var(--char-2)] p-6 transition hover:border-[#C6F432]/60">
              <span aria-hidden="true" className="display text-4xl font-bold text-white/45 transition group-hover:text-[#C6F432]">{n}</span>
              <h3 className="display mt-3 text-2xl font-semibold">{t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/65">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Why */}
      <section className="border-t border-white/10 bg-[var(--char-2)]">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <h2 className="display text-4xl font-bold sm:text-5xl">Built for the <span className="lime">rematch</span></h2>
            <p className="mt-4 text-white/65">You already play your friends for bragging rights. Rematchr makes it official, and makes sure the winner actually collects.</p>
          </div>
          <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2">
            {WHY.map(([t, d]) => (
              <div key={t} className="border-l-2 border-[#C6F432] pl-5">
                <h3 className="display text-2xl font-semibold">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/65">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Referral */}
      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="relative overflow-hidden rounded-2xl bg-[#C6F432] p-8 text-[#121314] sm:p-12">
          {/* Decorative "+5": drawn with CSS content so it isn't page text (screen readers and contrast checks skip it, #16). */}
          <div aria-hidden="true" data-boost={`+${WAITLIST_BOOST}`} className="display pointer-events-none absolute -bottom-6 -right-2 select-none text-[9rem] font-bold leading-none opacity-10 before:content-[attr(data-boost)] sm:text-[12rem]" />
          <h2 className="display max-w-2xl text-4xl font-bold sm:text-5xl">Bring your squad. Skip the line.</h2>
          <p className="mt-4 max-w-xl text-lg">Every friend who joins with your link moves you up {WAITLIST_BOOST} spots. The best callouts get in first.</p>
          <a href="#join" className="mt-8 inline-flex items-center justify-center rounded-lg bg-[#121314] px-6 py-3.5 font-semibold uppercase tracking-wider text-[#C6F432] transition hover:bg-black">Get my link</a>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-5 pb-20">
        <h2 className="display text-center text-4xl font-bold sm:text-5xl">Questions</h2>
        <div className="mt-8 divide-y divide-white/10 border-y border-white/10">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-medium">
                {q}
                <span aria-hidden="true" className="lime text-2xl transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-white/65">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t border-white/10">
        <div className="mx-auto max-w-6xl px-5 py-20 text-center">
          <h2 className="display text-5xl font-bold sm:text-6xl">Think you&apos;re better? <span className="lime">Prove it.</span></h2>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href="#join" className="lp-btn">Join the waitlist</a>
            <Link href="/demo" className="lp-ghost">Try the free demo</Link>
          </div>
        </div>
      </section>

      <footer role="contentinfo" className="border-t border-white/10">
        <nav aria-label="Policies" className="mx-auto flex max-w-6xl flex-wrap gap-x-5 gap-y-1 px-5 pt-8 text-sm text-white/60">
          {POLICY_LINKS.map((l) => <Link key={l.href} href={l.href} className="hover:text-white">{l.label}</Link>)}
        </nav>
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 pb-8 pt-4 text-xs text-white/45 sm:flex-row sm:justify-between">
          <p>© Rematchr. 18+. Skill-based competition only. Availability varies by state.</p>
          <p>
            <a href={DISCORD_URL} target="_blank" rel="noopener noreferrer" className="lime hover:underline">Discord</a>
            {' · '}Not affiliated with any game publisher or console maker.
          </p>
        </div>
      </footer>
    </div>
  );
}
