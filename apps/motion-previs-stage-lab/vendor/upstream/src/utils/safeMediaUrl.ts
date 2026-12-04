/**
 * Trusted media URL gate for <img>/<video> src (CodeQL DOM XSS / redirect sinks).
 * Returns only allowlisted relative paths, registered blob URLs, or a safe fallback.
 */

const SAFE_FALLBACK_SRC = '/logo.png';

/** Relative app assets we ship under public/ (no user-controlled segments). */
const ALLOWED_RELATIVE_PREFIXES = [
  '/logo.png',
  '/logo.ico',
  '/images/',
  '/models/',
  '/fonts/',
  '/draco/',
  '/workflows/',
] as const;

const trustedBlobUrls = new Set<string>();

export function registerTrustedBlobUrl(url: string): void {
  if (url.startsWith('blob:')) {
    trustedBlobUrls.add(url);
  }
}

export function revokeTrustedBlobUrl(url: string): void {
  trustedBlobUrls.delete(url);
}

function isAllowedRelativePath(path: string): boolean {
  if (!path.startsWith('/') || path.startsWith('//')) return false;
  if (path.includes('..')) return false;
  return ALLOWED_RELATIVE_PREFIXES.some((prefix) => path === prefix || path.startsWith(prefix));
}

function isAllowedDataUrl(url: string): boolean {
  if (!url.startsWith('data:')) return false;
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(url);
}

/**
 * Resolve a candidate URL to a trusted src string, or the fallback asset.
 */
export function mediaElementSrcOrFallback(
  raw: string | undefined | null,
  fallback: string = SAFE_FALLBACK_SRC
): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return fallback;

  if (trustedBlobUrls.has(trimmed)) {
    return trimmed;
  }

  if (isAllowedRelativePath(trimmed)) {
    return trimmed;
  }

  if (isAllowedDataUrl(trimmed)) {
    return trimmed;
  }

  if (typeof window !== 'undefined' && window.location?.origin) {
    try {
      const parsed = new URL(trimmed, window.location.origin);
      if (parsed.origin === window.location.origin && isAllowedRelativePath(parsed.pathname)) {
        return parsed.pathname + parsed.search + parsed.hash;
      }
    } catch {
      /* reject */
    }
  }

  return fallback;
}

/** @deprecated Use mediaElementSrcOrFallback */
export function sanitizeMediaElementSrc(raw: string | undefined | null): string {
  return mediaElementSrcOrFallback(raw, '');
}