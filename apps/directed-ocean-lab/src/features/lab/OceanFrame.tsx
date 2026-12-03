import type { RefObject } from "react"

type Props = {
  iframeRef: RefObject<HTMLIFrameElement | null>
  src: string
  onLoad: () => void
}

export function OceanFrame({ iframeRef, src, onLoad }: Props) {
  return (
    <div className="relative min-h-[360px] flex-1 overflow-hidden rounded-lg border border-border bg-[#07252b] lg:min-h-0">
      <iframe
        ref={iframeRef}
        title="Directed Ocean simulation (vendored)"
        src={src}
        onLoad={onLoad}
        className="absolute inset-0 h-full w-full border-0"
        allow="fullscreen"
      />
    </div>
  )
}