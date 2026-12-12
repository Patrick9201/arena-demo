import type { ProofRow } from '@/lib/queries';

export default function ProofList({ proofs }: { proofs: ProofRow[] }) {
  if (!proofs.length) return <p className="text-sm text-muted">No proof uploaded yet.</p>;
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Proof screenshots">
      {proofs.map((p) => (
        <li key={p.id}>
          <a href={`/proof/${p.id}`} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border border-line hover:border-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/proof/${p.id}`} alt={`Proof from ${p.username}`} className="aspect-video w-full bg-bg object-cover" loading="lazy" />
          </a>
          <p className="mt-1 text-xs text-muted">From {p.username}</p>
          {p.dup_username && (
            <p className="mt-1 text-xs text-amber-300" data-testid="proof-flag-dup">
              {p.dup_same_match ? `Same image ${p.dup_username} uploaded earlier in this match.` : `Same image was used before, in another match (by ${p.dup_username}).`}
            </p>
          )}
          {p.before_match && (
            <p className="mt-1 text-xs text-amber-300" data-testid="proof-flag-date">
              Photo dated {p.taken_at?.toISOString().slice(0, 10)}, before this match started.
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
