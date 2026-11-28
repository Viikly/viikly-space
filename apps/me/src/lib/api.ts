export function apiUrl(path: string): string {
  const configured = import.meta.env.VITE_API_BASE?.trim();
  if (!configured) return path;
  return `${configured.replace(/\/+$/, '')}${path}`;
}
