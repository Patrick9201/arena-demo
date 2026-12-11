'use client';

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ background: '#0b0d12', color: '#e6e9ef', fontFamily: 'system-ui, sans-serif', textAlign: 'center', padding: '4rem 1rem' }}>
        <h1 data-testid="error-boundary">Something broke on this page</h1>
        <p>Your credits are safe. Try again in a moment.</p>
        <button onClick={() => retry()} style={{ marginTop: 16, padding: '8px 16px', borderRadius: 8, background: '#22c55e', border: 0, fontWeight: 700 }}>
          Try again
        </button>
      </body>
    </html>
  );
}
