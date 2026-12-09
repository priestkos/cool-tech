import { useEffect, useState } from "react"
import { getWebGPUSupport, isWebGPUSupported } from "shaders/react"
import type { GpuFailureReason } from "shaders/react"
import { Badge } from "@/components/ui/badge"

const REASON_COPY: Record<GpuFailureReason, string> = {
  unsupported: "This browser has no WebGPU API (navigator.gpu is missing).",
  "no-adapter": "WebGPU exists but no GPU adapter was granted (blocklist, headless, or denied).",
  "no-device": "An adapter was found but requestDevice failed.",
  "init-failed": "The renderer failed while starting.",
  "device-lost": "The GPU device was lost after startup.",
  "out-of-memory": "The GPU ran out of memory for this composition.",
  "gpu-error": "Uncaptured GPU errors made the device unusable.",
  "render-failed": "Repeated render failures stopped drawing.",
  "limit-exceeded": "This stack needs more GPU resources than this device allows.",
}

export function WebGpuBadge() {
  const [supported, setSupported] = useState<boolean | null>(null)
  const [reason, setReason] = useState<GpuFailureReason | undefined>(undefined)
  const syncHint = isWebGPUSupported()

  useEffect(() => {
    let cancelled = false
    void getWebGPUSupport().then((info) => {
      if (cancelled) return
      setSupported(info.supported)
      setReason(info.reason)
    })
    return () => {
      cancelled = true
    }
  }, [])

  if (supported === null) {
    return (
      <Badge variant="outline" className="text-[10px]">
        Probing WebGPU…
      </Badge>
    )
  }

  if (supported) {
    return (
      <Badge className="bg-emerald-600/90 text-[10px] text-white hover:bg-emerald-600/90">
        WebGPU ready
      </Badge>
    )
  }

  const detail = reason ? REASON_COPY[reason] : "WebGPU is not available on this browser."
  return (
    <div className="space-y-1">
      <Badge variant="destructive" className="text-[10px]">
        WebGPU unavailable
      </Badge>
      <p className="text-[10px] leading-snug text-muted-foreground">
        {detail}
        {!syncHint ? " The synchronous API check also reports no WebGPU." : ""} The shader canvas
        stays transparent until WebGPU works — use a Chromium build with WebGPU enabled to see
        layers.
      </p>
    </div>
  )
}