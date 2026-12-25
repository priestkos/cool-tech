import { useLayoutEffect, useRef, type ReactNode } from "react";
import { allowedComponents } from "@copilotkit/core/generative-ui";
import { useGenerativeUIRuntime } from "@copilotkit/react-core/v2/generative-ui";
import {
  SurfaceView,
  useManagerVersion,
} from "@copilotkit/react-core/v2/generative-ui/native";

const isDevelopment = () => import.meta.env.DEV;

/**
 * Like {@link GenerativeUISurface} but resolves targets on a fixed thread
 * instead of the manager's active thread (chat updates switch active thread).
 */
export function ThreadBoundGenerativeSurface({
  threadId,
  id,
  description,
  components,
  fallback = null,
  className,
}: {
  threadId: string;
  id: string;
  description?: string;
  components?: string[];
  fallback?: ReactNode;
  className?: string;
}) {
  const runtime = useGenerativeUIRuntime();
  useManagerVersion(runtime);

  const componentsKey =
    components === undefined ? undefined : JSON.stringify(components);
  const warnedKey = useRef<string | undefined>(undefined);

  useLayoutEffect(() => {
    if (!runtime) return;
    const requested =
      componentsKey === undefined ? undefined : JSON.parse(componentsKey);
    const allowed =
      requested && allowedComponents(requested, runtime.ui);
    if (
      allowed !== undefined &&
      allowed.warning !== "" &&
      warnedKey.current !== componentsKey &&
      isDevelopment()
    ) {
      warnedKey.current = componentsKey;
      console.warn(
        `[generativeUI] <ThreadBoundGenerativeSurface id="${id}">: ${allowed.warning}.`,
      );
    }
    return runtime.manager.registerTarget(id, {
      description,
      components: allowed?.names,
    });
  }, [runtime, id, description, componentsKey]);

  if (!runtime) return fallback;

  const surface = runtime.manager.getSurfaceForTarget(id, threadId);
  if (!surface) return fallback;

  return (
    <div data-generative-ui-surface={id} className={className}>
      <SurfaceView surface={surface} />
    </div>
  );
}