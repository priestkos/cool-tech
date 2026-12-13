
import * as React from "react";
import { Button } from "@/components/fabricui/button";
import { Dialog } from "@/components/fabricui/dialog";

// the same confirmation as the original Dialog page
export default function DialogDemo() {
  const [log, setLog] = React.useState("");
  return (
    <>
      <Dialog
        trigger={<Button className="open-btn" size="lg" variant="primary" aria-haspopup="dialog">Delete project</Button>}
        title="Delete project?"
        description={<>This permanently deletes <b>Acme Studio</b> and its 24 files. You can&apos;t undo this.</>}
        onClose={reason => setLog(reason === "confirm" ? "Project deleted" : "")}
      >
        <Button variant="ghost" data-close="cancel">Cancel</Button>
        <Button variant="danger" data-close="confirm">Delete project</Button>
      </Dialog>
      <div className="fui fui-dialog dlg-log" aria-live="polite">{log}</div>
    </>
  );
}
