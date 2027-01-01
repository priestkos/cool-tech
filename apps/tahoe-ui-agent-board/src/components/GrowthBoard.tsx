import type { ChatStatus, UIMessage } from "ai"
import { useCallback, useMemo, useState } from "react"
import { Composer } from "@/components/tahoeui/ui/composer"
import { Conversation } from "@/components/tahoeui/ui/conversation"
import { Message } from "@/components/tahoeui/ui/message"
import { RadioGroup, RadioItem } from "@/components/tahoeui/ui/radio-group"
import { Tabs, TabsItem } from "@/components/tahoeui/ui/tabs"
import { ChartCard } from "@/components/ChartCard"
import {
  assistantCutReply,
  initialChartOrder,
  isCutPrompt,
  promoteCostChart,
  seedMessages,
  userMessage,
} from "@/lib/mock-agent"
import type { ChartId, Segment, Weeks } from "@/lib/growth-data"

const SEGMENT_OPTIONS: { value: Segment; label: string }[] = [
  { value: "all", label: "All segments" },
  { value: "enterprise", label: "Enterprise" },
  { value: "startup", label: "Startup" },
]

export function GrowthBoard() {
  const [weeks, setWeeks] = useState<Weeks>(4)
  const [segment, setSegment] = useState<Segment>("all")
  const [chartOrder, setChartOrder] = useState<ChartId[]>(initialChartOrder)
  const [highlight, setHighlight] = useState<ChartId | null>(null)
  const [messages, setMessages] = useState<UIMessage[]>(seedMessages)
  const [status, setStatus] = useState<ChatStatus>("ready")
  const [handoff, setHandoff] = useState(false)

  const runScript = useCallback(
    (prompt: string) => {
      if (status !== "ready") return
      const trimmed = prompt.trim()
      if (!trimmed) return
      setMessages((prev) => [...prev, userMessage(trimmed)])
      if (!isCutPrompt(trimmed)) {
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            parts: [
              {
                type: "text",
                text: 'Try asking **"What should we cut?"** to rehearse the agent handoff.',
              },
            ],
          },
        ])
        return
      }
      setStatus("submitted")
      window.setTimeout(() => {
        setStatus("streaming")
        setChartOrder((order) => promoteCostChart(order))
        setHighlight("cost-per-customer")
        setHandoff(true)
        setMessages((prev) => [...prev, assistantCutReply()])
        setStatus("ready")
      }, 900)
    },
    [status],
  )

  const onSend = useCallback((text: string) => runScript(text), [runScript])

  const filtersEnabled = handoff

  const chartCards = useMemo(
    () =>
      chartOrder.map((id) => (
        <ChartCard
          key={id}
          chartId={id}
          weeks={weeks}
          segment={segment}
          highlighted={highlight === id}
        />
      )),
    [chartOrder, highlight, segment, weeks],
  )

  return (
    <div
      data-testid="growth-board"
      className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,22rem)]"
    >
      <section className="space-y-4" aria-label="Growth metrics">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <hgroup>
            <h2 className="text-title font-medium">Growth dashboard</h2>
            <p className="text-muted-foreground text-subtitle">Scripted mock agent + shared controls (offline).</p>
          </hgroup>
          <div
            className={filtersEnabled ? "" : "pointer-events-none opacity-50"}
            data-testid="board-filters"
          >
            <div className="flex flex-col items-end gap-2 sm:flex-row sm:items-center">
              <Tabs
                aria-label="Period"
                selectedIndex={weeks === 4 ? 0 : 1}
                onSelect={(index) => setWeeks(index === 0 ? 4 : 12)}
                data-testid="period-tabs"
              >
                <TabsItem index={0} label="4 weeks" />
                <TabsItem index={1} label="12 weeks" />
              </Tabs>
              <RadioGroup
                aria-label="Segment"
                value={segment}
                onValueChange={(value) => {
                  if (value === "all" || value === "enterprise" || value === "startup") setSegment(value)
                }}
              >
                {SEGMENT_OPTIONS.map((opt, index) => (
                  <RadioItem key={opt.value} index={index} value={opt.value} label={opt.label} />
                ))}
              </RadioGroup>
            </div>
          </div>
        </header>
        <div className="grid gap-3 md:grid-cols-2">{chartCards}</div>
        {!handoff ? (
          <button
            type="button"
            data-testid="suggest-cut"
            onClick={() => runScript("What should we cut?")}
            className="text-subtitle rounded-full border border-border px-3 py-1.5 transition-colors hover:bg-[var(--hover)]"
          >
            Suggested: “What should we cut?”
          </button>
        ) : (
          <p className="text-muted-foreground text-subtitle" data-testid="handoff-hint">
            Handoff active — adjust period and segment filters without another prompt.
          </p>
        )}
      </section>

      <aside className="flex min-h-[28rem] flex-col gap-3 lg:sticky lg:top-4 lg:self-start" aria-label="Agent thread">
        <Conversation className="min-h-0 flex-1 rounded-xl border border-border/60">
          {messages.map((message, index) => (
            <Message key={message.id} message={message} active={index === messages.length - 1 && status !== "ready"} />
          ))}
        </Conversation>
        <Composer status={status} onSend={onSend} onStop={() => setStatus("ready")} placeholder="Ask the mock agent…" />
      </aside>
    </div>
  )
}