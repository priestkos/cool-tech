export interface ClassicalSizeRow {
  scheme: string
  publicKeyBytes: number
  privateKeyBytes: number
  ciphertextOrSignatureBytes: number
  measuredWith: string
}

function exportSpkiBytes(key: CryptoKey): Promise<ArrayBuffer> {
  return crypto.subtle.exportKey("spki", key)
}

function exportPkcs8Bytes(key: CryptoKey): Promise<ArrayBuffer> {
  return crypto.subtle.exportKey("pkcs8", key)
}

export async function measureClassicalSizes(): Promise<ClassicalSizeRow[]> {
  const rsa = await crypto.subtle.generateKey(
    {
      name: "RSA-OAEP",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["encrypt", "decrypt"],
  )

  const rsaPlaintext = new TextEncoder().encode("pqckit vault lab size probe")
  const rsaCiphertext = await crypto.subtle.encrypt({ name: "RSA-OAEP" }, rsa.publicKey, rsaPlaintext)

  const ec = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
    "sign",
    "verify",
  ])
  const ecSig = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    ec.privateKey,
    rsaPlaintext,
  )

  const rsaPub = new Uint8Array(await exportSpkiBytes(rsa.publicKey))
  const rsaPriv = new Uint8Array(await exportPkcs8Bytes(rsa.privateKey))
  const ecPub = new Uint8Array(await exportSpkiBytes(ec.publicKey))
  const ecPriv = new Uint8Array(await exportPkcs8Bytes(ec.privateKey))

  return [
    {
      scheme: "RSA-2048 (WebCrypto SPKI/PKCS#8)",
      publicKeyBytes: rsaPub.length,
      privateKeyBytes: rsaPriv.length,
      ciphertextOrSignatureBytes: new Uint8Array(rsaCiphertext).length,
      measuredWith: "crypto.subtle.generateKey + encrypt",
    },
    {
      scheme: "ECDSA P-256 (WebCrypto)",
      publicKeyBytes: ecPub.length,
      privateKeyBytes: ecPriv.length,
      ciphertextOrSignatureBytes: new Uint8Array(ecSig).length,
      measuredWith: "crypto.subtle.generateKey + sign",
    },
  ]
}