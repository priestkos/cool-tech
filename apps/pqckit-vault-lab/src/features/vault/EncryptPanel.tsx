import { useState } from "react"
import type { PQCApi } from "@pqckit/core"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { flipCiphertextByte, inspectCiphertext, type CiphertextInspection } from "@/lib/ciphertext-inspector"

interface EncryptPanelProps {
  pqc: PQCApi
  encryptionKeys: { publicKey: string; privateKey: string } | null
  onGenerateKeys: () => Promise<void>
  busy: boolean
}

export function EncryptPanel({ pqc, encryptionKeys, onGenerateKeys, busy }: EncryptPanelProps) {
  const [plaintext, setPlaintext] = useState("Hello from the pqckit Vault Lab.")
  const [ciphertext, setCiphertext] = useState<string | null>(null)
  const [decrypted, setDecrypted] = useState<string | null>(null)
  const [inspection, setInspection] = useState<CiphertextInspection | null>(null)
  const [tamperResult, setTamperResult] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function runEncrypt() {
    if (!encryptionKeys) return
    setError(null)
    setTamperResult(null)
    try {
      const ct = await pqc.encrypt(plaintext, encryptionKeys.publicKey)
      setCiphertext(ct)
      setInspection(inspectCiphertext(ct))
      const plain = await pqc.decrypt(ct, encryptionKeys.privateKey)
      setDecrypted(plain)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  async function runTamper() {
    if (!ciphertext || !encryptionKeys) return
    setError(null)
    try {
      const tampered = flipCiphertextByte(ciphertext, 64)
      setTamperResult(`Flipped byte at index 64 in the binary envelope.`)
      await pqc.decrypt(tampered, encryptionKeys.privateKey)
      setTamperResult((prev) => `${prev} Unexpected: decrypt succeeded.`)
    } catch (e) {
      const code = e && typeof e === "object" && "code" in e ? String(e.code) : "error"
      setTamperResult(
        `Decrypt failed as expected (${code}): ${e instanceof Error ? e.message : String(e)}`,
      )
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Encrypt &amp; decrypt</CardTitle>
        <CardDescription>ML-KEM-768 via HPKE; fresh encapsulation every encrypt.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={busy} onClick={() => void onGenerateKeys()}>
            Generate encryption key pair
          </Button>
          <Button type="button" variant="secondary" disabled={busy || !encryptionKeys} onClick={() => void runEncrypt()}>
            Encrypt plaintext
          </Button>
          <Button type="button" variant="outline" disabled={!ciphertext || !encryptionKeys} onClick={() => void runTamper()}>
            Tamper test
          </Button>
        </div>
        {encryptionKeys ? (
          <p className="text-[10px] text-muted-foreground break-all">
            Public: {encryptionKeys.publicKey.slice(0, 48)}…
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">Generate keys to continue.</p>
        )}
        <label className="block text-xs font-medium">Plaintext</label>
        <textarea
          className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
          value={plaintext}
          onChange={(e) => setPlaintext(e.target.value)}
        />
        {decrypted !== null ? (
          <p className="text-xs">
            Round-trip decrypt: <span className="font-mono text-primary">{decrypted}</span>
          </p>
        ) : null}
        {ciphertext ? (
          <div className="space-y-2">
            <Badge>ciphertext {ciphertext.length} chars</Badge>
            <p className="max-h-24 overflow-auto break-all font-mono text-[10px] text-muted-foreground">
              {ciphertext}
            </p>
          </div>
        ) : null}
        {inspection ? (
          <div className="space-y-2 rounded-md border border-border bg-muted/30 p-3">
            <p className="text-xs font-medium">Ciphertext inspector</p>
            <p className="text-[10px] text-muted-foreground">
              {inspection.construction} · {inspection.totalBytes} bytes · {inspection.sealedChunkCount}{" "}
              sealed chunk(s)
            </p>
            <ul className="space-y-2">
              {inspection.parts.map((part) => (
                <li key={part.label} className="rounded border border-border/60 bg-background/40 p-2">
                  <div className="flex justify-between gap-2 text-[11px] font-medium">
                    <span>{part.label}</span>
                    <span>{part.byteLength} B</span>
                  </div>
                  <p className="font-mono text-[10px] text-muted-foreground">{part.hexPreview}</p>
                  {part.note ? <p className="text-[10px] text-muted-foreground">{part.note}</p> : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {tamperResult ? <p className="text-xs text-amber-200">{tamperResult}</p> : null}
        {error ? (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}