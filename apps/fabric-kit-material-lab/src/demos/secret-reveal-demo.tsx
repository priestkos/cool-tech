
import * as React from "react";
import { SecretReveal } from "@/components/fabricui/secret-reveal";
import { Button } from "@/components/fabricui/button";
import { Icon, I } from "./icon";

export const WORDS = ["orbit", "lantern", "velvet", "harbor", "thimble", "quartz", "meadow", "cinder", "falcon", "ribbon", "tundra", "mosaic"];

// the same recovery-phrase card as the original Secret reveal page
export default function SecretRevealDemo() {
  const [revealed, setRevealed] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const t = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  return (
    <div className="w-[392px] rounded-[var(--fabric-radius)] bg-[var(--fabric-card)] px-5 pb-4 pt-[18px] shadow-[var(--fabric-edge)]">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="m-0 text-[14px] font-medium leading-5 text-[var(--fabric-text)]">Recovery phrase</p>
          <p className="m-0 mt-0.5 max-w-[270px] text-[12.5px] leading-[18px] text-[var(--fabric-text-dim)]">
            Write these 12 words down. Anyone who has them can open your wallet.
          </p>
        </div>
        <Button variant="soft" size="sm" onClick={() => setRevealed(r => !r)} aria-label={revealed ? "Hide phrase" : "Show phrase"}>
          <Icon d={revealed ? I.eyeOff : I.eye} />
        </Button>
      </div>
      <SecretReveal revealed={revealed} onRevealedChange={setRevealed} label="Reveal recovery phrase">
        <div className="grid grid-cols-3 gap-2">
          {WORDS.map((w, i) => (
            <div key={w} className="flex h-[34px] items-center gap-[9px] rounded-[calc(34px*var(--fabric-roundness))] bg-[var(--fabric-surface)] px-[11px] text-[13.5px] text-[var(--fabric-text)] shadow-[var(--fabric-edge)]">
              <span className="w-[14px] text-right text-[12px] tabular-nums text-[var(--fabric-text-faint)]">{i + 1}</span>
              <span data-veil-cell>{w}</span>
            </div>
          ))}
        </div>
      </SecretReveal>
      <div className="mt-4 flex items-center gap-2">
        <span className="flex-1 text-[12.5px] text-[var(--fabric-text-dim)] transition-opacity duration-200" style={{ opacity: revealed ? 0 : 1 }}>
          Drag the veil away, or click it
        </span>
        <Button
          variant="soft"
          size="sm"
          disabled={!revealed}
          onClick={() => {
            navigator.clipboard?.writeText(WORDS.join(" "));
            setCopied(true);
            clearTimeout(t.current);
            t.current = setTimeout(() => setCopied(false), 1600);
          }}
        >
          <Icon d={copied ? I.tick : I.copy} />
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
    </div>
  );
}
