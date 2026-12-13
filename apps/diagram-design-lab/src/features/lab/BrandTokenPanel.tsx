import { Label } from "@/components/ui/label"
import type { BrandTokens } from "@/lib/brand-tokens"
import type { DiagramLabApi } from "@/features/lab/useDiagramLab"

const FIELDS: { key: keyof BrandTokens; label: string; type?: string }[] = [
  { key: "paper", label: "paper", type: "color" },
  { key: "paper2", label: "paper-2", type: "color" },
  { key: "ink", label: "ink", type: "color" },
  { key: "muted", label: "muted", type: "color" },
  { key: "accent", label: "accent", type: "color" },
  { key: "link", label: "link", type: "color" },
  { key: "fontSans", label: "font sans" },
  { key: "fontSerif", label: "font serif" },
  { key: "fontMono", label: "font mono" },
]

export function BrandTokenPanel({ api }: { api: DiagramLabApi }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium">Brand tokens</p>
        <select
          className="h-7 rounded-md border border-input bg-background px-2 text-xs"
          value={api.skin}
          onChange={(e) => api.applySkin(e.target.value as "light" | "dark")}
          aria-label="Token skin preset"
        >
          <option value="light">Light preset</option>
          <option value="dark">Dark preset</option>
        </select>
      </div>
      <p className="text-[10px] text-muted-foreground">
        Maps Diagram Design semantic roles to each diagram&apos;s CSS variables (see upstream{" "}
        <code className="text-[9px]">style-guide.md</code>). System fonts only — no runtime network.
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <div key={f.key} className="space-y-1">
            <Label htmlFor={`token-${f.key}`}>{f.label}</Label>
            <input
              id={`token-${f.key}`}
              type={f.type ?? "text"}
              className="h-7 w-full rounded-md border border-input bg-background px-2 text-xs"
              value={api.tokens[f.key]}
              onChange={(e) =>
                api.setTokens({ ...api.tokens, [f.key]: e.target.value })
              }
            />
          </div>
        ))}
      </div>
    </div>
  )
}