import { decodeBase64Url, encodeBase64Url } from "./base64url"

/** pqckit KEM algorithm id → name and bare KEM ciphertext length (docs/formats.md). */
const KEM_BY_ID: Record<number, { name: string; kemCiphertextBytes: number }> = {
  0x01: { name: "ML-KEM-768", kemCiphertextBytes: 1088 },
  0x02: { name: "ML-KEM-1024", kemCiphertextBytes: 1568 },
  0x10: { name: "X-Wing", kemCiphertextBytes: 1120 },
}

const CHUNK_PLAINTEXT_MAX = 65_536
const CHUNK_TAG_BYTES = 16
const FULL_CHUNK_SEALED_BYTES = CHUNK_PLAINTEXT_MAX + CHUNK_TAG_BYTES

export interface CiphertextPart {
  label: string
  byteLength: number
  hexPreview: string
  note?: string
}

export interface CiphertextInspection {
  encoding: "text" | "binary"
  totalBytes: number
  version: number
  kemId: number
  kemName: string
  construction: string
  parts: CiphertextPart[]
  sealedChunkCount: number
}

function hexPreview(bytes: Uint8Array, max = 24): string {
  const slice = bytes.subarray(0, Math.min(bytes.length, max))
  const hex = [...slice].map((b) => b.toString(16).padStart(2, "0")).join(" ")
  return bytes.length > max ? `${hex} …` : hex
}

function asciiMagic(bytes: Uint8Array): string {
  return String.fromCharCode(...bytes)
}

export function ciphertextToBytes(ciphertext: string | Uint8Array): Uint8Array {
  if (ciphertext instanceof Uint8Array) return ciphertext
  if (ciphertext.startsWith("pqct_")) {
    return decodeBase64Url(ciphertext.slice(5))
  }
  return decodeBase64Url(ciphertext)
}

export function flipCiphertextByte(ciphertext: string, byteIndex: number): string {
  const bytes = ciphertextToBytes(ciphertext)
  if (byteIndex < 0 || byteIndex >= bytes.length) {
    throw new Error("byte index out of range")
  }
  const copy = new Uint8Array(bytes)
  copy[byteIndex] ^= 0xff
  return `pqct_${encodeBase64Url(copy)}`
}

function countSealedChunks(payloadAfterKem: Uint8Array): number {
  if (payloadAfterKem.length === 0) return 0
  let offset = 0
  let count = 0
  while (offset < payloadAfterKem.length) {
    count += 1
    const remaining = payloadAfterKem.length - offset
    if (remaining === 0) break
    if (remaining > FULL_CHUNK_SEALED_BYTES) {
      offset += FULL_CHUNK_SEALED_BYTES
    } else {
      break
    }
  }
  return count
}

export function inspectCiphertext(ciphertext: string | Uint8Array): CiphertextInspection {
  const encoding =
    typeof ciphertext === "string" && ciphertext.startsWith("pqct_") ? "text" : "binary"
  const bytes = ciphertextToBytes(ciphertext)

  if (bytes.length < 5) {
    throw new Error("ciphertext too short")
  }
  const magic = asciiMagic(bytes.subarray(0, 3))
  if (magic !== "PQC") {
    throw new Error(`expected PQC magic, got ${JSON.stringify(magic)}`)
  }

  const version = bytes[3]!
  const kemId = bytes[4]!
  const kem = KEM_BY_ID[kemId]
  if (!kem) {
    throw new Error(`unknown KEM id 0x${kemId.toString(16)}`)
  }

  const kemStart = 5
  const kemEnd = kemStart + kem.kemCiphertextBytes
  if (bytes.length < kemEnd) {
    throw new Error("truncated KEM ciphertext")
  }

  const kemBytes = bytes.subarray(kemStart, kemEnd)
  const sealedChunks = bytes.subarray(kemEnd)
  const chunkCount = countSealedChunks(sealedChunks)

  const parts: CiphertextPart[] = [
    {
      label: 'Magic "PQC"',
      byteLength: 3,
      hexPreview: hexPreview(bytes.subarray(0, 3)),
    },
    {
      label: "Format version",
      byteLength: 1,
      hexPreview: hexPreview(bytes.subarray(3, 4)),
      note: "0x01 is the only version in pqckit 0.1.0",
    },
    {
      label: "KEM algorithm id",
      byteLength: 1,
      hexPreview: hexPreview(bytes.subarray(4, 5)),
      note: `${kem.name} (pqckit id, not HPKE wire id)`,
    },
    {
      label: "KEM ciphertext",
      byteLength: kem.kemCiphertextBytes,
      hexPreview: hexPreview(kemBytes),
      note: "Fresh ML-KEM encapsulation per encrypt (HPKE base mode)",
    },
    {
      label: "HPKE-sealed chunks",
      byteLength: sealedChunks.length,
      hexPreview: hexPreview(sealedChunks),
      note: `${chunkCount} chunk(s); ≤64 KiB plaintext each; AES-256-GCM tags appended; last-chunk AAD differs`,
    },
  ]

  return {
    encoding,
    totalBytes: bytes.length,
    version,
    kemId,
    kemName: kem.name,
    construction: "HPKE (RFC 9180) + ML-KEM + HKDF-SHA256 + AES-256-GCM",
    parts,
    sealedChunkCount: chunkCount,
  }
}