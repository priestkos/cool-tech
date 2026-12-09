import { bytesToArrayBuffer } from "@/lib/bytes"

interface FormaPreviewProps {
  png: Uint8Array | null
}

export function FormaPreview({ png }: FormaPreviewProps) {
  if (!png || png.byteLength === 0) {
    return (
      <div className="flex h-full min-h-[160px] items-center justify-center rounded-lg border border-dashed bg-muted/30 text-xs text-muted-foreground">
        Forma 4-view CPU preview appears after eval
      </div>
    )
  }

  const url = URL.createObjectURL(new Blob([bytesToArrayBuffer(png)], { type: "image/png" }))

  return (
    <img
      src={url}
      alt="Forma four-view studio render"
      className="h-full w-full rounded-lg border bg-card object-contain"
      onLoad={() => URL.revokeObjectURL(url)}
    />
  )
}