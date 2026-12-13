import type { PQCApi, SignatureAlgorithm } from "@pqckit/core"

let pqcPromise: Promise<PQCApi> | null = null

export function loadPqc(): Promise<PQCApi> {
  if (!pqcPromise) {
    pqcPromise = import("@pqckit/core").then((mod) => mod.PQC)
  }
  return pqcPromise
}

export const LAB_SIGNING_SCHEMES: { id: SignatureAlgorithm; label: string }[] = [
  { id: "ML-DSA-65", label: "ML-DSA-65 (default FIPS 204)" },
  { id: "SLH-DSA-SHA2-128s", label: "SLH-DSA-SHA2-128s (FIPS 205, small)" },
]