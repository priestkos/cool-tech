import { useCallback, useEffect, useRef, useState } from "react"
import { getSheetBridge, type InkworksSheetBridge } from "@/lib/inkworks-bridge"

export function useInkworksSheet(iframeRef: React.RefObject<HTMLIFrameElement | null>, ready: boolean) {
  const [sheet, setSheet] = useState<InkworksSheetBridge | null>(null)
  const tickRef = useRef(0)

  const refresh = useCallback(() => {
    const win = iframeRef.current?.contentWindow ?? null
    setSheet(getSheetBridge(win))
  }, [iframeRef])

  useEffect(() => {
    if (!ready) {
      setSheet(null)
      return
    }
    refresh()
    const id = window.setInterval(() => {
      tickRef.current += 1
      refresh()
    }, 80)
    return () => window.clearInterval(id)
  }, [ready, refresh])

  return { sheet, tick: tickRef.current }
}