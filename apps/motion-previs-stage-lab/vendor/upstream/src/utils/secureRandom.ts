/** Cryptographically secure tokens for ids (CodeQL-safe vs Math.random). */
export function secureRandomBase36(length = 6): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i]! % alphabet.length];
  }
  return out;
}

export function secureEnvironmentId(prefix: string): string {
  return `${prefix}-${Date.now()}-${secureRandomBase36(6)}`;
}