import { headers } from 'next/headers';
import QRCode from 'qrcode';

/** In person (a party, a bar): the opponent scans this with their phone camera to open the match and join. */
export default async function QrJoin({ path, label }: { path: string; label: string }) {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  const url = `${proto}://${host}${path}`;
  const svg = await QRCode.toString(url, { type: 'svg', margin: 1, color: { dark: '#000000', light: '#ffffff' } });
  return (
    <details className="w-full" data-testid="qr-join">
      <summary className="btn-ghost inline-flex cursor-pointer list-none">Show QR code</summary>
      <div className="mt-3 flex flex-col items-center gap-2 text-center">
        <div role="img" aria-label={label} className="w-56 rounded-lg bg-white p-2" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="text-sm text-muted">Playing in person? Have them scan this with their phone camera to join.</p>
      </div>
    </details>
  );
}
