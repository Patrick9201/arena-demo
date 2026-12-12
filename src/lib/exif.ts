/**
 * Tiny EXIF reader: just the "photo taken" time from a JPEG. No dependencies, safe on bad input.
 * Used on the server (stored bytes) and in the browser (the original file, before it is shrunk,
 * because re-encoding drops EXIF). A missing date is normal: screenshots and edited images often
 * have none. The date is a hint for admins, never proof on its own.
 */
export type TakenAt = { at: Date; tzKnown: boolean };

const TAG_EXIF_IFD = 0x8769;
const TAG_DATETIME = 0x0132;
const TAG_DATETIME_ORIGINAL = 0x9003;
const TAG_OFFSET_ORIGINAL = 0x9011;

export function exifTakenAt(bytes: Uint8Array): TakenAt | null {
  try {
    return read(bytes);
  } catch {
    return null;
  }
}

function read(b: Uint8Array): TakenAt | null {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let p = 2;
  while (p + 4 <= b.length) {
    if (b[p] !== 0xff) return null;
    const marker = b[p + 1];
    if (marker === 0xda || marker === 0xd9) return null; // image data starts; no EXIF before it
    const len = (b[p + 2] << 8) | b[p + 3];
    if (len < 2) return null;
    if (marker === 0xe1 && len > 8 && ascii(b, p + 4, 6) === 'Exif\0\0') return tiff(b, p + 10, Math.min(b.length, p + 2 + len));
    p += 2 + len;
  }
  return null;
}

function tiff(b: Uint8Array, start: number, end: number): TakenAt | null {
  const order = ascii(b, start, 2);
  if (order !== 'II' && order !== 'MM') return null;
  const le = order === 'II';
  const u16 = (o: number) => {
    if (start + o + 2 > end) throw new Error('eof');
    return le ? b[start + o] | (b[start + o + 1] << 8) : (b[start + o] << 8) | b[start + o + 1];
  };
  const u32 = (o: number) => (le ? u16(o) + u16(o + 2) * 0x10000 : u16(o) * 0x10000 + u16(o + 2));
  if (u16(2) !== 42) return null;

  const tags = (ifd: number) => {
    const out = new Map<number, string | number>();
    const n = u16(ifd);
    for (let i = 0; i < Math.min(n, 200); i++) {
      const e = ifd + 2 + i * 12;
      const tag = u16(e);
      const type = u16(e + 2);
      const count = u32(e + 4);
      if (type === 2) {
        const off = count <= 4 ? e + 8 : u32(e + 8);
        if (start + off + count > end) continue;
        out.set(tag, ascii(b, start + off, count).replace(/\0+$/, ''));
      } else if (type === 4 || type === 13) out.set(tag, u32(e + 8));
    }
    return out;
  };

  const ifd0 = tags(u32(4));
  const exifPtr = ifd0.get(TAG_EXIF_IFD);
  const exif = typeof exifPtr === 'number' ? tags(exifPtr) : new Map<number, string | number>();
  const raw = exif.get(TAG_DATETIME_ORIGINAL) ?? ifd0.get(TAG_DATETIME);
  if (typeof raw !== 'string') return null;
  const offset = exif.get(TAG_OFFSET_ORIGINAL);
  return parseExifDate(raw, typeof offset === 'string' ? offset : undefined);
}

/** "2026:12:11 21:04:05" plus an optional "+05:00". Without an offset the time is read as UTC. */
export function parseExifDate(raw: string, offset?: string): TakenAt | null {
  const m = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(raw.trim());
  if (!m) return null;
  const tz = offset && /^[+-]\d{2}:\d{2}$/.test(offset) ? offset : null;
  const at = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}${tz ?? 'Z'}`);
  if (Number.isNaN(at.getTime()) || at.getUTCFullYear() < 2000) return null;
  return { at, tzKnown: !!tz };
}

function ascii(b: Uint8Array, at: number, n: number) {
  let s = '';
  for (let i = 0; i < n && at + i < b.length; i++) s += String.fromCharCode(b[at + i]);
  return s;
}
