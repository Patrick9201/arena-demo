'use client';
import { useActionState, useEffect, useRef } from 'react';
import { joinWaitlist, type WaitlistFormState } from '@/lib/waitlist-actions';
import { GAMES, US_STATES } from '@/lib/config';
import { attribute } from '@/lib/attribution';

export default function WaitlistForm() {
  const [state, action, pending] = useActionState<WaitlistFormState, FormData>(joinWaitlist, {});
  const v = state.values;
  // On phones the error sits above the fold after tapping "Claim my spot". Bring it into view
  // and move focus to it so people (and screen readers) see what to fix.
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!state.error) return;
    errorRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    errorRef.current?.focus({ preventScroll: true });
  }, [state]);
  // The referral code rides in the page URL (?r=code). Reading it at submit time keeps this
  // form fully static, so it renders instantly and never gets swapped out while someone types.
  const submit = (form: FormData) => {
    const r = new URLSearchParams(window.location.search).get('r');
    if (r) form.set('ref', r);
    const { source, campaign } = attribute(window.location.search, document.referrer, window.location.hostname);
    form.set('source', source);
    if (campaign) form.set('campaign', campaign);
    return action(form);
  };
  return (
    <form action={submit} className="space-y-4" aria-label="Join the waitlist">
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      {state.error && (
        <p ref={errorRef} tabIndex={-1} role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">{state.error}</p>
      )}
      <div>
        <label htmlFor="wl-email" className="lp-label">Email</label>
        <input id="wl-email" name="email" type="email" required autoComplete="email" inputMode="email"
          defaultValue={v?.email} placeholder="you@example.com" className="lp-input" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="wl-gamertag" className="lp-label">Gamertag</label>
          <input id="wl-gamertag" name="gamertag" required minLength={3} maxLength={20} autoComplete="nickname"
            defaultValue={v?.gamertag} placeholder="Your gamertag" className="lp-input" />
        </div>
        <div>
          <label htmlFor="wl-state" className="lp-label">State</label>
          <select id="wl-state" name="state" required defaultValue={v?.state ?? ''} key={v?.state} className="lp-input">
            <option value="" disabled>Select state</option>
            {US_STATES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="wl-rival" className="lp-label">Who&apos;s your rival? <span className="normal-case tracking-normal opacity-70">(optional)</span></label>
        <input id="wl-rival" name="rival" minLength={3} maxLength={20} autoComplete="off"
          defaultValue={v?.rival} placeholder="Their gamertag" className="lp-input" />
      </div>
      <fieldset>
        <legend className="lp-label">Games you play <span className="normal-case tracking-normal opacity-70">(optional)</span></legend>
        <div className="flex flex-wrap gap-2" key={v?.games.join('|')}>
          {GAMES.map((g) => (
            <label key={g} className="lp-chip">
              <input type="checkbox" name="games" value={g} defaultChecked={v?.games.includes(g)} className="peer sr-only" />
              <span>{g}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-start gap-2 text-sm text-white/70">
        <input type="checkbox" name="age" required className="mt-1 accent-[#C6F432]" />
        <span>I&apos;m 18 or older and I&apos;d like launch updates by email. Unsubscribe anytime.</span>
      </label>
      <button disabled={pending} className="lp-btn w-full text-lg">
        {pending ? 'Saving your spot…' : 'Claim my spot'}
      </button>
    </form>
  );
}
