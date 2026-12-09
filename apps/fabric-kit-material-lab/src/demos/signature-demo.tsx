
import * as React from "react";
import { Signature, type SignatureHandle, type SignatureStroke } from "@/components/fabricui/signature";
import { Button } from "@/components/fabricui/button";
import "./signature-demo.css";

// a sample signature ("Mira", with an underline and the i's dot), as a pen
// would draw it: smooth curves through hand-placed points; the line thins
// where the pen moved fast (points far apart) and thickens where it slowed
const LETTERS: [number, number][] = [
  [56, 128], [66, 86], [80, 50], [88, 86], [94, 124], [103, 76], [113, 54], [119, 94], [124, 124],
  [132, 106], [139, 94], [141, 122], [149, 122], [157, 102], [163, 96], [168, 119], [175, 106],
  [184, 99], [192, 117], [201, 103], [212, 99], [216, 121], [224, 118], [236, 102], [243, 121], [262, 118],
];
const UNDERLINE: [number, number][] = [[64, 142], [150, 137], [250, 131], [330, 120]];

function curve(pts: [number, number][], per = 12): SignatureStroke {
  const out: SignatureStroke = [];
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    for (let s = 0; s < per; s++) {
      const t = s / per, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: f(p0[0], p1[0], p2[0], p3[0]), y: f(p0[1], p1[1], p2[1], p3[1]) });
    }
  }
  out.push({ x: pts[pts.length - 1][0], y: pts[pts.length - 1][1] });
  let w = 2.2;
  for (let i = 0; i < out.length; i++) {
    const a = out[Math.max(0, i - 1)], b = out[i];
    const target = 3.1 - Math.min(1, Math.hypot(b.x - a.x, b.y - a.y) / 5) * 2.1;
    w += (target - w) * 0.35;
    b.w = w;
  }
  return out;
}

// (drawn for a 548px pad: moved over to sit in the middle of it)
const at = (s: SignatureStroke): SignatureStroke => s.map(p => ({ ...p, x: p.x + 82, y: p.y + 40 }));
export const SAMPLE: SignatureStroke[] = [curve(LETTERS), curve(UNDERLINE, 18), [{ x: 140, y: 80, w: 2.6 }]].map(at);

export default function SignatureDemo() {
  const sig = React.useRef<SignatureHandle>(null);
  const [signed, setSigned] = React.useState(false);
  const [note, setNote] = React.useState("Pick an eraser and press Erase, or sign it yourself");
  return (
    <div className="demo-sig">
      <Signature
        ref={sig}
        name="Mira Chen"
        caption="Signing for Acme Studio"
        defaultStrokes={SAMPLE}
        onChange={s => { setSigned(s); if (!s) setNote("Sign it yourself, or bring the sample back"); }}
        onSubmit={() => setNote("Signed: you'd get it as a PNG")}
      />
      <div className="demo-sig__under">
        <span className="demo-sig__note">{note}</span>
        <Button variant="soft" size="sm" disabled={signed} onClick={() => { void sig.current?.write(SAMPLE); setNote("Pick an eraser and press Erase, or sign it yourself"); }}>Sign again</Button>
      </div>
    </div>
  );
}
