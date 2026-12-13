const BASE64URL_REGEX = /^[A-Za-z0-9_-]+$/

export function decodeBase64Url(text: string): Uint8Array {
  const trimmed = text.trim()
  if (!BASE64URL_REGEX.test(trimmed)) {
    throw new Error("invalid base64url")
  }
  const padded = trimmed + "=".repeat((4 - (trimmed.length % 4)) % 4)
  const b64 = padded.replace(/-/g, "+").replace(/_/g, "/")
  const binary = atob(b64)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i)
  }
  return out
}

export function encodeBase64Url(bytes: Uint8Array): string {
  let binary = ""
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}