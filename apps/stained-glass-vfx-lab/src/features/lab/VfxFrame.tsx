import type { RefObject } from "react"

type Props = {
  iframeRef: RefObject<HTMLIFrameElement | null>
  src: string
  onLoad: () => void
}

export function VfxFrame({ iframeRef, src, onLoad }: Props) {
  return (
    <div className="relative min-h-[280px] flex-1 overflow-hidden rounded-lg border border-border bg-[#04070f] sm:min-h-[360px] lg:min-h-0">
      <iframe
        ref={iframeRef}
        title="Stained Glass Game VFX (vendored upstream)"
        src={src}
        onLoad={onLoad}
        className="absolute inset-0 h-full w-full border-0"
        allow="fullscreen"
      />
    </div>
  )
}