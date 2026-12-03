import {
  Button,
  Checkbox,
  Combobox,
  ContextMenu,
  Dialog,
  Glass,
  Input,
  Menu,
  Modal,
  Progress,
  RadioGroup,
  ScrollArea,
  SearchField,
  SegmentedControl,
  Select,
  Sheet,
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  Slider,
  Spinner,
  Stepper,
  Switch,
  TabBar,
  Toolbar,
  ToolbarTitle,
} from "glisse"
import { Home, Layers, Settings, Trash2 } from "lucide-react"
import { useState, type ReactNode } from "react"
import { useGlassLab } from "./glass-style"

function strokeIcon(d: string) {
  return (
    <svg
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={d} />
    </svg>
  )
}

function GlassSpecimen() {
  const { glass } = useGlassLab()
  return (
    <Glass
      variant={glass.variant}
      interactive={glass.interactive}
      tint={glass.tint}
      style={{ borderRadius: 20, padding: "14px 18px", minWidth: 160 }}
    >
      <strong>Glass surface</strong>
      <div style={{ fontSize: 12, opacity: 0.75, marginTop: 4 }}>
        {glass.variant} · {glass.interactive ? "interactive" : "static"}
      </div>
    </Glass>
  )
}

function ButtonSpecimen() {
  return (
    <div className="lab-specimen">
      <Button>Glass</Button>
      <Button variant="filled">Filled</Button>
      <Button icon={<Layers size={16} />} aria-label="Layers" />
      <Button destructive>Delete</Button>
      <Button loading>Loading</Button>
    </div>
  )
}

function CheckboxSpecimen() {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <Checkbox defaultChecked aria-label="Notifications" />
      <span style={{ fontSize: 14 }}>Notifications</span>
    </label>
  )
}

function ComboboxSpecimen() {
  const items = [
    { value: "tokyo", label: "Tokyo" },
    { value: "paris", label: "Paris" },
    { value: "sydney", label: "Sydney" },
  ]
  return (
    <Combobox
      items={items}
      defaultValue="paris"
      placeholder="City"
      aria-label="City"
      style={{ width: 200 }}
    />
  )
}

function ContextMenuSpecimen() {
  return (
    <ContextMenu
      aria-label="Canvas"
      style={{
        padding: 20,
        borderRadius: 16,
        border: "1px dashed var(--border)",
        minWidth: 200,
        textAlign: "center",
        fontSize: 13,
        opacity: 0.9,
      }}
      items={[
        { label: "Duplicate", icon: strokeIcon("M4 4h8v8H4zM10 6h4v8h-8"), onSelect: () => {} },
        "separator",
        { label: "Delete", destructive: true, icon: <Trash2 size={14} /> },
      ]}
    >
      Right-click or long-press here
    </ContextMenu>
  )
}

function DialogSpecimen() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button destructive onClick={() => setOpen(true)}>
        Delete item…
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Delete draft?"
        description="This cannot be undone."
        actions={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button destructive onClick={() => setOpen(false)}>
              Delete
            </Button>
          </>
        }
      />
    </>
  )
}

function InputSpecimen() {
  return (
    <Input aria-label="Email" placeholder="you@lab.dev" style={{ width: 220 }} />
  )
}

function MenuSpecimen() {
  return (
    <Menu
      aria-label="More"
      items={[
        { label: "Rename", icon: strokeIcon("M4 15.5V4.5h8l2 2v9H4z") },
        { label: "Archive" },
        "separator",
        { label: "Remove", destructive: true },
      ]}
    />
  )
}

function ModalSpecimen() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open modal…</Button>
      <Modal open={open} onOpenChange={setOpen}>
        <Modal.Header>
          <Modal.Title>Export preset</Modal.Title>
          <Modal.Action>
            <Button size="sm" variant="filled" onClick={() => setOpen(false)}>
              Done
            </Button>
          </Modal.Action>
          <Modal.Close aria-label="Close" />
        </Modal.Header>
        <Modal.Body style={{ display: "grid", gap: 12, minWidth: 320 }}>
          <Input aria-label="Preset name" placeholder="Name" style={{ maxWidth: "none" }} />
          <label style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
            Include glass metrics
            <Switch defaultChecked aria-label="Metrics" />
          </label>
        </Modal.Body>
        <Modal.Footer>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="filled" onClick={() => setOpen(false)}>
            Save
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}

function ProgressSpecimen() {
  const [value, setValue] = useState<number | undefined>(42)
  return (
    <div style={{ display: "grid", gap: 10, width: "min(100%, 240px)" }}>
      <Progress value={value} max={100} aria-label="Determinate" />
      <Progress aria-label="Indeterminate" />
      <Button size="sm" onClick={() => setValue((v) => (v === undefined ? 60 : undefined))}>
        Toggle known / unknown
      </Button>
    </div>
  )
}

function SpinnerSpecimen() {
  return (
    <div className="lab-specimen">
      <Spinner size="sm" aria-label="Small" />
      <Spinner aria-label="Medium" />
      <Spinner size="lg" aria-label="Large" />
    </div>
  )
}

function RadioGroupSpecimen() {
  const [value, setValue] = useState<string | null>("list")
  return (
    <RadioGroup
      name="layout"
      value={value}
      onValueChange={setValue}
      items={[
        { value: "list", label: "List" },
        { value: "grid", label: "Grid" },
        { value: "gallery", label: "Gallery" },
      ]}
    />
  )
}

function ScrollAreaSpecimen() {
  return (
    <ScrollArea
      bar={36}
      style={{ height: 120, width: 240, borderRadius: 12, border: "1px solid var(--border)" }}
    >
      <div style={{ padding: 12, fontSize: 13, lineHeight: 1.5 }}>
        {Array.from({ length: 12 }, (_, i) => (
          <p key={i} style={{ margin: "0 0 8px" }}>
            Row {i + 1}: content scrolls under the glass bar.
          </p>
        ))}
      </div>
    </ScrollArea>
  )
}

function SearchFieldSpecimen() {
  return <SearchField aria-label="Search components" placeholder="Search" style={{ width: 200 }} />
}

function SegmentedControlSpecimen() {
  const [value, setValue] = useState<string | null>("all")
  return (
    <SegmentedControl
      value={value}
      onValueChange={setValue}
      items={[
        { value: "all", label: "All" },
        { value: "glass", label: "Glass" },
        { value: "inputs", label: "Inputs" },
      ]}
    />
  )
}

function SelectSpecimen() {
  return (
    <Select
      aria-label="Quality"
      defaultValue="high"
      items={[
        { value: "low", label: "Low" },
        { value: "medium", label: "Medium" },
        { value: "high", label: "High" },
      ]}
      style={{ width: 160 }}
    />
  )
}

function SheetSpecimen() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open sheet</Button>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Filters"
        snapPoints={["280px", 0.6]}
        handle
      >
        <div style={{ padding: 16, display: "grid", gap: 12 }}>
          <Switch defaultChecked aria-label="HDR refraction" />
          <Slider defaultValue={65} aria-label="Blur strength" />
        </div>
      </Sheet>
    </>
  )
}

function SidebarSpecimen() {
  const [open, setOpen] = useState<string | null>("gallery")
  return (
    <div className="lab-sidebar-frame">
      <SidebarProvider shortcut={false} breakpoint={900} defaultOpen>
        <Sidebar aria-label="Lab nav" value={open} onValueChange={setOpen} collapsible="icon">
          <SidebarHeader>
            <SidebarTrigger />
            <SearchField aria-label="Filter" placeholder="Filter" />
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Sections</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {[
                    { value: "gallery", label: "Gallery", icon: <Layers size={16} /> },
                    { value: "home", label: "Home", icon: <Home size={16} /> },
                    { value: "prefs", label: "Settings", icon: <Settings size={16} /> },
                  ].map((row) => (
                    <SidebarMenuItem key={row.value}>
                      <SidebarMenuButton value={row.value}>
                        {row.icon}
                        {row.label}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
        </Sidebar>
        <SidebarInset>
          <div style={{ padding: 16, fontSize: 14 }}>Open: {open}</div>
        </SidebarInset>
      </SidebarProvider>
    </div>
  )
}

function SliderSpecimen() {
  const [value, setValue] = useState(48)
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, width: "min(100%, 260px)" }}>
      <Slider value={value} onValueChange={setValue} min={0} max={100} aria-label="Intensity" />
      <span style={{ fontSize: 13, width: 36, textAlign: "end" }}>{value}</span>
    </div>
  )
}

function StepperSpecimen() {
  const [value, setValue] = useState(3)
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <Stepper value={value} onValueChange={setValue} min={0} max={10} aria-label="Count" />
      <span style={{ fontSize: 13 }}>{value}</span>
    </div>
  )
}

function SwitchSpecimen() {
  const [on, setOn] = useState(true)
  return <Switch checked={on} onCheckedChange={setOn} aria-label="Live preview" />
}

function TabBarSpecimen() {
  const [tab, setTab] = useState<string | null>("one")
  return (
    <TabBar
      value={tab}
      onValueChange={setTab}
      style={{ maxWidth: 320 }}
      items={[
        { value: "one", label: "One", icon: <Home size={18} /> },
        { value: "two", label: "Two", icon: <Layers size={18} /> },
        { value: "three", label: "Three", icon: <Settings size={18} /> },
      ]}
    />
  )
}

function ToolbarSpecimen() {
  const [view, setView] = useState("grid")
  return (
    <Toolbar
      aria-label="Demo toolbar"
      style={{ width: "min(100%, 520px)" }}
      items={[
        [
          { label: "Back", icon: strokeIcon("M11 4 6 9l5 5") },
          { label: "Forward", icon: strokeIcon("m7 4 5 5-5 5"), disabled: true },
        ],
        <ToolbarTitle title="Components" subtitle="glisse 1.0.0" />,
        "spacer",
        [
          {
            label: "Grid",
            pressed: view === "grid",
            onSelect: () => setView("grid"),
            icon: strokeIcon("M3.5 3.5h4v4h-4zM10.5 10.5h4v4h-4z"),
          },
          {
            label: "List",
            pressed: view === "list",
            onSelect: () => setView("list"),
            icon: strokeIcon("M6.5 5h8M6.5 9h8"),
          },
        ],
      ]}
    />
  )
}

export type ComponentSpecimen = {
  /** Public export name from glisse@1.0.0 */
  name: string
  blurb: string
  render: () => ReactNode
}

export const COMPONENT_SPECIMENS: ComponentSpecimen[] = [
  { name: "Button", blurb: "Glass and filled actions", render: () => <ButtonSpecimen /> },
  { name: "Checkbox", blurb: "Native macOS-style box", render: () => <CheckboxSpecimen /> },
  { name: "Combobox", blurb: "Typeahead picker", render: () => <ComboboxSpecimen /> },
  { name: "ContextMenu", blurb: "Press-and-hold menu", render: () => <ContextMenuSpecimen /> },
  { name: "Dialog", blurb: "Alert card", render: () => <DialogSpecimen /> },
  { name: "Glass", blurb: "Liquid material", render: () => <GlassSpecimen /> },
  { name: "Input", blurb: "Single-line field", render: () => <InputSpecimen /> },
  { name: "Menu", blurb: "Ellipsis menu", render: () => <MenuSpecimen /> },
  {
    name: "Modal",
    blurb: "Header, Title, Action, Close, Body, Footer",
    render: () => <ModalSpecimen />,
  },
  { name: "Progress", blurb: "Known and unknown", render: () => <ProgressSpecimen /> },
  { name: "Spinner", blurb: "Indeterminate wait", render: () => <SpinnerSpecimen /> },
  { name: "RadioGroup", blurb: "Single choice", render: () => <RadioGroupSpecimen /> },
  { name: "ScrollArea", blurb: "Toolbar-style scroll", render: () => <ScrollAreaSpecimen /> },
  { name: "SearchField", blurb: "Search input", render: () => <SearchFieldSpecimen /> },
  { name: "SegmentedControl", blurb: "Lens thumb", render: () => <SegmentedControlSpecimen /> },
  { name: "Select", blurb: "Pop-up button", render: () => <SelectSpecimen /> },
  { name: "Sheet", blurb: "Bottom sheet", render: () => <SheetSpecimen /> },
  {
    name: "Sidebar",
    blurb: "Provider, Trigger, groups, inset",
    render: () => <SidebarSpecimen />,
  },
  { name: "Slider", blurb: "Continuous value", render: () => <SliderSpecimen /> },
  { name: "Stepper", blurb: "Step up / down", render: () => <StepperSpecimen /> },
  { name: "Switch", blurb: "On / off", render: () => <SwitchSpecimen /> },
  { name: "TabBar", blurb: "iOS tab bar", render: () => <TabBarSpecimen /> },
  { name: "Toolbar", blurb: "ToolbarTitle + groups", render: () => <ToolbarSpecimen /> },
]