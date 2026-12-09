
import { Button } from "@/components/fabricui/button";
import { Toaster, toast, type AgentStep, type AgentToast } from "@/components/fabricui/toast";
import { Slides } from "@/components/docs/slides";
import "./toast-demo.css";

// the original Toast page's buttons and script, 1:1
const demos = {
  success: () => toast({ kind: "success", title: "Changes saved", description: "Your profile is up to date." }),
  undo: () => toast({
    kind: "info", title: "File deleted", description: "report-q3.pdf was moved to trash.",
    action: { label: "Undo", onClick: () => toast({ kind: "success", title: "Restored", description: "report-q3.pdf is back." }) },
  }),
  error: () => toast({ kind: "error", title: "Upload failed", description: "The file is over the 25 MB limit." }),
};

// a script of steps, one after another
const run = (h: AgentToast, steps: [number, AgentStep][]) =>
  steps.reduce<Promise<void>>((p, [ms, s]) => p.then(() => new Promise(r => setTimeout(() => { if (!h.gone) h.step(s); r(); }, ms))), Promise.resolve());

const agents = {
  tests() {
    const h = toast.agent({ title: "Writing tests for checkout", description: "Reading 12 files", progress: 0.12 });
    if (!h) return;
    run(h, [
      [1300, { title: "Writing tests for checkout", description: "Drafting 6 tests", progress: 0.45 }],
      [1300, { title: "Writing tests for checkout", description: "Running the suite", progress: 0.78 }],
      [1400, { state: "done", title: "6 tests added", description: "All passing · 41s",
               actions: [{ label: "Review", onClick: h => h.dismiss() }], expire: 6000 }],
    ]);
  },
  deploy() {
    const h = toast.agent({ title: "Deploying to staging", description: "Building", progress: 0.2 });
    if (!h) return;
    const attempt = (failing: boolean): Promise<void> => run(h, [
      [1400, { title: "Deploying to staging", description: "Uploading assets", progress: 0.6 }],
      [1300, failing
        ? { state: "failed", title: "Deploy failed", description: "Type error in cart.ts:42",
            actions: [{ label: "Retry", onClick: h => { h.step({ title: "Deploying to staging", description: "Building", progress: 0.2 }); attempt(false); } }] }
        : { state: "done", title: "Live on staging", description: "acme-staging · 1m 08s",
            actions: [{ label: "Open", onClick: h => h.dismiss() }], expire: 6000 }],
    ]);
    attempt(true);
  },
  migrate() {
    toast.agent({ state: "waiting", title: "Run the migration?", description: "Adds 2 columns to orders" })?.step({
      state: "waiting", title: "Run the migration?", description: "Adds 2 columns to orders",
      actions: [
        { label: "Skip", look: "ghost", onClick: h => h.dismiss() },
        { label: "Approve", look: "primary", onClick: h => {
            h.step({ title: "Migrating orders", description: "Adding columns", progress: 0.35 });
            run(h, [[1500, { state: "done", title: "Migration complete", description: "2 columns added · 3s", expire: 5000 }]]);
          } },
      ],
    });
  },
};

export default function ToastDemo() {
  return (
    <>
      <Toaster />
      <Slides labels={["Notifications", "Agent"]}>
        <div className="fui-toast demo demo-toast">
          <Button size="lg" variant="ghost" data-demo="success" onClick={demos.success}>Save changes</Button>
          <Button size="lg" variant="ghost" data-demo="undo" onClick={demos.undo}>Delete file</Button>
          <Button size="lg" variant="ghost" data-demo="error" onClick={demos.error}>Upload</Button>
        </div>
        <div className="fui-toast demo demo-toast">
          <Button size="lg" variant="ghost" data-agent="tests" onClick={agents.tests}>Write tests</Button>
          <Button size="lg" variant="ghost" data-agent="deploy" onClick={agents.deploy}>Deploy</Button>
          <Button size="lg" variant="ghost" data-agent="migrate" onClick={agents.migrate}>Migrate</Button>
        </div>
      </Slides>
    </>
  );
}
