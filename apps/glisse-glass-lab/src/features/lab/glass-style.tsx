import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react"

export type GlassStyleId =
  | "regular"
  | "clear"
  | "regular-interactive"
  | "clear-interactive"

export type GlassStyleState = {
  variant: "regular" | "clear"
  interactive: boolean
  tint: string | undefined
}

export const GLASS_STYLE_OPTIONS: {
  id: GlassStyleId
  label: string
  variant: "regular" | "clear"
  interactive: boolean
}[] = [
  { id: "regular", label: "Regular", variant: "regular", interactive: false },
  { id: "clear", label: "Clear", variant: "clear", interactive: false },
  {
    id: "regular-interactive",
    label: "Interactive regular",
    variant: "regular",
    interactive: true,
  },
  {
    id: "clear-interactive",
    label: "Interactive clear",
    variant: "clear",
    interactive: true,
  },
]

type GlassLabContextValue = {
  styleId: GlassStyleId
  setStyleId: (id: GlassStyleId) => void
  glass: GlassStyleState
  tintEnabled: boolean
  setTintEnabled: (on: boolean) => void
}

const GlassLabContext = createContext<GlassLabContextValue | null>(null)

export function GlassLabProvider({ children }: { children: ReactNode }) {
  const [styleId, setStyleId] = useState<GlassStyleId>("regular-interactive")
  const [tintEnabled, setTintEnabled] = useState(false)

  const glass = useMemo((): GlassStyleState => {
    const opt = GLASS_STYLE_OPTIONS.find((o) => o.id === styleId)
    const base = opt ?? GLASS_STYLE_OPTIONS[0]
    return {
      variant: base.variant,
      interactive: base.interactive,
      tint: tintEnabled ? "#5e9eff" : undefined,
    }
  }, [styleId, tintEnabled])

  const value = useMemo(
    () => ({ styleId, setStyleId, glass, tintEnabled, setTintEnabled }),
    [styleId, glass, tintEnabled],
  )

  return (
    <GlassLabContext.Provider value={value}>{children}</GlassLabContext.Provider>
  )
}

export function useGlassLab(): GlassLabContextValue {
  const ctx = useContext(GlassLabContext)
  if (!ctx) throw new Error("useGlassLab must be used within GlassLabProvider")
  return ctx
}