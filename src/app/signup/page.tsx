import Link from 'next/link';
import { signup } from '@/lib/actions';
import ErrorBanner from '@/components/ErrorBanner';
import { REFERRAL_CREDITS, REFERRAL_MIN_MATCHES, SIGNUP_CREDITS } from '@/lib/config';
import { inviteOnly } from '@/lib/beta';

export default async function Signup({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const ref = typeof sp.ref === 'string' ? sp.ref : '';
  const gamertag = typeof sp.gamertag === 'string' ? sp.gamertag.slice(0, 20) : '';
  const invite = typeof sp.invite === 'string' ? sp.invite.slice(0, 16) : '';
  const needsCode = await inviteOnly();
  const next = typeof sp.next === 'string' && /^\/(c\/[0-9a-f-]{36}|crews\/[A-Z0-9]{6})$/i.test(sp.next) ? sp.next : '';
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-1 text-2xl font-black">Create your account</h1>
      <p className="mb-6 text-sm text-muted">
        You start with {SIGNUP_CREDITS.toLocaleString()} free play credits.
        {ref && <> Invited by <b className="text-white">{ref}</b>: you both get {REFERRAL_CREDITS} more after your first {REFERRAL_MIN_MATCHES} matches.</>}
      </p>
      {needsCode && <p className="mb-4 text-sm text-muted">Rematchr is in a private test. You need an invite code to join.</p>}
      <ErrorBanner error={sp.error} />
      <form action={signup} className="space-y-4">
        <input type="hidden" name="ref" value={ref} />
        {next && <input type="hidden" name="next" value={next} />}
        {needsCode || invite ? (
          <div><label className="label" htmlFor="invite">Invite code</label><input className="input uppercase" id="invite" name="invite" required={needsCode} maxLength={16} autoComplete="off" defaultValue={invite} /></div>
        ) : null}
        <div><label className="label" htmlFor="username">Gamertag</label><input className="input" id="username" name="username" required minLength={3} maxLength={20} autoComplete="username" defaultValue={gamertag} /></div>
        <div><label className="label" htmlFor="password">Password</label><input className="input" id="password" name="password" type="password" required minLength={8} autoComplete="new-password" /></div>
        <label className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" name="age" required /> I am 18 or older</label>
        <p className="text-xs text-muted">
          By signing up you agree to the <Link href="/terms" className="text-brand">Terms</Link>,{' '}
          <Link href="/fair-play" className="text-brand">Fair Play rules</Link> and{' '}
          <Link href="/privacy" className="text-brand">Privacy Policy</Link>.
        </p>
        <button className="btn-primary w-full">Sign up</button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">Have an account? <Link href="/login" className="text-brand underline underline-offset-2">Log in</Link></p>
    </div>
  );
}
