import type { UIMessage } from "ai"
import { useMemo, useState } from "react"
import { Button } from "@/components/tahoeui/ui/button"
import { Checkbox } from "@/components/tahoeui/ui/checkbox"
import { CheckboxGroup, CheckboxItem } from "@/components/tahoeui/ui/checkbox-group"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/tahoeui/ui/combobox"
import { Composer } from "@/components/tahoeui/ui/composer"
import { Conversation } from "@/components/tahoeui/ui/conversation"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/tahoeui/ui/dialog"
import {
  Dropdown,
  DropdownContent,
  DropdownMenu,
  DropdownTrigger,
} from "@/components/tahoeui/ui/dropdown"
import { MenuItem } from "@/components/tahoeui/ui/menu-item"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/tahoeui/ui/field"
import { Input } from "@/components/tahoeui/ui/input"
import { InputCopy } from "@/components/tahoeui/ui/input-copy"
import { InputGroup, InputField } from "@/components/tahoeui/ui/input-group"
import { Message } from "@/components/tahoeui/ui/message"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/tahoeui/ui/popover"
import { RadioGroup, RadioItem } from "@/components/tahoeui/ui/radio-group"
import { Reasoning } from "@/components/tahoeui/ui/reasoning"
import { Response } from "@/components/tahoeui/ui/response"
import { ScrollArea } from "@/components/tahoeui/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/tahoeui/ui/select"
import { Slider } from "@/components/tahoeui/ui/slider"
import { Switch } from "@/components/tahoeui/ui/switch"
import { Tabs, TabsItem, TabsPanel } from "@/components/tahoeui/ui/tabs"
import { Textarea } from "@/components/tahoeui/ui/textarea"
import { toast, Toaster } from "@/components/tahoeui/ui/toast"
import { ToolCall, type ToolPart } from "@/components/tahoeui/ui/tool-call"
import { Tooltip } from "@/components/tahoeui/ui/tooltip"

const SAMPLE_MARKDOWN = "## Weekly recap\n\n- Signups up **12%**\n- CAC trending higher\n\n`const ok = true`"

const ASSISTANT_MESSAGE: UIMessage = {
  id: "gallery-assistant",
  role: "assistant",
  parts: [
    { type: "reasoning", text: "Comparing channel efficiency across segments." },
    { type: "text", text: "Paid social is the fastest spend to pause while you validate activation." },
  ],
}

export function ButtonDemo() {
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="primary">Primary</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="tertiary">Tertiary</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="destructive">Destructive</Button>
      <Button loading>Loading</Button>
    </div>
  )
}

export function CheckboxDemo() {
  const [checked, setChecked] = useState(true)
  return (
    <label className="flex items-center gap-2 text-subtitle">
      <Checkbox checked={checked} onCheckedChange={setChecked} aria-label="Email digests" />
      Email weekly digest
    </label>
  )
}

export function CheckboxGroupDemo() {
  const [checked, setChecked] = useState(new Set([0, 2]))
  const toggle = (index: number) => {
    setChecked((prev) => {
      const next = new Set(prev)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  }
  const labels = ["Product", "Marketing", "Sales"]
  return (
    <CheckboxGroup checkedIndices={checked}>
      {labels.map((label, index) => (
        <CheckboxItem
          key={label}
          index={index}
          label={label}
          checked={checked.has(index)}
          onToggle={() => toggle(index)}
        />
      ))}
    </CheckboxGroup>
  )
}

const COMBO_ITEMS = ["Lake", "Mint", "Pink"] as const

export function ComboboxDemo() {
  const [value, setValue] = useState("Lake")
  return (
    <Combobox items={[...COMBO_ITEMS]} value={value} onValueChange={setValue}>
      <ComboboxInput placeholder="Pick accent…" />
      <ComboboxContent>
        <ComboboxList>
          {(item) => {
            const option = typeof item === "string" ? item : item.label
            const value = typeof item === "string" ? item : item.value
            return (
              <ComboboxItem key={value} value={value}>
                {option}
              </ComboboxItem>
            )
          }}
        </ComboboxList>
        <ComboboxEmpty>No matches</ComboboxEmpty>
      </ComboboxContent>
    </Combobox>
  )
}

export function ComposerDemo() {
  const [log, setLog] = useState<string[]>([])
  return (
    <div className="max-w-md space-y-2">
      <Composer status="ready" onSend={(text) => setLog((l) => [...l, text])} onStop={() => undefined} />
      {log.length > 0 ? (
        <p className="text-muted-foreground text-subtitle">Sent: {log.at(-1)}</p>
      ) : null}
    </div>
  )
}

export function ConversationDemo() {
  return (
    <Conversation className="h-48 rounded-lg border border-border/50">
      <Message message={{ id: "u1", role: "user", parts: [{ type: "text", text: "How is activation?" }] }} />
      <Message message={ASSISTANT_MESSAGE} />
    </Conversation>
  )
}

export function DialogDemo() {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="secondary" />}>Open dialog</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Pause paid social?</DialogTitle>
          <DialogDescription>Sample modal using Tahoe dialog primitives.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
          <Button variant="primary">Confirm</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function DropdownDemo() {
  return (
    <Dropdown>
      <DropdownTrigger render={<Button variant="secondary" />}>Workspace</DropdownTrigger>
      <DropdownContent>
        <DropdownMenu>
          <MenuItem index={0} label="Growth board" onSelect={() => undefined} />
          <MenuItem index={1} label="Component gallery" onSelect={() => undefined} />
        </DropdownMenu>
      </DropdownContent>
    </Dropdown>
  )
}

export function FieldDemo() {
  const [value, setValue] = useState("")
  const error = value.length > 0 && value.length < 3 ? "At least 3 characters" : undefined
  return (
    <Field className="max-w-sm">
      <FieldLabel>Project slug</FieldLabel>
      <FieldDescription>Lowercase identifier for exports.</FieldDescription>
      <Input value={value} onChange={(e) => setValue(e.target.value)} aria-invalid={!!error} />
      {error ? <FieldError>{error}</FieldError> : null}
    </Field>
  )
}

export function InputDemo() {
  const [value, setValue] = useState("Tahoe UI")
  return <Input className="max-w-sm" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Name" />
}

export function InputCopyDemo() {
  return <InputCopy className="max-w-sm" value="tahoeui@0.1.4" label="Pinned version" />
}

export function InputGroupDemo() {
  const [email, setEmail] = useState("")
  const [pass, setPass] = useState("")
  return (
    <InputGroup className="max-w-sm">
      <InputField index={0} label="Email" placeholder="you@example.com" value={email} onChange={setEmail} />
      <InputField index={1} label="Passphrase" placeholder="••••••••" value={pass} onChange={setPass} />
    </InputGroup>
  )
}

export function MessageDemo() {
  return (
    <div className="max-w-lg rounded-lg border border-border/50 p-2">
      <Message message={ASSISTANT_MESSAGE} />
    </div>
  )
}

export function PopoverDemo() {
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="tertiary" />}>Details</PopoverTrigger>
      <PopoverContent className="max-w-xs p-3 text-subtitle">Popover content beside the trigger.</PopoverContent>
    </Popover>
  )
}

export function RadioGroupDemo() {
  const [value, setValue] = useState("weekly")
  return (
    <RadioGroup value={value} onValueChange={setValue}>
      <RadioItem index={0} value="daily" label="Daily" />
      <RadioItem index={1} value="weekly" label="Weekly" />
    </RadioGroup>
  )
}

export function ReasoningDemo() {
  return <Reasoning text="Scanning cohorts for spend outliers…" streaming={false} />
}

export function ResponseDemo() {
  return <Response className="max-w-lg" text={SAMPLE_MARKDOWN} />
}

export function ScrollAreaDemo() {
  return (
    <ScrollArea className="h-28 w-full max-w-sm rounded-lg border border-border/60 p-2">
      <p className="text-subtitle">
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} className="block">
            Scroll row {i + 1}
          </span>
        ))}
      </p>
    </ScrollArea>
  )
}

export function SelectDemo() {
  const [value, setValue] = useState("lake")
  return (
    <Select value={value} onValueChange={setValue}>
      <SelectTrigger className="max-w-xs" />
      <SelectContent>
        <SelectItem index={0} value="lake">
          Lake
        </SelectItem>
        <SelectItem index={1} value="mint">
          Mint
        </SelectItem>
      </SelectContent>
    </Select>
  )
}

export function SliderDemo() {
  const [value, setValue] = useState(40)
  return (
    <Slider
      className="max-w-sm"
      label="Intensity"
      value={value}
      onChange={(next) => setValue(typeof next === "number" ? next : next[0])}
      min={0}
      max={100}
    />
  )
}

export function SwitchDemo() {
  const [on, setOn] = useState(true)
  return <Switch label="Highlight chart" checked={on} onToggle={() => setOn((v) => !v)} />
}

export function TabsDemo() {
  const [index, setIndex] = useState(0)
  const idPrefix = "gallery-tabs"
  return (
    <Tabs selectedIndex={index} onSelect={setIndex} idPrefix={idPrefix} aria-label="Gallery tabs sample">
      <TabsItem index={0} label="Overview" />
      <TabsItem index={1} label="Details" />
      <TabsPanel index={0} selectedIndex={index} idPrefix={idPrefix} className="pt-2 text-subtitle">
        Overview copy for the gallery tabs sample.
      </TabsPanel>
      <TabsPanel index={1} selectedIndex={index} idPrefix={idPrefix} className="pt-2 text-subtitle">
        Details copy with a second view.
      </TabsPanel>
    </Tabs>
  )
}

export function TextareaDemo() {
  const [value, setValue] = useState("Ask the mock agent about cuts…")
  return <Textarea className="max-w-md" value={value} onChange={(e) => setValue(e.target.value)} rows={3} />
}

export function ToastDemo() {
  return (
    <Button
      variant="secondary"
      onClick={() => toast("Accent saved", { description: "Gallery toast fired." })}
    >
      Fire toast
    </Button>
  )
}

export function ToolCallDemo() {
  const part = useMemo(
    () =>
      ({
        type: "tool-invocation",
        toolCallId: "demo-tool",
        toolName: "promoteChart",
        state: "output-available",
        input: { chart: "cost-per-customer" },
        output: { promoted: true },
      }) as ToolPart,
    [],
  )
  return <ToolCall part={part} view={{ done: "Promoted CAC chart" }} />
}

export function TooltipDemo() {
  return (
    <Tooltip content="Icon-only control label">
      <Button variant="ghost" size="icon" aria-label="Info">
        ?
      </Button>
    </Tooltip>
  )
}

export function GalleryToastHost() {
  return <Toaster />
}