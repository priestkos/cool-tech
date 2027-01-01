"use client";
import { getToolName, type DynamicToolUIPart, type ToolUIPart, type UIDataTypes, type UIMessage } from "ai";
import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";
import { Elevated } from "../lib/elevated";
import { useShape } from "../lib/shape-context";
import { spring } from "../lib/springs";
import { cn } from "../lib/utils";
import { Button } from "./button";
import { Step, type StepState } from "./step";

export type ToolPart = ToolUIPart | DynamicToolUIPart;

/** How one tool reads. Every field is optional: without a view, the row is written from the tool's
 *  name and the first value of its input. */
export interface ToolView<Input = unknown, Output = unknown> {
  /** While it runs: "Searching flights". */
  running?: string;
  /** For a tool the person answers in the page, one with no execute: "Waiting for you to pick". The row
   *  keeps the light until addToolOutput gives the answer, even though the reply has ended. */
  waiting?: string;
  /** Once it has run: "Searched flights". */
  done?: string;
  /** The question on the approval card: "Book this flight?". */
  ask?: string;
  /** The quiet text after the label. The input arrives piece by piece, so any field may be missing. */
  detail?: (input: Partial<Input>) => ReactNode;
  /** Replaces the raw output when the row is opened. */
  output?: (output: Output) => ReactNode;
}

/** Views keyed by tool name, typed from your message type. */
export type ToolViews<M extends UIMessage> =
  M extends UIMessage<unknown, UIDataTypes, infer Tools> ? { [Name in keyof Tools]?: ToolView<Tools[Name]["input"], Tools[Name]["output"]> } : never;

export type AnyToolView = ToolView<never, never>;

interface ToolCallProps {
  part: ToolPart;
  view?: AnyToolView;
  /** The reply this call belongs to is still streaming. A call left unfinished after that was stopped,
   *  unless its view says it is waiting for a person. */
  active?: boolean;
  lit?: boolean;
  /** Pass useChat's addToolApprovalResponse. */
  onApproval?: (response: { id: string; approved: boolean }) => void;
}

/** The call waits for a person. The server also announces the approvals it settles by itself. */
export const needsAnswer = (part: ToolPart) => part.state === "approval-requested" && !part.approval.isAutomatic;

export function toolState(part: ToolPart, active: boolean, view?: AnyToolView): StepState | "asking" | "waiting" | "declined" {
  switch (part.state) {
    case "approval-requested":
      return needsAnswer(part) ? "asking" : active ? "running" : "stopped";
    case "output-denied":
      return "declined";
    case "output-error":
      return "failed";
    case "approval-responded":
      return part.approval.approved ? (active ? "running" : "stopped") : "declined";
    case "output-available":
      return part.preliminary && active ? "running" : "done";
    case "input-available":
      if (view?.waiting) return "waiting";
      return active ? "running" : "stopped";
    case "input-streaming":
      return active ? "running" : "stopped";
  }
}

/** One tool call, straight from message.parts, in any of its seven states. */
export function ToolCall({ part, view = {}, active = false, lit, onApproval }: ToolCallProps) {
  const state = toolState(part, active, view);
  const name = part.title ?? readable(getToolName(part));
  return (
    <>
      {/* Answering folds the card into the row that takes its place, so the thread does not jump. */}
      <AnimatePresence initial={false}>
        {state === "asking" && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            transition={spring.moderate}
            exit={{ height: 0, opacity: 0, transition: spring.moderate.exit }}
            className="-mx-1 overflow-hidden px-1"
          >
            <Approval part={part} question={view.ask ?? `${name}?`} onApproval={onApproval} />
          </motion.div>
        )}
      </AnimatePresence>
      {state !== "asking" && <CallRow part={part} view={view} state={state} name={name} lit={lit} />}
    </>
  );
}

type CallRowProps = Required<Pick<ToolCallProps, "part" | "view">> & Pick<ToolCallProps, "lit"> & { state: StepState | "waiting" | "declined"; name: string };

function CallRow({ part, view, state, name, lit }: CallRowProps) {
  const label = {
    running: view.running ?? name,
    waiting: view.waiting,
    done: view.done ?? name,
    failed: `${name} failed`,
    stopped: `${name} stopped`,
    declined: `${name} declined`,
  }[state];
  const input = part.input as Record<string, unknown> | undefined;
  const detail = input && (view.detail ? view.detail(input as never) : firstValue(input));
  const settled = part.state === "output-available" || part.state === "output-error";
  return (
    <Step
      state={state === "declined" ? "stopped" : state === "waiting" ? "running" : state}
      lit={lit}
      label={label}
      detail={detail}
      note={part.state === "output-error" ? part.errorText : part.state === "output-denied" ? part.approval.reason : undefined}
    >
      {settled && (
        <div className="grid gap-3">
          {input !== undefined && <Raw title="Input" value={input} />}
          {part.state === "output-available" && (view.output ? view.output(part.output as never) : <Raw title="Output" value={part.output} />)}
        </div>
      )}
    </Step>
  );
}

function Approval({ part, question, onApproval }: { part: ToolPart; question: string; onApproval: ToolCallProps["onApproval"] }) {
  const shape = useShape();
  if (part.state !== "approval-requested") return null;
  const { id, requestReason } = part.approval;
  const input = Object.entries((part.input ?? {}) as Record<string, unknown>);
  return (
    <Elevated offset={2} role="group" aria-label={question} data-slot="approval" className={cn("my-2 max-w-md p-4", shape.variant === "sharp" ? shape.container : "rounded-3xl")}>
      <p className="text-subtitle font-medium">{question}</p>
      {requestReason && <p className="mt-1 text-body text-muted-foreground">{requestReason}</p>}
      {input.length > 0 && (
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-body">
          {input.map(([key, value]) => (
            <div key={key} className="contents">
              <dt className="text-muted-foreground">{readable(key)}</dt>
              <dd className="min-w-0 break-words tabular-nums">{plain(value)}</dd>
            </div>
          ))}
        </dl>
      )}
      {/* 10px from the edge: the button's 14px radius plus 10 is the card's 24. */}
      <div className="-mb-1.5 -mr-1.5 mt-3 flex justify-end gap-2">
        <Button variant="ghost" size="compact" onClick={() => onApproval?.({ id, approved: false })}>
          Decline
        </Button>
        <Button variant="primary" size="compact" onClick={() => onApproval?.({ id, approved: true })}>
          Approve
        </Button>
      </div>
    </Elevated>
  );
}

function Raw({ title, value }: { title: string; value: unknown }) {
  return (
    <div>
      <p className="text-caption text-muted-foreground">{title}</p>
      <pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-hover px-3 py-2 text-caption">{plain(value, 2)}</pre>
    </div>
  );
}

const plain = (value: unknown, indent?: number) => (typeof value === "string" ? value : (JSON.stringify(value, null, indent) ?? ""));

const firstValue = (input: Record<string, unknown>) => Object.values(input).find((value) => typeof value === "string" || typeof value === "number") as string | number | undefined;

/** searchFlights, search_flights and search-flights all read "Search flights"; acronyms keep their capitals. */
export function readable(name: string) {
  const words = name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[\s_-]+/)
    .map((word) => (/^[A-Z0-9]{2,}$/.test(word) ? word : word.toLowerCase()))
    .join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
