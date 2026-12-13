import { useEffect, useState } from "react"
import type { PQCApi } from "@pqckit/core"
import type { AlgorithmInfo } from "@pqckit/core"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { measureClassicalSizes, type ClassicalSizeRow } from "@/lib/classical-sizes"

interface SizeComparePanelProps {
  pqc: PQCApi
}

interface SizeRow {
  scheme: string
  publicKeyBytes: number
  privateKeyBytes: number
  extraBytes: number
  extraLabel: string
}

export function SizeComparePanel({ pqc }: SizeComparePanelProps) {
  const [rows, setRows] = useState<SizeRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const [classical, algos, encKeys, signKeys] = await Promise.all([
          measureClassicalSizes(),
          pqc.algorithms(),
          pqc.generateKeyPair(),
          pqc.generateSigningKeyPair(),
        ])
        const kem = algos.find((a: AlgorithmInfo) => a.name === "ML-KEM-768" && a.isDefault)
        const mldsa = algos.find((a: AlgorithmInfo) => a.name === "ML-DSA-65" && a.isDefault)
        const sampleCt = await pqc.encrypt("size probe", encKeys.publicKey)
        const sampleSig = await pqc.sign("size probe", signKeys.privateKey)

        const pqRows: SizeRow[] = [
          {
            scheme: "pqckit ML-KEM-768 (text keys + pqct ciphertext)",
            publicKeyBytes: encKeys.publicKey.length,
            privateKeyBytes: encKeys.privateKey.length,
            extraBytes: sampleCt.length,
            extraLabel: "text ciphertext chars",
          },
          {
            scheme: "pqckit ML-DSA-65 (text keys + base64url sig)",
            publicKeyBytes: signKeys.publicKey.length,
            privateKeyBytes: signKeys.privateKey.length,
            extraBytes: sampleSig.length,
            extraLabel: "signature chars",
          },
        ]

        if (kem && mldsa) {
          pqRows.push({
            scheme: `pqckit raw sizes (${kem.name} / ${mldsa.name} from algorithms())`,
            publicKeyBytes: kem.publicKeyBytes,
            privateKeyBytes: kem.privateKeyBytes,
            extraBytes: kem.ciphertextBytes ?? 0,
            extraLabel: "KEM ct bytes (binary)",
          })
        }

        const classicalRows: SizeRow[] = classical.map((c: ClassicalSizeRow) => ({
          scheme: c.scheme,
          publicKeyBytes: c.publicKeyBytes,
          privateKeyBytes: c.privateKeyBytes,
          extraBytes: c.ciphertextOrSignatureBytes,
          extraLabel: c.scheme.includes("RSA") ? "RSA-OAEP ciphertext bytes" : "ECDSA signature bytes",
        }))

        if (!cancelled) setRows([...pqRows, ...classicalRows])
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e))
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [pqc])

  return (
    <Card>
      <CardHeader>
        <CardTitle>Key &amp; ciphertext sizes</CardTitle>
        <CardDescription>
          Classical sizes measured live with WebCrypto; pqckit uses real keys from this tab.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        ) : null}
        {!rows ? (
          <p className="text-xs text-muted-foreground">Measuring…</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-2 font-medium">Scheme</th>
                  <th className="py-2 pr-2 font-medium">Public</th>
                  <th className="py-2 pr-2 font-medium">Private</th>
                  <th className="py-2 font-medium">Ciphertext / sig</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.scheme} className="border-b border-border/50">
                    <td className="py-2 pr-2 align-top">{row.scheme}</td>
                    <td className="py-2 pr-2 font-mono">{row.publicKeyBytes}</td>
                    <td className="py-2 pr-2 font-mono">{row.privateKeyBytes}</td>
                    <td className="py-2 font-mono">
                      {row.extraBytes}{" "}
                      <span className="font-sans text-[10px] text-muted-foreground">{row.extraLabel}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}