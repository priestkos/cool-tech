import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "avatar",
  title: "Avatar",
  group: "Display",
  description: "People, small: initials or a weave made from their name.",
  files: ["components/fabricui/avatar.tsx", "components/fabricui/avatar.css", "lib/fabricui/avatar-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js"],
  usage: `import { Avatar, AvatarStack, AvatarSpeaker } from "@/components/fabricui/avatar";

export function Member() {
  return <Avatar name="Mira Chen" weave status="online" />;
}

export function People() {
  return (
    <AvatarStack aria-label="People in this file">
      <Avatar as="button" name="Mira Chen" weave />
      <Avatar as="button" name="Jon Park" weave />
      <Avatar as="button" className="avatar--more" aria-label="2 more">+2</Avatar>
    </AvatarStack>
  );
}

export function OnCall({ talking }: { talking: boolean }) {
  return (
    <AvatarSpeaker speaking={talking}>
      <Avatar size="lg" name="Ada Lee" weave />
    </AvatarSpeaker>
  );
}`,
  props: [
    { name: "name", type: "string", description: "The person's name: their initials, the weave's seed, and the label screen readers hear." },
    { name: "size", type: '"xs" | "sm" | "md" | "lg"', default: '"md"', description: "24, 32, 40 or 56px." },
    { name: "weave", type: "boolean", default: "false", description: "A 1-bit dither pattern made from the name instead of the initials: unique to them, the same every time." },
    { name: "status", type: '"online" | "away" | "busy" | "offline"', description: "A dot in the corner. It pops when it changes." },
    { name: "as", type: '"span" | "button"', default: '"span"', description: "button, to make it clickable and reachable with Tab." },
    { name: "decorative", type: "boolean", default: "false", description: "No label of its own, when what it sits in already names the person." },
    { name: "children", type: "ReactNode", description: "Shown instead of the initials. With className=\"avatar--more\" it's the \"+3\" at the end of a group." },
    { name: "AvatarStack", type: "component", description: "Overlapping avatars that fan open on hover and focus." },
    { name: "AvatarSpeaker", type: "component", description: "Wraps one Avatar. While speaking, it turns to cloth and ripples out from the middle like a voice." },
  ],
};

export default entry;
