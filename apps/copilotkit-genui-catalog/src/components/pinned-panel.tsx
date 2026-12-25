import { ThreadBoundGenerativeSurface } from "@/components/thread-bound-generative-surface";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useChatThreadId } from "@/lib/genui-threads";

export function PinnedPanel() {
  const chatThreadId = useChatThreadId();

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Pinned surface</CardTitle>
        <p className="text-muted-foreground text-sm">
          <code className="text-xs">GenerativeUISurface id="pinned"</code> — updated by
          chat replies using{" "}
          <code className="text-xs">```a2ui target=pinned</code> fences.
        </p>
      </CardHeader>
      <CardContent>
        <ThreadBoundGenerativeSurface
          threadId={chatThreadId}
          id="pinned"
          className="min-h-[120px] rounded-lg border border-dashed p-3"
          fallback={
            <p className="text-muted-foreground text-sm">
              Empty — use the “Pin to page” chip in mock chat.
            </p>
          }
        />
      </CardContent>
    </Card>
  );
}
