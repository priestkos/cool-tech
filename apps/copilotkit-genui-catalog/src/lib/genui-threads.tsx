import { createContext, useContext, useMemo, type ReactNode } from "react";

/** Stable thread for catalog component previews (outside CopilotChat). */
export const CATALOG_PREVIEW_THREAD = "catalog-preview";

const ChatThreadContext = createContext<string | null>(null);

export function ChatThreadProvider({ children }: { children: ReactNode }) {
  const threadId = useMemo(() => crypto.randomUUID(), []);
  return (
    <ChatThreadContext.Provider value={threadId}>
      {children}
    </ChatThreadContext.Provider>
  );
}

export function useChatThreadId(): string {
  const id = useContext(ChatThreadContext);
  if (!id) {
    throw new Error("useChatThreadId requires ChatThreadProvider");
  }
  return id;
}