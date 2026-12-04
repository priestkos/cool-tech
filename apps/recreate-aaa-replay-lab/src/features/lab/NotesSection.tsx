import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function NotesSection() {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Notes from upstream README</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2 text-sm text-muted-foreground">
        <p>
          Recreate-AAA turns a gameplay recording into a playable browser game and replays it with the same controller inputs beside the original until physics and visuals match.
        </p>
        <p>
          <strong className="text-foreground">Gaussian splat reconstruction</strong> is GPU-heavy and optional in the real pipeline. This static lab mocks splat and Tripo generation offline with no API keys.
        </p>
        <p>
          Upstream is a <strong className="text-foreground">non-commercial research project</strong>; only the agent workflow is open source (Apache-2.0). This demo uses original synthetic fixtures only.
        </p>
      </CardContent>
    </Card>
  )
}