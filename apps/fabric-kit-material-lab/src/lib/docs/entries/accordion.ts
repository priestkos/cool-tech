import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "accordion",
  title: "Accordion",
  group: "Navigation",
  description: "Answers that unfold as cloth.",
  files: ["components/fabricui/accordion.tsx", "components/fabricui/accordion.css", "lib/fabricui/accordion-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js"],
  usage: `import { Accordion, AccordionItem } from "@/components/fabricui/accordion";

export function Faq() {
  return (
    <Accordion defaultValue={0}>
      <AccordionItem title="How does billing work?">
        <p>You're billed monthly from the day you start.</p>
      </AccordionItem>
      <AccordionItem title="Can I cancel my plan anytime?">
        <p>Yes. Your plan stays active until the end of the period.</p>
      </AccordionItem>
    </Accordion>
  );
}`,
  props: [
    { name: "children", type: "AccordionItem[]", description: "The items. One is open at a time." },
    { name: "value", type: "number", description: "The open item's index, -1 for none, if you control it." },
    { name: "defaultValue", type: "number", default: "0", description: "The item open at first when you don't (-1: none)." },
    { name: "onValueChange", type: "(value: number) => void", description: "Called with the open item's index (-1: none) when one is clicked open or shut." },
    { name: "AccordionItem title", type: "ReactNode", description: "The question: the item's trigger." },
    { name: "AccordionItem children", type: "ReactNode", description: "The answer: paragraphs (<p>) or anything else." },
  ],
};

export default entry;
