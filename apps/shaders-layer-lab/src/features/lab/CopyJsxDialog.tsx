import { Copy, Check } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"

type CopyJsxDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  jsx: string
}

export function CopyJsxDialog({ open, onOpenChange, jsx }: CopyJsxDialogProps) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    await navigator.clipboard.writeText(jsx)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-hidden">
        <DialogHeader>
          <DialogTitle>Copy the JSX</DialogTitle>
          <DialogDescription>
            Real markup from <code className="text-xs">shaders/react/codegen</code> for the current
            enabled stack.
          </DialogDescription>
        </DialogHeader>
        <Textarea readOnly value={jsx} className="min-h-[280px] font-mono text-xs" />
        <Button type="button" onClick={() => void copy()} className="gap-2 self-end">
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copied ? "Copied" : "Copy to clipboard"}
        </Button>
      </DialogContent>
    </Dialog>
  )
}