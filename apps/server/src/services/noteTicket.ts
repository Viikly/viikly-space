/**
 * Note share tickets (#35): one 1200×630 PNG per note at a fixed R2 key.
 *
 * The admin browser draws the ticket with Canvas when a note is saved and uploads it here;
 * the Worker never renders images (zero runtime cost, no WASM in the bundle). The image is a
 * derived artefact, so it is not registered in the media library: re-saving a note simply
 * overwrites it, and deleting the note deletes it.
 */

export const TICKET_MAX_BYTES = 2 * 1024 * 1024;

export function ticketKey(slug: string): string {
  return `og/notes/${slug}.png`;
}

export function isPng(buf: Uint8Array): boolean {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  return buf.length > sig.length && sig.every((b, i) => buf[i] === b);
}

/** IHDR width/height of a PNG (bytes 16–23, big-endian). */
export function pngSize(buf: Uint8Array): { width: number; height: number } | null {
  if (!isPng(buf) || buf.length < 24) return null;
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

/** Public, cache-busted URL of a note's ticket, or null when none has been uploaded. */
export async function ticketImageUrl(
  bucket: R2Bucket,
  publicBase: string,
  slug: string
): Promise<string | null> {
  try {
    const head = await bucket.head(ticketKey(slug));
    if (!head) return null;
    return `${publicBase}/${ticketKey(slug)}?v=${head.uploaded.getTime().toString(36)}`;
  } catch {
    return null;
  }
}
