
import { Button } from "@/components/fabricui/button";
import { Slides, Variant } from "@/components/docs/slides";
import { Icon, I } from "./icon";

// the same five screens as the original Button page
const SET = (props: { size?: "sm" | "lg"; disabled?: boolean }) => (
  <div className="flex items-center gap-2.5">
    <Button {...props}>Save changes</Button>
    <Button variant="ghost" {...props}>Cancel</Button>
    <Button variant="soft" {...props}>Copy link</Button>
    <Button variant="danger" {...props}>Delete</Button>
  </div>
);

export default function ButtonDemo() {
  return (
    <Slides labels={["Default", "Small", "Large", "With icon", "Disabled"]}>
      <Variant showLabel label="Default">{SET({})}</Variant>
      <Variant showLabel label="Small">{SET({ size: "sm" })}</Variant>
      <Variant showLabel label="Large">{SET({ size: "lg" })}</Variant>
      <Variant showLabel label="With icon">
        <div className="flex items-center gap-2.5">
          <Button><Icon d={I.plus} />New project</Button>
          <Button variant="ghost"><Icon d={I.share} />Share</Button>
          <Button variant="soft"><Icon d={I.copy} />Copy</Button>
          <Button variant="danger"><Icon d={I.trash} />Delete</Button>
        </div>
      </Variant>
      <Variant showLabel label="Disabled">{SET({ disabled: true })}</Variant>
    </Slides>
  );
}
