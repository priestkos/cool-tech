/**
 * Allow only same-origin, blob, or data URLs on media elements (mitigates DOM XSS / open redirect sinks).
 */
export function sanitizeMediaElementSrc(raw: string | undefined | null): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:')) {
    return trimmed;
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  if (typeof window === 'undefined') {
  if (/^https?:\/\//i.test(trimmed)) {
      return '';
    }
  }

  const base =
    typeof window !== 'undefined' && window.location?.href
      ? window.location.href
      : 'http://127.0.0.1/';

  let parsed: URL;
  try {
    parsed = new URL(trimmed, base);
  } catch {
    return '';
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return '';
  }

  if (typeof window !== 'undefined' && window.location?.origin) {
    if (parsed.origin !== window.location.origin) {
      return '';
    }
  }

  return parsed.href;
}