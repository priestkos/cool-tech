import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function HowSchlierenPanel() {
  return (
    <Card data-testid="how-schlieren">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold">How Schlieren works</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs leading-relaxed text-muted-foreground">
        <p>
          Warm air changes density, which bends light rays slightly (refraction). A high-contrast dot
          screen behind the scene lets a camera see those tiny shifts: dots appear to wiggle where
          air is moving. Bright and dark bands in the processed image are not temperature colors;
          they show how much each patch of dots moved compared to a still reference frame.
        </p>
        <p>
          <strong className="font-medium text-foreground">Air</strong> (by{" "}
          <a
            href="https://github.com/CyrisXD/Air"
            className="text-primary underline underline-offset-2"
            rel="noopener noreferrer"
            target="_blank"
          >
            CyrisXD
          </a>
          , MIT) runs a WebGPU compute shader that estimates sub-pixel motion in 4×4 pixel patches
          using least-squares on dot brightness, after compensating for small camera shake. This lab
          pins upstream commit{" "}
          <code className="text-[10px]">ebbaf584</code>.
        </p>
        <p>
          Mock mode replays Air&apos;s built-in simulated heat plume on a synthetic dot field so you
          can explore controls without hardware. Live mode sends real webcam frames through the same
          shader. Processing stays on your device; nothing is uploaded.
        </p>
      </CardContent>
    </Card>
  )
}