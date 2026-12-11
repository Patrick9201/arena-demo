'use client';
import { useState } from 'react';

function legacyCopy(value: string): boolean {
  try {
    const el = document.createElement('textarea');
    el.value = value;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export default function CopyLink({ path, label = 'Copy invite link', text }: { path: string; label?: string; text?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const [url, setUrl] = useState('');

  async function go() {
    const full = `${process.env.NEXT_PUBLIC_SITE_URL || window.location.origin}${path}`;
    setUrl(full);
    if (navigator.share) {
      try { await navigator.share({ url: full, text }); return; } catch { /* fall back to copy */ }
    }
    let ok = false;
    try {
      if (navigator.clipboard) { await navigator.clipboard.writeText(full); ok = true; }
    } catch { /* permission denied or insecure context */ }
    if (!ok) ok = legacyCopy(full);
    setState(ok ? 'copied' : 'manual');
    if (ok) setTimeout(() => setState('idle'), 2000);
  }

  return (
    <span className="inline-flex flex-col gap-1">
      <button type="button" onClick={go} className="btn-ghost">{state === 'copied' ? 'Copied!' : label}</button>
      {state === 'manual' && (
        <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Invite link" className="input text-xs" />
      )}
    </span>
  );
}
