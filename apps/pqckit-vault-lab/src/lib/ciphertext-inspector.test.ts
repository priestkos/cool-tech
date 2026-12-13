import { describe, expect, test } from "bun:test"
import { decodeBase64Url, encodeBase64Url } from "./base64url"
import { ciphertextToBytes, flipCiphertextByte, inspectCiphertext } from "./ciphertext-inspector"

const KEMS = [
  { id: 0x01, name: "ML-KEM-768", size: 1088 },
  { id: 0x02, name: "ML-KEM-1024", size: 1568 },
  { id: 0x10, name: "X-Wing", size: 1120 },
] as const

const SEALED_CHUNK_BYTES = 65_536 + 16

function packet(kemId: number, bytesAfterHeader: number, version = 1): Uint8Array {
  const bytes = new Uint8Array(5 + bytesAfterHeader)
  bytes[0] = 0x50
  bytes[1] = 0x51
  bytes[2] = 0x43
  bytes[3] = version
  bytes[4] = kemId
  return bytes
}

function messageOf(fn: () => unknown): string {
  try {
    fn()
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
  throw new Error("expected function to throw")
}

describe("base64url", () => {
  test("trims, rejects empty and non-url alphabet, and adds padding for short lengths", () => {
    for (const bad of ["", "   ", "\n\t", "+", "/", "=", "YQ==", "ab+c", "ab/c"]) {
      expect(messageOf(() => decodeBase64Url(bad))).toBe("invalid base64url")
    }

    expect(decodeBase64Url("  YQ\n")).toEqual(new Uint8Array([97]))
    expect(decodeBase64Url("YQ")).toEqual(new Uint8Array([97]))
    expect(decodeBase64Url("YWI")).toEqual(new Uint8Array([97, 98]))
    expect(decodeBase64Url("YWJj")).toEqual(new Uint8Array([97, 98, 99]))
  })

  test("round-trips - and _ and strips trailing padding", () => {
    const raw = new Uint8Array([251, 255, 239])
    const encoded = encodeBase64Url(raw)
    expect(encoded).toBe("-__v")
    expect(encoded.includes("=")).toBe(false)
    expect(decodeBase64Url(`  ${encoded}  `)).toEqual(raw)

    expect(encodeBase64Url(new Uint8Array([97]))).toBe("YQ")
    expect(encodeBase64Url(new Uint8Array([97, 98]))).toBe("YWI")
    expect(encodeBase64Url(new Uint8Array([97, 98, 99]))).toBe("YWJj")
  })
})

describe("ciphertext bytes and inspection", () => {
  test("ciphertextToBytes returns a Uint8Array as-is and decodes text with or without pqct_", () => {
    const bytes = packet(0x01, 1088)
    const body = encodeBase64Url(bytes)
    expect(ciphertextToBytes(bytes)).toBe(bytes)
    expect(ciphertextToBytes(`pqct_${body}`)).toEqual(bytes)
    expect(ciphertextToBytes(body)).toEqual(bytes)
  })

  test("encoding is text only for a pqct_ string", () => {
    const bytes = packet(0x01, 1088)
    const body = encodeBase64Url(bytes)
    expect(inspectCiphertext(`pqct_${body}`).encoding).toBe("text")
    expect(inspectCiphertext(bytes).encoding).toBe("binary")
    expect(inspectCiphertext(body).encoding).toBe("binary")
  })

  test("rejects a short buffer and a magic other than PQC", () => {
    expect(messageOf(() => inspectCiphertext(new Uint8Array(4)))).toBe("ciphertext too short")
    expect(messageOf(() => inspectCiphertext(new Uint8Array()))).toBe("ciphertext too short")

    const badMagic = new Uint8Array([0x58, 0x59, 0x5a, 0x01, 0x01])
    expect(messageOf(() => inspectCiphertext(badMagic))).toBe('expected PQC magic, got "XYZ"')
  })

  test("accepts an unvalidated version byte and rejects unknown KEM ids without padding", () => {
    const report = inspectCiphertext(packet(0x01, 1088, 9))
    expect(report.version).toBe(9)
    expect(report.kemId).toBe(0x01)
    expect(report.kemName).toBe("ML-KEM-768")

    expect(messageOf(() => inspectCiphertext(packet(0x03, 0)))).toBe("unknown KEM id 0x3")
    expect(messageOf(() => inspectCiphertext(packet(0x00, 0)))).toBe("unknown KEM id 0x0")
  })

  test("requires the known KEM ciphertext size and counts sealed chunks of 65552 bytes", () => {
    for (const kem of KEMS) {
      expect(messageOf(() => inspectCiphertext(packet(kem.id, kem.size - 1)))).toBe(
        "truncated KEM ciphertext",
      )
      const exact = inspectCiphertext(packet(kem.id, kem.size))
      expect(exact.kemName).toBe(kem.name)
      expect(exact.sealedChunkCount).toBe(0)
      const sealed = exact.parts.find((part) => part.label === "HPKE-sealed chunks")
      expect(sealed?.byteLength).toBe(0)
    }

    const one = inspectCiphertext(packet(0x01, 1088 + SEALED_CHUNK_BYTES))
    expect(one.sealedChunkCount).toBe(1)
    expect(one.parts.find((part) => part.label === "HPKE-sealed chunks")?.byteLength).toBe(
      SEALED_CHUNK_BYTES,
    )

    const two = inspectCiphertext(packet(0x01, 1088 + SEALED_CHUNK_BYTES + 1))
    expect(two.sealedChunkCount).toBe(2)
    expect(two.parts.find((part) => part.label === "HPKE-sealed chunks")?.byteLength).toBe(
      SEALED_CHUNK_BYTES + 1,
    )
  })

  test("hexPreview ellipsizes only parts longer than 24 bytes", () => {
    const report = inspectCiphertext(packet(0x01, 1088))
    expect(report.parts[0]?.hexPreview).toBe("50 51 43")
    expect(report.parts[0]?.hexPreview.endsWith(" …")).toBe(false)
    const kem = report.parts.find((part) => part.label === "KEM ciphertext")
    expect(kem?.byteLength).toBe(1088)
    expect(kem?.hexPreview.endsWith(" …")).toBe(true)
    const sealed = report.parts.find((part) => part.label === "HPKE-sealed chunks")
    expect(sealed?.hexPreview.endsWith(" …")).toBe(false)
  })

  test("flipCiphertextByte xors one byte and returns a pqct_ string", () => {
    const bytes = packet(0x01, 1088, 1)
    const encoded = `pqct_${encodeBase64Url(bytes)}`
    expect(messageOf(() => flipCiphertextByte(encoded, -1))).toBe("byte index out of range")
    expect(messageOf(() => flipCiphertextByte(encoded, bytes.length))).toBe("byte index out of range")

    const flippedMagic = flipCiphertextByte(encoded, 0)
    expect(flippedMagic.startsWith("pqct_")).toBe(true)
    const flippedBytes = ciphertextToBytes(flippedMagic)
    expect(flippedBytes[0]).toBe(bytes[0]! ^ 0xff)
    expect(messageOf(() => inspectCiphertext(flippedMagic))).toBe(
      `expected PQC magic, got ${JSON.stringify(String.fromCharCode(bytes[0]! ^ 0xff, bytes[1]!, bytes[2]!))}`,
    )

    const flippedVersion = flipCiphertextByte(encoded, 3)
    const report = inspectCiphertext(flippedVersion)
    expect(report.version).toBe(bytes[3]! ^ 0xff)
    expect(report.parts[1]?.hexPreview).toBe((bytes[3]! ^ 0xff).toString(16).padStart(2, "0"))
  })
})
