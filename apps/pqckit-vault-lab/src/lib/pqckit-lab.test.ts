import { describe, expect, test } from "bun:test"
import { PQC, PQCError } from "@pqckit/core"
import { flipCiphertextByte, inspectCiphertext } from "./ciphertext-inspector"
import { LAB_SIGNING_SCHEMES } from "./pqckit-client"

describe("pqckit round-trip", () => {
  test("encrypt and decrypt plaintext", async () => {
    const keys = await PQC.generateKeyPair()
    const message = "vault lab round-trip"
    const ct = await PQC.encrypt(message, keys.publicKey)
    expect(ct.startsWith("pqct_")).toBe(true)
    const plain = await PQC.decrypt(ct, keys.privateKey)
    expect(plain).toBe(message)
  })

  test("ciphertext inspector matches PQC wire format", async () => {
    const keys = await PQC.generateKeyPair()
    const ct = await PQC.encrypt("inspect me", keys.publicKey)
    const report = inspectCiphertext(ct)
    expect(report.kemName).toBe("ML-KEM-768")
    expect(report.version).toBe(1)
    expect(report.parts[0]?.label).toContain("PQC")
    expect(report.totalBytes).toBeGreaterThan(1000)
  })

  for (const { id: algorithm } of LAB_SIGNING_SCHEMES) {
    test(`sign and verify with ${algorithm}`, async () => {
      const keys = await PQC.generateSigningKeyPair({ algorithm })
      const msg = `signed with ${algorithm}`
      const sig = await PQC.sign(msg, keys.privateKey)
      expect(sig.length).toBeGreaterThan(10)
      const ok = await PQC.verify(msg, sig, keys.publicKey)
      expect(ok).toBe(true)
      const bad = await PQC.verify("wrong message", sig, keys.publicKey)
      expect(bad).toBe(false)
    })
  }

  test("tampered ciphertext fails decrypt", async () => {
    const keys = await PQC.generateKeyPair()
    const ct = await PQC.encrypt("tamper target", keys.publicKey)
    const tampered = flipCiphertextByte(ct, 40)
    await expect(PQC.decrypt(tampered, keys.privateKey)).rejects.toBeInstanceOf(PQCError)
  })

  test("tampered signature fails verify", async () => {
    const keys = await PQC.generateSigningKeyPair({ algorithm: "ML-DSA-65" })
    const sig = await PQC.sign("tamper sig", keys.privateKey)
    const tampered = sig.slice(0, -2) + (sig.endsWith("A") ? "B" : "A")
    const ok = await PQC.verify("tamper sig", tampered, keys.publicKey)
    expect(ok).toBe(false)
  })
})