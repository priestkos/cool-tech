import { AlertTriangle } from "lucide-react"

export function SafetyBanner() {
  return (
    <div
      className="border-b border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-100"
      role="status"
    >
      <div className="mx-auto flex max-w-5xl items-start gap-2">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-400" aria-hidden />
        <p>
          <strong className="font-semibold">Learning demo, not for real secrets.</strong>{" "}
          <span className="text-amber-100/90">
            pqckit 0.1.0 is an unaudited pre-release. Keys stay in this browser tab only; nothing is
            sent over the network.
          </span>
        </p>
      </div>
    </div>
  )
}