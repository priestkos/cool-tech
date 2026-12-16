import { useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { fetchJson } from "@/lib/fetch-json"
import { publicUrl } from "@/lib/public-url"

export type ThemeEntry = {
  name: string
  slug: string
  genre: string
  posture: string
  paper: { band: string; L: number; hue: number }
  display: { class: string; face: string }
  accent: { band: string; hue: number }
  keywords: string[]
  material: string
  picture?: string
}

type ThemeIndex = { themes: ThemeEntry[] }

export function ThemeBrowser() {
  const [themes, setThemes] = useState<ThemeEntry[]>([])
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState<string | null>(null)

  useEffect(() => {
    void fetchJson<ThemeIndex>(publicUrl("themes/index.json"))
      .then((data) => {
        setThemes(data.themes)
        setSelected(data.themes[0]?.slug ?? null)
      })
      .catch(() => setThemes([]))
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return themes
    return themes.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.slug.includes(q) ||
        t.keywords.some((k) => k.includes(q)),
    )
  }, [themes, query])

  const active = filtered.find((t) => t.slug === selected) ?? filtered[0]

  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
      <Card>
        <CardHeader>
          <CardTitle>50-theme catalog</CardTitle>
          <input
            className="mt-2 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            placeholder="Search themes"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </CardHeader>
        <CardContent>
          <ul className="grid max-h-[540px] gap-2 overflow-auto sm:grid-cols-2">
            {filtered.map((theme) => (
              <li key={theme.slug}>
                <button
                  type="button"
                  onClick={() => setSelected(theme.slug)}
                  className={`flex w-full items-start gap-3 rounded-md border p-2 text-left text-sm ${selected === theme.slug ? "border-primary bg-primary/10" : "border-border hover:bg-muted/40"}`}
                >
                  <img
                    src={publicUrl(`themes/${theme.slug}.jpg`)}
                    alt=""
                    className="h-12 w-16 rounded object-cover"
                    loading="lazy"
                  />
                  <span>
                    <span className="font-medium">{theme.name}</span>
                    <span className="block text-xs text-muted-foreground">{theme.slug}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      {active ? (
        <Card>
          <CardHeader>
            <CardTitle>{active.name}</CardTitle>
            <ThemeBadges theme={active} />
          </CardHeader>
          <CardContent className="grid gap-3">
            <img
              src={publicUrl(`themes/${active.slug}.jpg`)}
              alt={`${active.name} theme preview`}
              className="w-full rounded-md border border-border"
            />
            <p className="text-sm text-muted-foreground">{active.material}</p>
            <p className="text-xs text-muted-foreground">
              {active.display.class} / {active.display.face} · paper {active.paper.band} · accent{" "}
              {active.accent.band}
            </p>
            <p className="text-xs text-muted-foreground">{active.keywords.slice(0, 8).join(", ")}</p>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}

function ThemeBadges({ theme }: { theme: ThemeEntry }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Badge variant="outline">{theme.genre}</Badge>
      <Badge variant="secondary">{theme.posture}</Badge>
    </div>
  )
}