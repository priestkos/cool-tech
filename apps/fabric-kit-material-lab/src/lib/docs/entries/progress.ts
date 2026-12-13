import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "progress",
  title: "Progress",
  group: "Display",
  description: "How far along something is, with a dithered edge on the fill.",
  files: ["components/fabricui/progress.tsx", "components/fabricui/progress.css", "lib/fabricui/progress-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/dither.js"],
  usage: `import { Progress, ProgressRing, ProgressSteps } from "@/components/fabricui/progress";

export function Upload({ percent, done }: { percent: number; done: boolean }) {
  return <Progress aria-label="Uploading brand-assets.zip" value={percent} state={done ? "done" : undefined} />;
}

export function Export({ known, percent }: { known: boolean; percent: number }) {
  return <Progress aria-label="Export" indeterminate={!known} value={percent} />;
}

export function Sync({ percent }: { percent: number }) {
  return (
    <ProgressRing aria-label="Syncing" value={percent} size={104}>
      <b>{Math.round(percent)}%</b>
    </ProgressRing>
  );
}

export function Setup({ step }: { step: number }) {
  return <ProgressSteps aria-label="Workspace setup" steps={4} value={step} />;
}`,
  props: [
    { name: "value", type: "number", default: "0", description: "0–100 (ProgressSteps: how many steps are done). It glides there on a spring that never runs past the truth." },
    { name: "indeterminate", type: "boolean", default: "false", description: "Not known yet: a dithered band sweeps along the track. Turn it off and the band hands over to the fill." },
    { name: "state", type: '"done" | "paused"', description: "done turns the fill green; paused greys it. The colour blends over." },
    { name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: "Progress: 4, 6 or 8px tall. ProgressRing: a number, its width in px (72 by default)." },
    { name: "steps", type: "number", description: "ProgressSteps: how many segments." },
    { name: "ref", type: "{ set(value, { instant }), indeterminate(on) }", description: "Set it from code; instant jumps without the glide (to reset to 0, say)." },
    { name: "ProgressRing", type: "component", description: "The same, round. Its children sit in the middle." },
    { name: "ProgressSteps", type: "component", description: "One segment per step: done ones fill; the one you're on is half-lit in dots." },
  ],
};

export default entry;
