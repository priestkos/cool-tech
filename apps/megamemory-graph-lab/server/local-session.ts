import { randomBytes, timingSafeEqual } from "node:crypto";

export function createLocalSession() {
  const token = randomBytes(32).toString("hex");
  const expected = Buffer.from(token, "hex");

  return {
    token,
    acceptsRequest(request: Request): boolean {
      const host = request.headers.get("host");
      if (!host || !/^(?:localhost|127\.0\.0\.1|\[::1\])(?::[0-9]{1,5})?$/.test(host)) return false;
      try {
        new URL(`http://${host}`);
      } catch {
        return false;
      }
      const origin = request.headers.get("origin");
      return origin === null || origin === `http://${host}`;
    },
    acceptsToken(supplied: string | null): boolean {
      return supplied !== null && /^[a-f0-9]{64}$/.test(supplied) &&
        timingSafeEqual(Buffer.from(supplied, "hex"), expected);
    },
  };
}
