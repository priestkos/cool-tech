import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

const LINKS = [
  {
    label: "ExcaliFlow in awesome-llm-apps",
    href: "https://github.com/Shubhamsaboo/awesome-llm-apps/tree/main/advanced_llm_apps/excaliflow",
  },
  {
    label: "Pinned upstream commit fba2c90c",
    href: "https://github.com/Shubhamsaboo/awesome-llm-apps/commit/fba2c90c568b3a61d8080be5cee38ed6908d8779",
  },
  {
    label: "Saboo post (ExcaliFlow)",
    href: "https://x.com/Saboo_Shubham_/status/2127146950957167067",
  },
  {
    label: "Saboo post (diagrams)",
    href: "https://x.com/Saboo_Shubham_/status/2110957935144960331",
  },
] as const

export function AboutPanel() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">About &amp; credits</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs text-muted-foreground">
        <p>
          Independent offline demo lab — not affiliated with Shubham Saboo or the awesome-llm-apps maintainers. The
          renderer is the real ExcaliFlow single-file engine from commit{" "}
          <code className="text-[10px] text-foreground">fba2c90c568b3a61d8080be5cee38ed6908d8779</code> (Apache-2.0).
          Commit <code className="text-[10px] text-foreground">afec4664</code> (Nov 29 MCP App / AI proxy) was
          intentionally unused.
        </p>
        <p>
          Fonts were vendored locally; only CDN / Google Fonts URLs in <code className="text-[10px]">index.html</code>{" "}
          were rewritten. Engine logic, templates, animation loop, tabs, and export buttons are unchanged.
        </p>
        <ul className="list-inside list-disc space-y-1">
          {LINKS.map((link) => (
            <li key={link.href}>
              <a
                href={link.href}
                className="text-primary underline-offset-2 hover:underline"
                target="_blank"
                rel="noreferrer"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
        <p>See README and THIRD_PARTY_LICENSES for hashes, package ages, and font notices.</p>
      </CardContent>
    </Card>
  )
}