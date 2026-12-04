import { describe, expect, it } from 'vitest';
import {
  mediaElementSrcOrFallback,
  registerTrustedBlobUrl,
  revokeTrustedBlobUrl,
  sanitizeMediaElementSrc,
} from '../src/utils/safeMediaUrl';

function withWindowOrigin(origin: string, run: () => void): void {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    writable: true,
    value: { location: { origin } },
  });
  try {
    run();
  } finally {
    if (descriptor) {
      Object.defineProperty(globalThis, 'window', descriptor);
    } else {
      Reflect.deleteProperty(globalThis, 'window');
    }
  }
}

describe('safeMediaUrl', () => {
  it('falls back for empty input and trims allowed relative paths', () => {
    expect(mediaElementSrcOrFallback(null)).toBe('/logo.png');
    expect(mediaElementSrcOrFallback(undefined)).toBe('/logo.png');
    expect(mediaElementSrcOrFallback('')).toBe('/logo.png');
    expect(mediaElementSrcOrFallback('   ')).toBe('/logo.png');
    expect(mediaElementSrcOrFallback('', '/custom.png')).toBe('/custom.png');
    expect(mediaElementSrcOrFallback('  /models/x.glb  ')).toBe('/models/x.glb');
    expect(mediaElementSrcOrFallback('/models/x.glb?q=1#h')).toBe('/models/x.glb?q=1#h');
  });

  it('allows listed relative prefixes, including the /logo.png prefix', () => {
    expect(mediaElementSrcOrFallback('/logo.png')).toBe('/logo.png');
    expect(mediaElementSrcOrFallback('/images/a.png')).toBe('/images/a.png');
    expect(mediaElementSrcOrFallback('/images')).toBe('/logo.png');
    expect(mediaElementSrcOrFallback('/workflows/x.json')).toBe('/workflows/x.json');
    expect(mediaElementSrcOrFallback('/logo.png.evil')).toBe('/logo.png.evil');
  });

  it('rejects literal dot-dot but keeps a percent-encoded relative path', () => {
    expect(mediaElementSrcOrFallback('/models/../logo.png')).toBe('/logo.png');
    expect(mediaElementSrcOrFallback('/models/%2e%2e/logo.png')).toBe('/models/%2e%2e/logo.png');
  });

  it('rejects protocol-relative, script, remote, and non-image data URLs', () => {
    expect(mediaElementSrcOrFallback('//evil.com/models/x.glb')).toBe('/logo.png');
    expect(mediaElementSrcOrFallback('javascript:alert(1)')).toBe('/logo.png');
    expect(mediaElementSrcOrFallback('https://images.unsplash.com/x')).toBe('/logo.png');
    expect(mediaElementSrcOrFallback('data:text/html,hi')).toBe('/logo.png');
    expect(mediaElementSrcOrFallback('data:image/svg+xml;base64,AAAA')).toBe('/logo.png');
  });

  it('allows only non-empty base64 raster data URLs', () => {
    expect(mediaElementSrcOrFallback('data:image/png;base64,aaaa')).toBe(
      'data:image/png;base64,aaaa',
    );
    expect(mediaElementSrcOrFallback('data:image/gif;base64,QQ==')).toBe(
      'data:image/gif;base64,QQ==',
    );
    expect(mediaElementSrcOrFallback('data:image/png;base64,')).toBe('/logo.png');
    expect(mediaElementSrcOrFallback('data:image/png;base64,@@@')).toBe('/logo.png');
  });

  it('allows only registered blob URLs', () => {
    expect(mediaElementSrcOrFallback('blob:abc')).toBe('/logo.png');
    registerTrustedBlobUrl('blob:abc');
    expect(mediaElementSrcOrFallback('blob:abc')).toBe('blob:abc');
    expect(mediaElementSrcOrFallback('  blob:abc  ')).toBe('blob:abc');
    registerTrustedBlobUrl('https://nope');
    expect(mediaElementSrcOrFallback('https://nope')).toBe('/logo.png');
    revokeTrustedBlobUrl('blob:abc');
    expect(mediaElementSrcOrFallback('blob:abc')).toBe('/logo.png');
  });

  it('sanitizeMediaElementSrc uses an empty fallback', () => {
    expect(sanitizeMediaElementSrc('https://evil.test/x')).toBe('');
    expect(sanitizeMediaElementSrc('/models/a.glb')).toBe('/models/a.glb');
  });

  it('rewrites same-origin absolute URLs to an allowed path', () => {
    withWindowOrigin('https://lab.example', () => {
      expect(mediaElementSrcOrFallback('https://lab.example/models/x.glb?v=1#cam')).toBe(
        '/models/x.glb?v=1#cam',
      );
      expect(mediaElementSrcOrFallback('https://lab.example/models/../logo.png')).toBe('/logo.png');
      expect(mediaElementSrcOrFallback('https://lab.example/secret.txt')).toBe('/logo.png');
      expect(mediaElementSrcOrFallback('https://evil.example/models/x.glb')).toBe('/logo.png');
      expect(mediaElementSrcOrFallback('https://lab.example/models/%2e%2e/logo.png')).toBe(
        '/logo.png',
      );
      expect(mediaElementSrcOrFallback('https://lab.example//models/x.glb')).toBe('/logo.png');
    });
    expect(mediaElementSrcOrFallback('https://lab.example/models/x.glb')).toBe('/logo.png');
  });
});
