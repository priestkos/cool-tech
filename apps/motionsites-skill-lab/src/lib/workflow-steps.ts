export type WorkflowStep = {
  id: string
  step: number
  title: string
  skillQuote: string
  summary: string
}

/** Summaries aligned with vendored SKILL.md workflow (MIT), not example prompts. */
export const WORKFLOW_STEPS: readonly WorkflowStep[] = [
  {
    id: "read-brief",
    step: 1,
    title: "Read the brief",
    skillQuote:
      "Settle quickly, without a round of questions: What and who, mood in three words, output and scope.",
    summary:
      "This lab uses mood tags per section, ships a static Vite React hero gallery, hero-only scope.",
  },
  {
    id: "pick-reference",
    step: 2,
    title: "Pick ONE reference design",
    skillQuote:
      "The reference decides how good the page will be… structure, layout, motion and level of detail.",
    summary:
      "We follow MIT technique docs (not excluded examples/): composition archetypes from craft.md.",
  },
  {
    id: "make-it-theirs",
    step: 3,
    title: "Make it theirs",
    skillQuote:
      "Keep proven structure; change copy, palette, type, and media. Signature idea tuned to brand.",
    summary:
      "Original headlines and procedural CSS media planes—no media shelf URLs or example copy.",
  },
  {
    id: "build",
    step: 4,
    title: "Build",
    skillQuote:
      "First CSS rule sets page background on html, body; semantic HTML; prefers-reduced-motion respected.",
    summary:
      "React + Framer Motion mirroring technique recipes; liquid glass, grain, and reveal presets.",
  },
  {
    id: "look-once",
    step: 5,
    title: "Look once, fix what matters",
    skillQuote:
      "Screenshot desktop and mobile; fix blocking problems and the two weakest rubric items.",
    summary:
      "Lab includes preset toggles so you can rehearse the review pass without re-building.",
  },
  {
    id: "deliver",
    step: 6,
    title: "Deliver",
    skillQuote:
      "Give files, final desktop screenshot, two lines on reference and changes, swap notes.",
    summary:
      "Committed docs/ screenshot and video; patterns cited per hero in the gallery panel.",
  },
] as const

export function getWorkflowStep(id: string): WorkflowStep | undefined {
  return WORKFLOW_STEPS.find((s) => s.id === id)
}