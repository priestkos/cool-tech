
import * as React from "react";
import { Drawer } from "@/components/fabricui/drawer";
import { Avatar } from "@/components/fabricui/avatar";
import { Button } from "@/components/fabricui/button";
import { Dither } from "@/lib/fabricui/dither";
import "./drawer-demo.css";

/* the post's picture: a small landscape in the library's dither */
function cover(el: HTMLElement) {
  const BAYER = Dither.T4;
  const { width: w, height: h } = el.getBoundingClientRect();
  const dpr = Math.max(1, devicePixelRatio || 1), cell = 2.5;
  const cv = document.createElement("canvas");
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const g = cv.getContext("2d")!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = "#e0e0e0"; g.globalAlpha = 0.5;
  for (let y = 0; y < h / cell; y++) for (let x = 0; x < w / cell; x++) {
    const u = (x + 0.5) * cell / w, v = (y + 0.5) * cell / h;
    const sun = Math.exp(-(((u - 0.3) * w / h) ** 2 + (v - 0.36) ** 2) / 0.025);
    let f = 0.03 + 0.2 * v + 0.9 * sun;
    const far = 0.6 + 0.07 * Math.sin(u * 6 + 1.2) + 0.03 * Math.sin(u * 15);
    const near = 0.78 + 0.06 * Math.sin(u * 3.4 + 0.4);
    if (v > far) f = 0.32 + 0.25 * (v - far);
    if (v > near) f = 0.58 + 0.4 * (v - near);
    if (f > BAYER[(y % 4) * 4 + (x % 4)]) g.fillRect(x * cell + 0.35, y * cell + 0.35, cell - 0.7, cell - 0.7);
  }
  const img = new Image(); img.alt = ""; img.src = cv.toDataURL(); el.replaceChildren(img);
}

const Svg = ({ d }: { d: string[] }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{d.map(p => <path key={p} d={p} />)}</svg>;
const SHARE = ["M21 6.5C21 8.15685 19.6569 9.5 18 9.5C16.3431 9.5 15 8.15685 15 6.5C15 4.84315 16.3431 3.5 18 3.5C19.6569 3.5 21 4.84315 21 6.5Z", "M9 12C9 13.6569 7.65685 15 6 15C4.34315 15 3 13.6569 3 12C3 10.3431 4.34315 9 6 9C7.65685 9 9 10.3431 9 12Z", "M21 17.5C21 19.1569 19.6569 20.5 18 20.5C16.3431 20.5 15 19.1569 15 17.5C15 15.8431 16.3431 14.5 18 14.5C19.6569 14.5 21 15.8431 21 17.5Z", "M8.72852 10.7495L15.2285 7.75M8.72852 13.25L15.2285 16.2495"];
const LINK = ["M9.14339 10.691L9.35031 10.4841C11.329 8.50532 14.5372 8.50532 16.5159 10.4841C18.4947 12.4628 18.4947 15.671 16.5159 17.6497L13.6497 20.5159C11.671 22.4947 8.46279 22.4947 6.48405 20.5159C4.50532 18.5372 4.50532 15.329 6.48405 13.3503L6.9484 12.886", "M17.0516 11.114L17.5159 10.6497C19.4947 8.67095 19.4947 5.46279 17.5159 3.48405C15.5372 1.50532 12.329 1.50532 10.3503 3.48405L7.48405 6.35031C5.50532 8.32904 5.50532 11.5372 7.48405 13.5159C9.46279 15.4947 12.671 15.4947 14.6497 13.5159L14.8566 13.309"];
const SAVE = ["M16.9504 12.1817C17.1981 12.814 16.5076 13.5726 15.1267 15.0899C13.6702 16.6902 12.9201 17.4904 12 17.5C11.0799 17.4904 10.3298 16.6902 8.87331 15.0899C7.49239 13.5726 6.80193 12.814 7.04964 12.1817C7.05868 12.1586 7.06851 12.1359 7.0791 12.1135C7.34928 11.542 8.24477 11.5029 10 11.5002V4.99998C10 4.53501 10 4.30253 10.0511 4.11179C10.1898 3.59414 10.5941 3.1898 11.1118 3.05111C11.3025 3 11.535 3 12 3C12.4649 3 12.6974 3 12.8882 3.05111C13.4058 3.1898 13.8102 3.59414 13.9489 4.11179C14 4.30253 14 4.53501 14 4.99998V11.5002C15.7552 11.5029 16.6507 11.542 16.9209 12.1135C16.9315 12.1359 16.9413 12.1586 16.9504 12.1817Z", "M5.00006 21H19.0001"];
const MAIL = ["M2 6L8.91302 9.91697C11.4616 11.361 12.5384 11.361 15.087 9.91697L22 6", "M2.01577 13.4756C2.08114 16.5412 2.11383 18.0739 3.24496 19.2094C4.37608 20.3448 5.95033 20.3843 9.09883 20.4634C11.0393 20.5122 12.9607 20.5122 14.9012 20.4634C18.0497 20.3843 19.6239 20.3448 20.7551 19.2094C21.8862 18.0739 21.9189 16.5412 21.9842 13.4756C22.0053 12.4899 22.0053 11.5101 21.9842 10.5244C21.9189 7.45886 21.8862 5.92609 20.7551 4.79066C19.6239 3.65523 18.0497 3.61568 14.9012 3.53657C12.9607 3.48781 11.0393 3.48781 9.09882 3.53656C5.95033 3.61566 4.37608 3.65521 3.24495 4.79065C2.11382 5.92608 2.08114 7.45885 2.01576 10.5244C1.99474 11.5101 1.99475 12.4899 2.01577 13.4756Z"];
const PEOPLE = ["Mira Chen", "Jon Park", "Ada Lee", "Sam Rivera", "Noah Kim"];

// the same Share drawer as the original Drawer page
export default function DrawerDemo() {
  const img = React.useRef<HTMLDivElement>(null);
  const [open, setOpen] = React.useState(false);
  const [note, setNote] = React.useState("Send to");
  const t = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useLayoutEffect(() => { cover(img.current!); }, []);
  React.useEffect(() => () => clearTimeout(t.current), []);
  const done = (text: string) => { setNote(text); clearTimeout(t.current); t.current = setTimeout(() => setOpen(false), 500); };
  return (
    <div className="contents">
      <div className="demo-drawer-room" aria-hidden="true" />
      <div className="fui demo-drawer">
        <div className="dr-screen">
          <article className="post">
            <div ref={img} className="post__img" />
            <div className="post__row">
              <div><h2 className="post__title">Three effects, and only three</h2><p className="post__meta">Ada Lee · 4 min read</p></div>
              <Button variant="primary" onClick={() => { setNote("Send to"); setOpen(true); }}><Svg d={SHARE} />Share</Button>
            </div>
          </article>
          <Drawer label="Share" open={open} onOpenChange={o => { setOpen(o); if (!o) setNote("Send to"); }}>
            <div className="dr-head"><span className="dr-title">Share</span><span className="dr-sub" aria-live="polite">{note}</span></div>
            <div className="dr-people">
              {PEOPLE.map(n => <button key={n} className="dr-person" type="button" onClick={() => done(`Sent to ${n.split(" ")[0]}`)}><Avatar name={n} weave decorative />{n.split(" ")[0]}</button>)}
            </div>
            <div className="dr-actions">
              <button className="dr-row" type="button" onClick={() => done("Link copied")}><Svg d={LINK} />Copy link</button>
              <button className="dr-row" type="button"><Svg d={SAVE} />Save to files</button>
              <button className="dr-row" type="button"><Svg d={MAIL} />Send by email</button>
            </div>
          </Drawer>
        </div>
      </div>
    </div>
  );
}
