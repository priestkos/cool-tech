
import * as React from "react";
import { mount } from "@/lib/fabricui/mount";
import { SignatureEngine } from "@/lib/fabricui/signature-engine";
import { Button } from "@/components/fabricui/button";
import { Avatar } from "@/components/fabricui/avatar";
import { Select } from "@/components/fabricui/select";
import "./signature.css";

const useIsoLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

export type SignatureEffect = "dust" | "wipe" | "dither" | "melt" | "rewind";
/** A stroke: the points the pen passed, in px from the pad's top left (w, the line's width there). */
export type SignatureStroke = { x: number; y: number; w?: number }[];

// the erasers, as the effect picker lists them
const EFFECTS: Record<SignatureEffect, string> = { dust: "Dust", wipe: "Wipe", dither: "Dither", melt: "Melt", rewind: "Rewind" };

export type SignatureHandle = {
  /** Erase it with an effect; resolves once it's gone. */
  erase(effect?: SignatureEffect): Promise<void>;
  /** Draw strokes in, as if being signed. */
  write(strokes: SignatureStroke[]): Promise<void>;
  /** The ink, as a PNG (transparent around it). */
  toDataURL(type?: string): string;
  readonly isEmpty: boolean;
};

export type SignatureProps = Omit<React.HTMLAttributes<HTMLDivElement>, "onChange" | "onSubmit" | "children"> & {
  /** The pad's label. Default "Sign here". */
  label?: string;
  /** Who's signing: shown in the footer with their avatar. */
  name?: string;
  /** A line under the name. */
  caption?: string;
  /** The submit button. Default "Continue". */
  submitLabel?: string;
  /** Which erasers the effect picker offers, in order. Default all five. */
  effects?: SignatureEffect[];
  /** The eraser picked at first. Default the first of effects. */
  defaultEffect?: SignatureEffect;
  /** Strokes it starts with (drawn in as it appears). */
  defaultStrokes?: SignatureStroke[];
  /** Called as it gains a signature (true) or is erased (false). */
  onChange?: (signed: boolean) => void;
  /** Called with the signature as a PNG when the submit button is pressed. */
  onSubmit?: (png: string) => void;
};

/**
 * Signature. A pad to sign on: the line thins as the pen speeds up and
 * thickens as it slows, like ink from a nib. Pick an eraser (dust, a cloth
 * wipe, a dither dissolve, a goo melt, or rewinding it stroke by stroke) and
 * Erase clears it that way; the submit button hands you a PNG. Built from the
 * library's Button, Avatar and Select.
 */
export const Signature = React.forwardRef<SignatureHandle, SignatureProps>(function Signature(
  { label = "Sign here", name, caption, submitLabel = "Continue", effects = ["dust", "wipe", "dither", "melt", "rewind"], defaultEffect, defaultStrokes, onChange, onSubmit, className, ...props },
  ref,
) {
  const root = React.useRef<HTMLDivElement>(null);
  const engine = React.useRef<SignatureEngine | null>(null);
  const [signed, setSigned] = React.useState(false);
  const [erasing, setErasing] = React.useState(false);
  const [effect, setEffect] = React.useState<SignatureEffect>(defaultEffect ?? effects[0] ?? "dust");
  const cbs = React.useRef({ onChange });
  useIsoLayoutEffect(() => { cbs.current = { onChange }; });
  const first = React.useRef(defaultStrokes);

  useIsoLayoutEffect(() => {
    const m = mount(() => new SignatureEngine(root.current!, {
      onChange: (s: boolean) => { setSigned(s); cbs.current.onChange?.(s); },
    }));
    engine.current = m.instance;
    if (first.current?.length) m.instance.write(first.current);
    return () => { engine.current = null; m.dispose(); };
  }, []);

  const erase = async (e: SignatureEffect) => {
    if (!engine.current) return;
    setErasing(true);
    await engine.current.erase(e);
    setErasing(false);
  };

  React.useImperativeHandle(ref, () => ({
    erase: e => erase(e ?? "dust"),
    write: strokes => engine.current?.write(strokes) ?? Promise.resolve(),
    toDataURL: type => engine.current?.toDataURL(type) ?? "",
    get isEmpty() { return engine.current?.isEmpty ?? true; },
  }), []);

  return (
    <div ref={root} className={["fui fui-signature sig", className].filter(Boolean).join(" ")} {...props}>
      <div className="sig__pad" role="img" aria-label={signed ? `${label}: signed` : `${label}: draw your signature with the pointer`}>
        <span className="sig__label">{label}</span>
        <span className="sig__hint" aria-hidden="true">Draw your signature</span>
        <span className="sig__line" aria-hidden="true"><span className="sig__x">×</span></span>
      </div>
      <div className="sig__foot">
        {name ? (
          <div className="sig__who">
            <Avatar name={name} weave size="sm" decorative />
            <div className="sig__whotext">
              <span className="sig__name">{name}</span>
              {caption ? <span className="sig__caption">{caption}</span> : null}
            </div>
          </div>
        ) : <span />}
        <div className="sig__actions">
          <Select
            className="sig__effect"
            label="Erase with"
            options={effects.map(e => ({ value: e, label: EFFECTS[e] }))}
            value={effect}
            onValueChange={v => setEffect(v as SignatureEffect)}
          />
          <Button variant="soft" size="lg" disabled={!signed || erasing} onClick={() => { void erase(effect); }}>Erase</Button>
          <Button size="lg" disabled={!signed || erasing} onClick={() => onSubmit?.(engine.current?.toDataURL() ?? "")}>{submitLabel}</Button>
        </div>
      </div>
    </div>
  );
});
