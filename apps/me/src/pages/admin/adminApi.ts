import type { MediaAssetItem, MediaReconcilePayload } from '@viikly/shared';
import { apiUrl } from '../../lib/api';

export async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(apiUrl(url), {
    credentials: 'include',
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init?.headers || {}),
    },
  });

  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const errBody = (await res.json()) as { error?: string };
      if (errBody?.error) message = errBody.error;
    } catch {
      // ignore non-json errors
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

/**
 * Optional browser-side WebP optimization for non-GIF raster images before uploading to R2.
 * Server still strictly validates file size & binary magic bytes.
 */
async function maybeOptimizeImageForWeb(file: File): Promise<File> {
  if (file.type === 'image/gif' || file.type === 'image/webp' || file.size < 40 * 1024) {
    return file;
  }
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', 0.85)
    );
    if (!blob || blob.type !== 'image/webp' || blob.size >= file.size) {
      return file;
    }
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
    return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
  } catch {
    return file;
  }
}

export async function uploadImageAsset(file: File): Promise<MediaAssetItem> {
  const prepared = await maybeOptimizeImageForWeb(file);
  const form = new FormData();
  form.append('file', prepared);
  return apiRequest<MediaAssetItem>('/api/upload', {
    method: 'POST',
    body: form,
  });
}

export async function reconcileR2Media(): Promise<MediaReconcilePayload> {
  return apiRequest<MediaReconcilePayload>('/api/admin/uploads/reconcile');
}
