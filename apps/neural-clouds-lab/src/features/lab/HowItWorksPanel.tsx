import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function HowItWorksPanel() {
  return (
    <Card data-testid="how-it-works">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold">How it works</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs leading-relaxed text-muted-foreground">
        <p>
          The flight ray-marches a precomputed cumulus volume in WebGL&nbsp;2. Direct lighting integrates the
          first sunlight bounce along each ray. A tiny neural network (about 194 weights) predicts light from
          higher-order scattering using probes and filtered transmittance fields trained on Monte Carlo paths
          through this cloud.
        </p>
        <p>
          Drag the <strong className="font-medium text-foreground">lighting split</strong> to compare direct-only
          shadows with the learned multiple-scattering solution. The tour automatically wipes between them during
          the scatter shot (~12&nbsp;s). Sun presets jump to camera times where the upstream demo stages distinct
          sun angles.
        </p>
        <p>
          Upstream project by{" "}
          <a
            href="https://github.com/kylemcdonald/neural-clouds"
            className="text-primary underline underline-offset-2"
            rel="noopener noreferrer"
            target="_blank"
          >
            Kyle McDonald
          </a>{" "}
          (MIT). Lab build pins commit{" "}
          <code className="text-[10px]">d330d018</code>.
        </p>
      </CardContent>
    </Card>
  )
}