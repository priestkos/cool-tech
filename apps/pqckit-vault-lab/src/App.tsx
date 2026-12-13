import { useCallback, useEffect, useState } from "react"
import type { PQCApi } from "@pqckit/core"
import { SafetyBanner } from "@/components/SafetyBanner"
import { Badge } from "@/components/ui/badge"
import { EncryptPanel } from "@/features/vault/EncryptPanel"
import { SignPanel } from "@/features/vault/SignPanel"
import { SizeComparePanel } from "@/features/vault/SizeComparePanel"
import { loadPqc } from "@/lib/pqckit-client"

export default function App() {
  const [pqc, setPqc] = useState<PQCApi | null>(null)
  const [version, setVersion] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [encryptionKeys, setEncryptionKeys] = useState<{
    publicKey: string
    privateKey: string
  } | null>(null)

  useEffect(() => {
    loadPqc()
      .then((api) => {
        setPqc(api)
        setVersion(api.version)
      })
      .catch((err: unknown) => setLoadError(err instanceof Error ? err.message : String(err)))
  }, [])

  const onGenerateEncryptionKeys = useCallback(async () => {
    if (!pqc) return
    setBusy(true)
    try {
      const keys = await pqc.generateKeyPair()
      setEncryptionKeys(keys)
    } finally {
      setBusy(false)
    }
  }, [pqc])

  return (
    <div className="min-h-screen">
      <SafetyBanner />
      <header className="mx-auto max-w-5xl px-4 py-6">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-lg font-semibold tracking-tight">pqckit Vault Lab</h1>
          <Badge>@pqckit/core {version ?? "…"}</Badge>
          <Badge>Apache-2.0 upstream</Badge>
        </div>
        <p className="mt-2 max-w-3xl text-xs text-muted-foreground">
          Three-call post-quantum crypto: generate keys, encrypt, decrypt — plus ML-DSA and SLH-DSA
          signatures. Ciphertext inspector follows the real{" "}
          <code className="text-[10px]">pqct_</code> binary envelope from pqckit wire formats.
        </p>
      </header>
      <main className="mx-auto max-w-5xl space-y-4 px-4 pb-10">
        {loadError ? (
          <p role="alert" className="text-sm text-destructive">
            Failed to load pqckit: {loadError}
          </p>
        ) : null}
        {!pqc ? (
          <p className="text-sm text-muted-foreground">Loading WebAssembly module…</p>
        ) : (
          <>
            <EncryptPanel
              pqc={pqc}
              encryptionKeys={encryptionKeys}
              onGenerateKeys={onGenerateEncryptionKeys}
              busy={busy}
            />
            <SignPanel pqc={pqc} busy={busy} />
            <SizeComparePanel pqc={pqc} />
          </>
        )}
      </main>
    </div>
  )
}