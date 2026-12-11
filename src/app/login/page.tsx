import Link from 'next/link';
import { login } from '@/lib/actions';
import ErrorBanner from '@/components/ErrorBanner';
import { XBOX_ENABLED } from '@/lib/config';

export default async function Login({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { error } = await searchParams;
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-6 text-2xl font-black">Log in</h1>
      <ErrorBanner error={error} />
      <form action={login} className="space-y-4">
        <div><label className="label" htmlFor="username">Gamertag</label><input className="input" id="username" name="username" required autoComplete="username" /></div>
        <div><label className="label" htmlFor="password">Password</label><input className="input" id="password" name="password" type="password" required autoComplete="current-password" /></div>
        <button className="btn-primary w-full">Log in</button>
      </form>
      {XBOX_ENABLED && (
        <>
          <p className="my-4 text-center text-xs uppercase tracking-wide text-muted">or</p>
          <a href="/xbox/start?mode=login" className="btn-ghost w-full">Sign in with Xbox</a>
        </>
      )}
      <p className="mt-4 text-center text-sm text-muted">New here? <Link href="/signup" className="text-brand underline underline-offset-2">Create an account</Link></p>
    </div>
  );
}
