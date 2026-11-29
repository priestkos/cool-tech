import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function AboutPanel() {
  return (
    <Card id="about">
      <CardHeader>
        <CardTitle className="text-base">About &amp; credits</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm text-muted-foreground">
        <p>
          Independent demo lab for the real{" "}
          <a
            className="text-primary underline underline-offset-2 focus-visible:outline-2"
            href="https://github.com/Microck/openvector"
          >
            OpenVector
          </a>{" "}
          v0.1.6 browser editor (tag{" "}
          <code className="text-foreground">6c8bd169</code>). Not an official Microck product.
        </p>
        <ul className="list-inside list-disc space-y-1">
          <li>
            Engine: MIT —{" "}
            <a className="text-primary underline" href="https://openvector.app/">
              openvector.app
            </a>
          </li>
          <li>
            npm pin (tests only):{" "}
            <a className="text-primary underline" href="https://www.npmjs.com/package/openvector/v/0.1.6">
              openvector@0.1.6
            </a>
          </li>
          <li>
            Release:{" "}
            <a
              className="text-primary underline"
              href="https://github.com/Microck/openvector/releases/tag/v0.1.6"
            >
              v0.1.6
            </a>
          </li>
          <li>Baselines: @visioncortex/vtracer@1.0.0-alpha.4, imagetracerjs@1.2.6</li>
          <li>Cloudflare Insights beacon removed from vendored editor HTML.</li>
        </ul>
      </CardContent>
    </Card>
  )
}