import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "skeleton",
  title: "Skeleton",
  group: "Display",
  description: "Placeholders that shimmer with the library's dither, or ripple as fabric, while things load.",
  files: ["components/fabricui/skeleton.tsx", "components/fabricui/skeleton.css", "lib/fabricui/skeleton-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js"],
  usage: `import { Loadable, Skeleton } from "@/components/fabricui/skeleton";

export function Profile({ user }: { user?: { name: string; role: string } }) {
  return (
    <Loadable
      loading={!user}
      skeleton={
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Skeleton shape="circle" width={56} />
          <div style={{ flex: 1, display: "grid", gap: 14 }}>
            <Skeleton width={110} />
            <Skeleton width={180} />
          </div>
        </div>
      }
    >
      <h3>{user?.name}</h3>
      <p>{user?.role}</p>
    </Loadable>
  );
}`,
  props: [
    { name: "loading", type: "boolean", description: "Loadable: while true the placeholders show; when it turns false the content fades in over them as they fade out." },
    { name: "skeleton", type: "ReactNode", description: "Loadable: the placeholders, Skeleton shapes laid out like the content. One glint sweeps across all of them together." },
    { name: "fabric", type: "boolean", default: "false", description: "Loadable: the whole card ripples as cloth while it loads, and settles flat before the content comes in." },
    { name: "paused", type: "boolean", default: "false", description: "Loadable, fabric: stop its motion (while it's off screen, say); the placeholders stay." },
    { name: "skeletonClassName / contentClassName", type: "string", description: "Loadable: classes for the two layers, to lay them out the same." },
    { name: "shape", type: '"line" | "circle" | "block"', default: '"line"', description: "Skeleton: a line of text (10px tall), an avatar, or anything else (set height)." },
    { name: "width / height", type: "number | string", description: "Skeleton: px, or any CSS length (\"64%\"). Width is 100% by default; a circle's height follows its width." },
  ],
};

export default entry;
