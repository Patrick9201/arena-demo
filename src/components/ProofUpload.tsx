'use client';
import { useRef, useState } from 'react';
import { exifTakenAt, type TakenAt } from '@/lib/exif';

const MAX_EDGE = 1920;
const SHRINK_OVER = 800 * 1024;

/** Re-encode big photos as a smaller JPEG in the browser, so uploads stay fast and cheap to store. */
async function shrink(file: File): Promise<File> {
  if (file.size <= SHRINK_OVER || !file.type.startsWith('image/')) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

export default function ProofUpload({ id, action }: { id: string; action: (form: FormData) => Promise<void> }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [taken, setTaken] = useState<TakenAt | null>(null);

  async function onPick() {
    const el = input.current;
    const file = el?.files?.[0];
    if (!el || !file) return;
    setBusy(true);
    const small = await shrink(file);
    // Shrinking drops the photo's EXIF, so read its "taken" time from the original first.
    setTaken(small !== file ? exifTakenAt(new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer())) : null);
    if (small !== file) {
      const dt = new DataTransfer();
      dt.items.add(small);
      el.files = dt.files;
    }
    setBusy(false);
  }

  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="id" value={id} />
      {taken && <input type="hidden" name="taken_at" value={taken.at.toISOString()} />}
      {taken && <input type="hidden" name="taken_tz" value={taken.tzKnown ? '1' : '0'} />}
      <label className="sr-only" htmlFor="proof">Screenshot</label>
      <input
        ref={input}
        id="proof"
        name="proof"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={onPick}
        className="text-sm text-muted file:mr-3 file:rounded-lg file:border file:border-line file:bg-bg file:px-3 file:py-2 file:text-white"
      />
      <button className="btn-ghost" disabled={busy}>{busy ? 'Preparing…' : 'Upload proof'}</button>
    </form>
  );
}
