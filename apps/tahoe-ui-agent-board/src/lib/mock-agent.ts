import type { UIMessage } from "ai"
import { DEFAULT_CHART_ORDER, type ChartId } from "./growth-data"

export function userMessage(text: string): UIMessage {
  return {
    id: crypto.randomUUID(),
    role: "user",
    parts: [{ type: "text", text }],
  }
}

export function assistantCutReply(): UIMessage {
  return {
    id: crypto.randomUUID(),
    role: "assistant",
    parts: [
      {
        type: "text",
        text:
          "Paid CAC is climbing faster than activation. I moved **Cost per customer** to the top and highlighted the last four weeks.\n\nTry **12 weeks** and filter to **Enterprise** — if CAC stays elevated, trim paid social before cutting product spend.",
      },
    ],
  }
}

export function assistantHello(): UIMessage {
  return {
    id: crypto.randomUUID(),
    role: "assistant",
    parts: [
      {
        type: "text",
        text:
          "Growth board is live with sample data. Ask **“What should we cut?”** and I will promote the CAC chart — then you can change period and segment filters directly.",
      },
    ],
  }
}

export function promoteCostChart(order: ChartId[]): ChartId[] {
  const target: ChartId = "cost-per-customer"
  return [target, ...order.filter((id) => id !== target)]
}

export function isCutPrompt(text: string): boolean {
  return /what should we cut\?*/i.test(text.trim())
}

export const seedMessages: UIMessage[] = [assistantHello()]

export const initialChartOrder = [...DEFAULT_CHART_ORDER]