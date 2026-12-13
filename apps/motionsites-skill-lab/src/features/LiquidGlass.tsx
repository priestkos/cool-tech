import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

type LiquidGlassProps = {
  children: ReactNode
  className?: string
  strong?: boolean
}

/** Gradient hairline rim from surfaces-and-buttons.md §1 */
export function LiquidGlass({ children, className, strong }: LiquidGlassProps) {
  return (
    <div
      className={cn(
        "liquid-glass relative overflow-hidden border-none",
        strong && "liquid-glass--strong",
        className,
      )}
    >
      {children}
    </div>
  )
}