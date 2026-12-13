import { agentTools } from "tui/agent"

/** MCP tool names exposed by `tui/agent` for terminal apps with `agentServer`. */
export function listAgentToolNames(): string[] {
  return agentTools.map((tool) => tool.name)
}

export function agentToolSchemas(): { name: string; required: string[] }[] {
  return agentTools.map((tool) => ({
    name: tool.name,
    required: [...((tool.inputSchema.required as string[] | undefined) ?? [])],
  }))
}