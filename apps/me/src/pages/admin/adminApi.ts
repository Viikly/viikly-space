import type { MediaAssetItem } from '@viikly/shared';

export async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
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

export async function uploadImageAsset(file: File): Promise<MediaAssetItem> {
  const form = new FormData();
  form.append('file', file);
  return apiRequest<MediaAssetItem>('/api/admin/uploads', {
    method: 'POST',
    body: form,
  });
}
