import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "toast",
  title: "Toast",
  group: "Overlays",
  description: "Notes that drop in from the top, and ones that follow an agent's work.",
  files: ["components/fabricui/toast.tsx", "components/fabricui/toast.css", "lib/fabricui/toast-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js"],
  uses: ["button"],
  usage: `import { Toaster, toast } from "@/components/fabricui/toast";

// once, inside a positioned element (the stack sits 76px from its top, centred)
<Toaster />

toast.success("Changes saved", { description: "Your profile is up to date." });
toast({ title: "File deleted", action: { label: "Undo", onClick: restore } });

// one toast that follows a task, changing in place
const t = toast.agent({ title: "Writing tests", description: "Reading 12 files", progress: 0.1 });
t?.step({ progress: 0.6, description: "Writing 6 tests" });
t?.step({ state: "done", title: "6 tests added", actions: [{ label: "Review", onClick: h => { openReview(); h.dismiss(); } }], expire: 4000 });`,
  props: [
    { name: "Toaster max", type: "number", default: "3", description: "At most this many show at once; the oldest makes room." },
    { name: "Toaster duration", type: "number", default: "4000", description: "ms before a toast goes by itself (paused while the pointer is over the stack)." },
    { name: "toast(options)", type: "{ title, description?, kind?, action?, duration? }", description: "Shows a toast and returns a handle. kind is \"success\", \"error\" (announced as an alert) or \"info\"; action is a small button (Undo) in place of the close button; duration 0 keeps it until dismissed." },
    { name: "toast.success / .error / .info", type: "(title, options?) => handle", description: "The same, with the kind set." },
    { name: "toast.dismiss", type: "(handle) => void", description: "Takes a toast away." },
    { name: "toast.agent", type: "({ title, description?, state?, progress? }) => AgentToast", description: "A toast that follows one task: its weave shimmers and fills with progress while working, breathes while waiting, and settles into a tick or a cross. Move it on with .step({ title, description, state, progress, actions, expire }). It stays until acted on unless expire is set; an action without onClick dismisses it." },
  ],
};

export default entry;
