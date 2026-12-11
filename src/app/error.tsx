'use client';

import Link from 'next/link';
import { useEffect } from 'react';

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error('[rematchr] page error', error);
  }, [error]);
  const digest = typeof error === 'object' && error && 'digest' in error ? String((error as { digest?: string }).digest) : '';
  return (
    <div className="card mx-auto max-w-md text-center" data-testid="error-boundary">
      <p className="text-2xl font-black">Something broke on this page</p>
      <p className="mt-2 text-sm text-muted">Your credits are safe: every match is recorded before anything is shown. Try again, or head home.</p>
      {digest && <p className="mt-2 font-mono text-xs text-muted">Error code: {digest}</p>}
      <div className="mt-4 flex justify-center gap-3">
        <button onClick={() => retry()} className="btn-primary">Try again</button>
        <Link href="/" className="btn-ghost">Home</Link>
      </div>
    </div>
  );
}
