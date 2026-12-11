'use client';
import { useState } from 'react';

export default function CopyLink({ path, label = 'Copy invite link', text }: { path: string; label?: string; text?: string }) {
  const [done, setDone] = useState(false);
  async function go() {
    const url = `${window.location.origin}${path}`;
    if (navigator.share) {
      try { await navigator.share({ url, text }); return; } catch { /* fall back to copy */ }
    }
    await navigator.clipboard.writeText(url);
    setDone(true);
    setTimeout(() => setDone(false), 2000);
  }
  return <button type="button" onClick={go} className="btn-ghost">{done ? 'Copied!' : label}</button>;
}
