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

export function secureRandomUint32(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0]!;
}

/** Uniform int in [0, maxExclusive). */
export function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 0) return 0;
  return secureRandomUint32() % maxExclusive;
}

export function secureRandomIntRange(min: number, max: number): number {
  const span = max - min + 1;
  if (span <= 0) return min;
  return min + secureRandomInt(span);
}

/** Uniform float in [0, 1). */
export function secureRandomUnit(): number {
  return secureRandomUint32() / 0x1_0000_0000;
}