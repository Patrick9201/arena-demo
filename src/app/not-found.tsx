import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="card mx-auto max-w-md text-center">
      <p className="text-2xl font-black">Page not found</p>
      <p className="mt-2 text-sm text-muted">That player, match or page doesn&apos;t exist.</p>
      <Link href="/" className="btn-primary mt-4">Home</Link>
    </div>
  );
}
