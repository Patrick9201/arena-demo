/** Shown next to a player who proved they own an Xbox gamertag. */
export default function XboxBadge({ gamertag, username }: { gamertag: string | null; username: string }) {
  if (!gamertag) return null;
  const same = gamertag.toLowerCase() === username.toLowerCase();
  return (
    <span
      className="ml-2 inline-flex items-center gap-1 rounded-full border border-brand/40 bg-brand/10 px-2 py-0.5 align-middle text-xs font-semibold text-brand"
      title="Verified with Xbox"
    >
      <span aria-hidden>✓</span> {same ? 'Xbox verified' : `Xbox: ${gamertag}`}
    </span>
  );
}
