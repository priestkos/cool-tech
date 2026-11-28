import type { ReactNode } from "react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import type { InkworksSheetBridge } from "@/lib/inkworks-bridge"
import { phaseForFocusedUnit } from "@/lib/phase-info"

type Props = {
  sheet: InkworksSheetBridge | null
}

function firingOrderLine(offsets: number[] | undefined, cycle: number) {
  if (!offsets?.length) return null
  const order = offsets
    .map((o, i) => ({ i: i + 1, o }))
    .sort((a, b) => a.o - b.o)
    .map((x) => `Cyl ${x.i} @ ${x.o}°`)
  return `Firing offsets (cycle ${cycle}°): ${order.join(" · ")}`
}

export function PhaseInfoPanel({ sheet }: Props) {
  if (!sheet) {
    return (
      <Card className="h-full border-dashed">
        <CardHeader>
          <CardTitle>Phase callout</CardTitle>
          <CardDescription>Waiting for the Inkworks sheet to finish loading…</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const { mech, state } = sheet
  const { phase, index, phi } = phaseForFocusedUnit(mech, state.theta, state.focus, {
    mech: state.mech as Record<string, unknown>,
  })
  const tb = mech.meta.titleBlock

  return (
    <Card className="flex h-full flex-col overflow-hidden shadow-lg">
      <CardHeader className="gap-2 border-b pb-4">
        <MotionBadge color={phase.color}>{phase.nick}</MotionBadge>
        <CardTitle className="text-lg leading-snug">{phase.name}</CardTitle>
        <CardDescription className="text-sm leading-relaxed">{phase.text}</CardDescription>
      </CardHeader>
      <ScrollArea className="flex-1">
        <CardContent className="space-y-4 pt-4 text-sm">
          <section aria-labelledby="phase-status">
            <h3 id="phase-status" className="mb-1 font-medium">
              Live status
            </h3>
            <ul className="text-muted-foreground space-y-1">
              <li>
                Unit {state.focus + 1} · phase {index + 1}/{mech.phases.length} · φ {phi.toFixed(1)}°
              </li>
              <li>{state.playing ? "Running" : "Paused"} · slow {state.slow === 1 ? "1×" : `1/${state.slow}`}</li>
            </ul>
          </section>
          <Separator />
          <section aria-labelledby="title-block">
            <h3 id="title-block" className="mb-1 font-medium">
              Title block
            </h3>
            <p className="text-muted-foreground">
              {tb.title} — {tb.dwg}
              {tb.scale ? ` · ${tb.scale}` : ""}
            </p>
            {mech.meta.fig && mech.meta.caption ? (
              <p className="text-muted-foreground mt-1">
                {mech.meta.fig}: {mech.meta.caption}
              </p>
            ) : null}
          </section>
          <Separator />
          <section aria-labelledby="firing-order">
            <h3 id="firing-order" className="mb-1 font-medium">
              Instances
            </h3>
            <p className="text-muted-foreground leading-relaxed">
              {firingOrderLine(mech.instances.offset, mech.cycle) ??
                `${mech.instances.count} unit${mech.instances.count > 1 ? "s" : ""}`}
            </p>
          </section>
          <Separator />
          <section aria-labelledby="about-inkworks">
            <h3 id="about-inkworks" className="mb-1 font-medium">
              About
            </h3>
            <p className="text-muted-foreground leading-relaxed">
              Independent lab build around{" "}
              <a
                href="https://github.com/Moh4696/inkworks-skill"
                className="text-primary underline-offset-2 hover:underline"
                target="_blank"
                rel="noreferrer"
              >
                Inkworks
              </a>{" "}
              (MIT). Not affiliated with exploraX. Launch:{" "}
              <a
                href="https://x.com/exploraX_/status/2125594425560863113"
                className="text-primary underline-offset-2 hover:underline"
                target="_blank"
                rel="noreferrer"
              >
                exploraX on X
              </a>
              .
            </p>
          </section>
        </CardContent>
      </ScrollArea>
    </Card>
  )
}

function MotionBadge({ color, children }: { color: string; children: ReactNode }) {
  return (
    <Badge
      variant="outline"
      className="w-fit border-2 px-3 py-1 text-sm font-semibold tracking-wide"
      style={{ borderColor: color, color }}
    >
      {children}
    </Badge>
  )
}