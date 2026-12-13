
import * as React from "react";
import { Gradient, GRADIENT_COLORS, type GradientColorName, type GradientVariant } from "@/components/fabricui/gradient";
import { Segmented } from "@/components/fabricui/tabs";
import { Slides } from "@/components/docs/slides";
import "./gradient-demo.css";

const DITHER = [
  { value: "0", label: "Smooth" },
  { value: "0.35", label: "Grain" },
  { value: "1", label: "Dots" },
];

const NAMES: Record<GradientColorName, string> = { blue: "Blue", violet: "Violet", rose: "Rose", ember: "Ember", mint: "Mint", mono: "Mono" };
// the colour switch: a swatch of each (its mid and light colours), named for screen readers
const COLOURS = (Object.keys(GRADIENT_COLORS) as GradientColorName[]).map(c => ({
  value: c,
  label: (
    <>
      <span className="demo-grad__swatch" style={{ background: `linear-gradient(135deg, ${GRADIENT_COLORS[c][1]}, ${GRADIENT_COLORS[c][2]})` }} aria-hidden="true" />
      <span className="demo-grad__name">{NAMES[c]}</span>
    </>
  ),
}));
// beam's switch has one more: prism, its edges splitting the light into a spectrum
const PRISM = {
  value: "prism",
  label: (
    <>
      <span className="demo-grad__swatch" style={{ background: "conic-gradient(from 200deg, #ff4d6d, #ffb347, #f7f052, #4be08a, #3fb8ff, #8a5cff, #ff4d6d)" }} aria-hidden="true" />
      <span className="demo-grad__name">Prism</span>
    </>
  ),
};

// mesh has its own palettes, five colours each, drifting as five pools
const MESH: Record<string, { name: string; colors: string[] }> = {
  flare: { name: "Flare", colors: ["#1a0848", "#4a34f0", "#e8f6ff", "#ff5a1f", "#d0145a"] },
  dusk: { name: "Dusk", colors: ["#13126e", "#6b4ee6", "#fdf6ee", "#ee93b0", "#3a0f30"] },
  lime: { name: "Lime", colors: ["#06281c", "#1f8a55", "#f6fbe8", "#dff27a", "#a6e6d8"] },
  sorbet: { name: "Sorbet", colors: ["#3b1450", "#b9a4ff", "#fff1e2", "#ffb38a", "#a8f0d8"] },
  lagoon: { name: "Lagoon", colors: ["#03303a", "#19c3c9", "#ffe8c7", "#ff7a66", "#26306e"] },
};
const MESH_SWATCHES = Object.entries(MESH).map(([value, { name, colors: c }]) => ({
  value,
  label: (
    <>
      <span className="demo-grad__swatch" style={{ background: `conic-gradient(from 210deg, ${c[1]}, ${c[3]}, ${c[2]}, ${c[4]}, ${c[1]})` }} aria-hidden="true" />
      <span className="demo-grad__name">{name}</span>
    </>
  ),
}));

/** One look, filling the canvas, with its colours and dither to step through on glass switches; the pointer stirs it. `locked`: its dither is fixed, no switch. `prism`: a Prism swatch joins the colours. `mesh`: mesh's own palettes in place of the colours. Children sit centred on it. */
function Look({ variant, dither: first, locked = false, prism = false, mesh = false, children }: { variant: GradientVariant; dither: string; locked?: boolean; prism?: boolean; mesh?: boolean; children?: React.ReactNode }) {
  const [dither, setDither] = React.useState(first);
  const [colour, setColour] = React.useState<string>(mesh ? "flare" : "blue");
  return (
    <Gradient variant={variant} dither={Number(dither)} prism={colour === "prism"} colors={mesh ? MESH[colour].colors : colour === "blue" || colour === "prism" ? undefined : GRADIENT_COLORS[colour as GradientColorName]} className="demo-grad">
      {children}
      <Segmented className="demo-grad__tabs demo-grad__tabs--colours" options={mesh ? MESH_SWATCHES : prism ? [...COLOURS, PRISM] : COLOURS} value={colour} onValueChange={setColour} aria-label="Colour" />
      {!locked && <Segmented className="demo-grad__tabs" options={DITHER} value={dither} onValueChange={setDither} aria-label="Dither" />}
    </Gradient>
  );
}

export default function GradientDemo() {
  return (
    <Slides labels={["Silk", "Glass", "Fluted", "Weave", "Beam", "Thermal", "Mesh"]}>
      {[<Look key="silk" variant="silk" dither="0" />, <Look key="glass" variant="glass" dither="0.35" />, <Look key="fluted" variant="fluted" dither="0" />, <Look key="weave" variant="weave" dither="0" />, <Look key="beam" variant="beam" dither="0" locked prism />, <Look key="thermal" variant="thermal" dither="0" />, <Look key="mesh" variant="mesh" dither="0" mesh />]}
    </Slides>
  );
}
