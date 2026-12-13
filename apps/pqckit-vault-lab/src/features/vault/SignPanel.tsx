import { useState } from "react"
import type { PQCApi, SignatureAlgorithm } from "@pqckit/core"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { LAB_SIGNING_SCHEMES } from "@/lib/pqckit-client"

interface SignPanelProps {
  pqc: PQCApi
  busy: boolean
}

export function SignPanel({ pqc, busy }: SignPanelProps) {
  const [algorithm, setAlgorithm] = useState<SignatureAlgorithm>("ML-DSA-65")
  const [message, setMessage] = useState("Signed payload for the vault lab.")
  const [keys, setKeys] = useState<{ publicKey: string; privateKey: string } | null>(null)
  const [signature, setSignature] = useState<string | null>(null)
  const [verifyOk, setVerifyOk] = useState<boolean | null>(null)
  const [tamperVerify, setTamperVerify] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busyLocal, setBusyLocal] = useState(false)

  const disabled = busy || busyLocal

  async function generateSigningKeys() {
    setError(null)
    setBusyLocal(true)
    try {
      const pair = await pqc.generateSigningKeyPair({ algorithm })
      setKeys(pair)
      setSignature(null)
      setVerifyOk(null)
      setTamperVerify(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusyLocal(false)
    }
  }

  async function runSign() {
    if (!keys) return
    setError(null)
    setBusyLocal(true)
    try {
      const sig = await pqc.sign(message, keys.privateKey)
      setSignature(sig)
      const ok = await pqc.verify(message, sig, keys.publicKey)
      setVerifyOk(ok)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusyLocal(false)
    }
  }

  async function runTamperVerify() {
    if (!keys || !signature) return
    setError(null)
    const tampered = signature.slice(0, -2) + (signature.endsWith("A") ? "B" : "A")
    const ok = await pqc.verify(message, tampered, keys.publicKey)
    setTamperVerify(ok)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign &amp; verify</CardTitle>
        <CardDescription>ML-DSA (FIPS 204) and SLH-DSA (FIPS 205) hedged signatures.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <label className="text-xs font-medium" htmlFor="sign-scheme">
          Scheme
        </label>
        <select
          id="sign-scheme"
          className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-xs"
          value={algorithm}
          onChange={(e) => setAlgorithm(e.target.value as SignatureAlgorithm)}
        >
          {LAB_SIGNING_SCHEMES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={disabled} onClick={() => void generateSigningKeys()}>
            Generate signing keys
          </Button>
          <Button type="button" variant="secondary" disabled={disabled || !keys} onClick={() => void runSign()}>
            Sign message
          </Button>
          <Button type="button" variant="outline" disabled={!signature || !keys} onClick={() => void runTamperVerify()}>
            Tamper signature
          </Button>
        </div>
        <label className="block text-xs font-medium">Message</label>
        <textarea
          className="min-h-16 w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
        {verifyOk !== null ? (
          <p className="text-xs">
            Verify (intact):{" "}
            <span className={verifyOk ? "text-emerald-400" : "text-destructive"}>
              {verifyOk ? "valid" : "invalid"}
            </span>
          </p>
        ) : null}
        {tamperVerify !== null ? (
          <p className="text-xs">
            Verify (tampered):{" "}
            <span className={tamperVerify ? "text-destructive" : "text-emerald-400"}>
              {tamperVerify ? "unexpectedly valid" : "rejected (expected)"}
            </span>
          </p>
        ) : null}
        {signature ? (
          <p className="break-all font-mono text-[10px] text-muted-foreground">{signature.slice(0, 120)}…</p>
        ) : null}
        {error ? (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}