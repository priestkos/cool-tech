import { existsSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"

const API_PORT = process.env.TLA_TS_LAB_API_PORT ?? "3951"
const defaultNode26 = join(homedir(), ".nvm/versions/node/v26.15.1/bin/node")
const nodeBin =
  process.env.TLA_TS_NODE_BIN ??
  (existsSync(defaultNode26) ? defaultNode26 : process.env.TLA_TS_NODE_BIN)

const server = Bun.spawn(["bun", "server/index.ts"], {
  cwd: import.meta.dir + "/..",
  env: { ...process.env, TLA_TS_LAB_API_PORT: API_PORT, TLA_TS_NODE_BIN: nodeBin },
  stdout: "inherit",
  stderr: "inherit",
})

const vite = Bun.spawn(["bun", "run", "vite"], {
  cwd: import.meta.dir + "/..",
  env: { ...process.env, TLA_TS_LAB_API_PORT: API_PORT },
  stdout: "inherit",
  stderr: "inherit",
})

const shutdown = () => {
  server.kill()
  vite.kill()
  process.exit(0)
}

process.on("SIGINT", shutdown)
process.on("SIGTERM", shutdown)

await Promise.race([server.exited, vite.exited])
shutdown()