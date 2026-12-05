import { cn } from "@/lib/utils"

function Separator({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("h-px bg-border", className)} {...props} />
}

export { Separator }