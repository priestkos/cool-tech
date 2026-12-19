import type { VerifyResultBody } from "./types.ts"

export type VerifyPayload = VerifyResultBody

export async function verifySource(
  source: string,
  fileName: string,
): Promise<VerifyPayload | { ok: false; error: string }> {
  const res = await fetch("/api/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ source, fileName }),
  })
  const data = (await res.json()) as VerifyPayload | { ok: false; error: string }
  return data
}