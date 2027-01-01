"use client";
import type { ChatStatus } from "ai";
import { useRef, useState, type KeyboardEvent } from "react";
import { useTouchPrimary } from "../hooks/use-touch-primary";
import { Elevated } from "../lib/elevated";
import { useIcons } from "../lib/icon-context";
import { useShape } from "../lib/shape-context";
import { fieldTouchClass, useSizeVariant } from "../lib/size-context";
import { cn } from "../lib/utils";
import { Button } from "./button";
import { IconSwap } from "./icon-swap";

interface ComposerProps {
  /** useChat's status. */
  status: ChatStatus;
  onSend: (text: string) => void;
  /** useChat's stop. */
  onStop: () => void;
  /** Holds sending back while the draft stays editable, such as while an approval is open. */
  blocked?: boolean;
  placeholder?: string;
  className?: string;
}

/** The message field. One button sends or stops; you can keep writing while the reply streams. */
export function Composer({ status, onSend, onStop, blocked = false, placeholder = "Send a message", className }: ComposerProps) {
  const [text, setText] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const shape = useShape();
  const compact = useSizeVariant() === "compact";
  const touch = useTouchPrimary();
  const { "arrow-up": Up, square: Square } = useIcons();
  const busy = status === "submitted" || status === "streaming";
  const ready = !busy && !blocked && text.trim() !== "";

  function send() {
    if (!ready) return;
    onSend(text.trim());
    setText("");
  }

  function onKeyDown(event: KeyboardEvent) {
    // Enter also confirms a word in a Chinese, Japanese or Korean input method. Safari ends the
    // composition before the key arrives and marks it only with keyCode 229.
    if (event.key !== "Enter" || event.shiftKey || touch || event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    send();
  }

  return (
    <Elevated
      offset={2}
      onPointerDown={(event) => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        field.current?.focus();
      }}
      // The corner is the button's own radius plus the 6px around it, so the two curves share a centre.
      className={cn("flex cursor-text items-end gap-2 p-1.5 transition-shadow has-[textarea:focus]:ring-1 has-[textarea:focus]:ring-foreground/20 not-has-[textarea:focus]:hover:ring-1 not-has-[textarea:focus]:hover:ring-border", shape.variant === "sharp" ? shape.container : "rounded-3xl", className)}
    >
      <textarea
        ref={field}
        rows={1}
        value={text}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
        className={cn(
          "field-sizing-content min-w-0 flex-1 resize-none outline-none placeholder:text-muted-foreground",
          fieldTouchClass,
          compact ? "max-h-40 py-1 pl-2.5 text-subtitle" : "max-h-60 py-1.25 pl-3.5 text-reading",
        )}
      />
      <Button
        variant={busy ? "solid" : ready ? "primary" : "secondary"}
        size={compact ? "icon-compact" : "icon"}
        aria-label={busy ? "Stop" : "Send"}
        disabled={!busy && !ready}
        onClick={() => {
          if (busy) onStop();
          else send();
          if (!touch) field.current?.focus();
        }}
        className="shrink-0"
      >
        <IconSwap id={busy ? "stop" : "send"}>
          {busy ? <Square size={compact ? 14 : 16} className="scale-75 fill-current" /> : <Up size={compact ? 14 : 16} />}
        </IconSwap>
      </Button>
    </Elevated>
  );
}
