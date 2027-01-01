"use client";
import { useId, useState } from "react";
import { cn } from "../lib/utils";
import { Response } from "./response";
import { RowButton, StepGlyph, Unfold, useElapsedSeconds } from "./step";

interface ReasoningProps {
  text: string;
  /** The model is thinking right now. */
  streaming?: boolean;
}

/** While the model thinks, its last three lines run past under a fade. When it stops, they fold into
 *  one line; a click opens the whole text. */
export function Reasoning({ text, streaming = false }: ReasoningProps) {
  const [choice, setChoice] = useState<boolean>();
  const seconds = useElapsedSeconds(streaming);
  const panel = useId();
  const open = choice ?? streaming;
  const peek = streaming && choice === undefined;
  // Some providers send a reasoning part with its text withheld.
  if (!text.trim() && !streaming) return null;
  return (
    <div data-slot="reasoning">
      <RowButton
        // The three lines are a glimpse. A press opens the rest, so the row still reads as closed.
        open={open && !peek}
        controls={panel}
        onClick={() => setChoice(!(choice ?? false))}
        icon={<StepGlyph state={streaming ? "running" : "done"} />}
        label={streaming ? "Thinking" : seconds >= 1 ? `Thought for ${seconds}s` : "Thought"}
        strong={streaming}
      />
      <Unfold id={panel} open={open && !!text.trim()}>
        <div
          className={cn(
            "ml-6 flex flex-col justify-end",
            // Three 20px lines. The mask hangs from the bottom, so only a full third line fades.
            peek && "max-h-15 overflow-hidden [mask-image:linear-gradient(color-mix(in_srgb,black_20%,transparent),black_20px)] [mask-position:bottom] [mask-repeat:no-repeat] [mask-size:100%_60px]",
            !peek && "pb-3 pt-1",
          )}
        >
          <Response text={text} streaming={streaming} className="text-body text-muted-foreground" />
        </div>
      </Unfold>
    </div>
  );
}
