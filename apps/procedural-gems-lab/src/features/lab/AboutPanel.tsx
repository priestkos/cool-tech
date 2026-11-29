import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { VERSION } from "procedural-gems"

export function AboutPanel() {
  return (
    <Card className="border-border/80">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">About & credits</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs text-muted-foreground">
        <p>
          Independent demo of{" "}
          <a
            href="https://www.npmjs.com/package/procedural-gems/v/0.2.0"
            className="text-primary underline underline-offset-2"
            rel="noopener noreferrer"
            target="_blank"
          >
            procedural-gems@0.2.0
          </a>{" "}
          (library version {VERSION}). Not affiliated with ZyFou or the official site. We intentionally
          did not use <code className="text-[10px]">0.0.0-stage</code>,{" "}
          <code className="text-[10px]">0.1.0</code>, or current upstream{" "}
          <code className="text-[10px]">main</code>.
        </p>
        <ul className="list-inside list-disc space-y-1">
          <li>
            <a
              href="https://github.com/ZyFou/ProceduralGems"
              className="text-primary underline underline-offset-2"
              rel="noopener noreferrer"
              target="_blank"
            >
              Source (MIT)
            </a>
          </li>
          <li>
            <a
              href="https://gems.zyfod.dev"
              className="text-primary underline underline-offset-2"
              rel="noopener noreferrer"
              target="_blank"
            >
              Live playground
            </a>
          </li>
          <li>
            <a
              href="https://github.com/ZyFou/ProceduralGems/releases/tag/v0.2.0"
              className="text-primary underline underline-offset-2"
              rel="noopener noreferrer"
              target="_blank"
            >
              Release v0.2.0
            </a>{" "}
            · commit <code className="text-[10px]">b807b933</code>
          </li>
          <li>
            <a
              href="https://x.com/zy_fou/status/2126043200171512184"
              className="text-primary underline underline-offset-2"
              rel="noopener noreferrer"
              target="_blank"
            >
              Announcement post
            </a>
          </li>
        </ul>
        <p>
          Ray-traced refraction uses WebGL2 only. See{" "}
          <code className="text-[10px]">THIRD_PARTY_LICENSES.md</code> for MIT notices.
        </p>
      </CardContent>
    </Card>
  )
}