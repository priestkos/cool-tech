
import * as React from "react";
import { Dropzone, type DropFile, type DropzoneHandle, type UploadFn } from "@/components/fabricui/dropzone";
import { Button } from "@/components/fabricui/button";
import { UploadList } from "@/lib/fabricui/dropzone-engine";
import { Slides, Variant } from "@/components/docs/slides";
import "./dropzone-demo.css";

export const MB = 2 ** 20;
const ICONS = UploadList.ICONS as Record<string, string>;

/**
 * A pretend upload (this page has no server): progress comes in uneven
 * chunks, faster for small files. A file marked failOnce fails part way
 * the first time, so Retry has something to do.
 */
export const fakeUpload: UploadFn = (file, { onProgress, signal }) => {
  const f = file as DropFile & { failOnce?: boolean };
  return new Promise((resolve, reject) => {
    let p = 0;
    const total = 900 + (f.size / MB) * 260;
    const step = () => {
      if (signal.aborted) return reject(new DOMException("aborted", "AbortError"));
      p = Math.min(1, p + (0.05 + Math.random() * 0.12) * (1600 / total));
      if (f.failOnce && p > 0.6) { f.failOnce = false; return reject(new Error("network")); }
      onProgress(p);
      if (p >= 1) return resolve(undefined);
      setTimeout(step, 140 + Math.random() * 180);
    };
    setTimeout(step, 250);
  });
};

type Sample = { kind: string; name: string; mb: number; label: string; fail?: boolean };

/* sample files: each chip can be dragged in (or clicked) and gives a fresh file each time */
function Samples({ zone, files }: { zone: React.RefObject<DropzoneHandle | null>; files: Sample[] }) {
  const chips = React.useRef<(HTMLButtonElement | null)[]>([]);
  React.useEffect(() => {
    const undo = files.map((s, i) => zone.current!.sample(chips.current[i]!, () => ({ name: s.name, size: s.mb * MB, failOnce: !!s.fail })));
    return () => undo.forEach(u => u());
  }, [zone, files]);
  return (
    <div className="dzp-samples">
      <span className="dzp-caption">Drag a sample file in</span>
      <div className="dzp-chips">
        {files.map((s, i) => (
          <button key={s.name} ref={el => { chips.current[i] = el; }} className="fui fui-dropzone chip" type="button" aria-label={`Add ${s.name}`}>
            <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[s.kind] || ICONS.file }} />
            {s.name} <small>{s.label}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

const CLOUD = ["M17.4776 9.01106C17.485 9.01102 17.4925 9.01101 17.5 9.01101C19.9853 9.01101 22 11.0294 22 13.5193C22 15.8398 20.25 17.7508 18 18M17.4776 9.01106C17.4924 8.84606 17.5 8.67896 17.5 8.51009C17.5 5.46695 15.0376 3 12 3C9.12324 3 6.76233 5.21267 6.52042 8.03192M17.4776 9.01106C17.3753 10.1476 16.9286 11.1846 16.2428 12.0165M6.52042 8.03192C3.98398 8.27373 2 10.4139 2 13.0183C2 15.4417 3.71776 17.4632 6 17.9273M6.52042 8.03192C6.67826 8.01687 6.83823 8.00917 7 8.00917C8.12582 8.00917 9.16474 8.38194 10.0005 9.01101", "M12 13L12 21M12 13C11.2998 13 9.99153 14.9943 9.5 15.5M12 13C12.7002 13 14.0085 14.9943 14.5 15.5"];
export const CLIP = ["M9.5 8V14.5C9.5 15.8807 10.6193 17 12 17C13.3807 17 14.5 15.8807 14.5 14.5V6.5C14.5 4.01472 12.4853 2 10 2C7.51472 2 5.5 4.01472 5.5 6.5V15.5C5.5 19.0899 8.41015 22 12 22C15.5899 22 18.5 19.0899 18.5 15.5V6"];
export const Svg = ({ d }: { d: string[] }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{d.map(p => <path key={p} d={p} />)}</svg>;

const FILES: Sample[] = [
  { kind: "image", name: "Moodboard.png", mb: 3.2, label: "3.2 MB" },
  { kind: "pdf", name: "Pitch deck.pdf", mb: 8.6, label: "8.6 MB", fail: true },
  { kind: "video", name: "Raw footage.mov", mb: 48, label: "48 MB" },
];
const ONE: Sample[] = [
  { kind: "pdf", name: "Acme Studio contract.pdf", mb: 2.4, label: "2.4 MB" },
  { kind: "file", name: "Contract notes.docx", mb: 0.3, label: "300 KB" },
];

/* ---------- 1. Files ---------- */
function Files() {
  const zone = React.useRef<DropzoneHandle>(null);
  const [n, setN] = React.useState(0);
  const [label, setLabel] = React.useState("");
  return (
    <div className="fui demo-dropzone dzp-screen">
      <Dropzone
        ref={zone}
        className="dzp-frame"
        data-has={n > 0 ? "" : undefined}
        label="Upload files: drop them here, or press Enter to browse"
        icon={<Svg d={CLOUD} />}
        title={<>Drop files here or <u>browse</u></>}
        hint="Images, PDFs and ZIPs, up to 20 MB each"
        upload={fakeUpload}
        maxSize={20 * MB}
        onCountChange={c => { setN(c); if (c) setLabel(`${c} file${c === 1 ? "" : "s"}`); }}
      >
        <div className="dzp-bar" inert={n === 0}><div className="dzp-bar__in"><span className="dzp-count" aria-live="polite">{label}</span><Button variant="ghost" size="sm" onClick={() => zone.current?.clear()}>Clear all</Button></div></div>
      </Dropzone>
      <Samples zone={zone} files={FILES} />
    </div>
  );
}

/* ---------- 2. One file, in a form ---------- */
function Single() {
  const zone = React.useRef<DropzoneHandle>(null);
  const [has, setHas] = React.useState(false);
  return (
    <div className="fui demo-dropzone dzp-screen">
      <div className="dzp-card">
        <div className="dzp-head">
          <h2 className="dzp-title">Send for signature</h2>
          <p className="dzp-sub">Attach the contract and we&apos;ll send it to Acme Studio.</p>
        </div>
        <div className="dzp-field" data-has={has ? "" : undefined}>
          {/* the drop area folds away for the file: the file comes in just after the dip,
              and the drop area (cloth and all) fades out under it */}
          <Dropzone
            ref={zone}
            compact
            label="Attach the contract, a PDF: drop it here, or press Enter to browse"
            icon={<Svg d={CLIP} />}
            title={<>Drop a PDF or <u>browse</u></>}
            hint="One file, up to 10 MB"
            upload={fakeUpload}
            maxSize={10 * MB}
            accept={[".pdf"]}
            single
            handoff={260}
            settle={0.9}
            onCountChange={c => setHas(c > 0)}
          />
        </div>
      </div>
      <Samples zone={zone} files={ONE} />
    </div>
  );
}

// the same two screens as the original Dropzone page
export default function DropzoneDemo() {
  return (
    <div className="contents">
      <div className="demo-dropzone-room" aria-hidden="true" />
      <Slides labels={["Files", "Single file"]}>
        <Variant label="Files"><Files /></Variant>
        <Variant label="Single file"><Single /></Variant>
      </Slides>
    </div>
  );
}
