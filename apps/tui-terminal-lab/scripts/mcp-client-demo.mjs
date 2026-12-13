#!/usr/bin/env node
/**
 * Lists MCP tools from `node src/apps/picker.ts mcp` (stdio JSON-RPC).
 * Start the picker in another terminal with `npm run picker` so snapshot/act can reach it.
 */
import { spawn } from "node:child_process"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const node =
  process.env.TUI_TERMINAL_LAB_NODE ??
  process.env.NODE_24 ??
  "/home/ubuntu/.nvm/versions/node/v24.23.0/bin/node"

function rpc(id, method, params = {}) {
  return `${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`
}

const child = spawn(node, [join(root, "src/apps/picker.ts"), "mcp"], {
  cwd: root,
  stdio: ["pipe", "pipe", "inherit"],
})

let buffer = ""
const replies = []

child.stdout.on("data", (chunk) => {
  buffer += String(chunk)
  let end = buffer.indexOf("\n")
  while (end >= 0) {
    const line = buffer.slice(0, end).trim()
    buffer = buffer.slice(end + 1)
    if (line) {
      replies.push(JSON.parse(line))
    }
    end = buffer.indexOf("\n")
  }
})

child.stdin.write(rpc(1, "initialize", { protocolVersion: "2025-06-18", capabilities: {} }))
child.stdin.write(
  rpc(2, "tools/list", {}),
)

setTimeout(() => {
  child.stdin.end()
}, 300)

child.on("close", (code) => {
  const init = replies.find((r) => r.id === 1)
  const tools = replies.find((r) => r.id === 2)
  console.log(
    JSON.stringify(
      {
        exitCode: code,
        server: init?.result?.serverInfo,
        tools: tools?.result?.tools?.map((t) => t.name),
        note: "Run `npm run picker` in another terminal before using snapshot or act against the live app.",
      },
      null,
      2,
    ),
  )
  process.exit(tools?.result?.tools?.length === 2 ? 0 : 1)
})