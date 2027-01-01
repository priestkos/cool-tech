import type { ComponentType } from "react"
import {
  ButtonDemo,
  CheckboxDemo,
  CheckboxGroupDemo,
  ComboboxDemo,
  ComposerDemo,
  ConversationDemo,
  DialogDemo,
  DropdownDemo,
  FieldDemo,
  InputCopyDemo,
  InputDemo,
  InputGroupDemo,
  MessageDemo,
  PopoverDemo,
  RadioGroupDemo,
  ReasoningDemo,
  ResponseDemo,
  ScrollAreaDemo,
  SelectDemo,
  SliderDemo,
  SwitchDemo,
  TabsDemo,
  TextareaDemo,
  ToastDemo,
  ToolCallDemo,
  TooltipDemo,
} from "@/gallery/demos"

export type GallerySectionDef = {
  id: string
  title: string
  blurb: string
  Demo: ComponentType
}

export const GALLERY_SECTIONS: GallerySectionDef[] = [
  { id: "button", title: "Button", blurb: "Glow, solid, secondary, tertiary, ghost, and loading.", Demo: ButtonDemo },
  { id: "checkbox", title: "Checkbox", blurb: "Single checkbox with animated tick.", Demo: CheckboxDemo },
  { id: "checkbox-group", title: "Checkbox group", blurb: "Merged selection backgrounds across rows.", Demo: CheckboxGroupDemo },
  { id: "combobox", title: "Combobox", blurb: "Searchable list with optional create row.", Demo: ComboboxDemo },
  { id: "composer", title: "Composer", blurb: "Send / stop field for agent threads.", Demo: ComposerDemo },
  { id: "conversation", title: "Conversation", blurb: "Scrolling thread with jump-to-latest.", Demo: ConversationDemo },
  { id: "dialog", title: "Dialog", blurb: "Modal on a scrim with title and actions.", Demo: DialogDemo },
  { id: "dropdown", title: "Dropdown", blurb: "Menu with fluid hover and submenus.", Demo: DropdownDemo },
  { id: "field", title: "Field", blurb: "Label, description, and error wiring.", Demo: FieldDemo },
  { id: "input", title: "Input", blurb: "Single-line field with clear affordances.", Demo: InputDemo },
  { id: "input-copy", title: "Input copy", blurb: "Read-only value with copy feedback.", Demo: InputCopyDemo },
  { id: "input-group", title: "Input group", blurb: "Stacked labelled fields with icons.", Demo: InputGroupDemo },
  { id: "message", title: "Message", blurb: "One useChat message with parts.", Demo: MessageDemo },
  { id: "popover", title: "Popover", blurb: "Anchored panel beside a trigger.", Demo: PopoverDemo },
  { id: "radio-group", title: "Radio group", blurb: "Exclusive choice with gliding highlight.", Demo: RadioGroupDemo },
  { id: "reasoning", title: "Reasoning", blurb: "Streaming thinking fold-out.", Demo: ReasoningDemo },
  { id: "response", title: "Response", blurb: "Streaming-safe Markdown renderer.", Demo: ResponseDemo },
  { id: "scroll-area", title: "Scroll area", blurb: "Hover thumb and edge fades.", Demo: ScrollAreaDemo },
  { id: "select", title: "Select", blurb: "Trigger + list with animated check.", Demo: SelectDemo },
  { id: "slider", title: "Slider", blurb: "Track value with inline label.", Demo: SliderDemo },
  { id: "switch", title: "Switch", blurb: "Accent-lit on/off control.", Demo: SwitchDemo },
  { id: "tabs", title: "Tabs", blurb: "Gliding highlight across views.", Demo: TabsDemo },
  { id: "textarea", title: "Textarea", blurb: "Multi-line field matching Input.", Demo: TextareaDemo },
  { id: "toast", title: "Toast", blurb: "Self-dismissing notifications.", Demo: ToastDemo },
  { id: "tool-call", title: "Tool call", blurb: "Tool row and approval states.", Demo: ToolCallDemo },
  { id: "tooltip", title: "Tooltip", blurb: "Shared-clock tooltips for icon buttons.", Demo: TooltipDemo },
]