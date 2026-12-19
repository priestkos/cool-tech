import { existsSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"

/** TLA-ts host recording requires Node major version 26 (see tla `REFERENCE_NODE`). */
export function resolveNode26Bin(): string | undefined {
  const fromEnv = process.env.TLA_TS_NODE_BIN
  if (fromEnv && existsSync(fromEnv)) return fromEnv

  const home = homedir()
  const candidates = [
    join(home, ".nvm/versions/node/v26.15.1/bin/node"),
    join(home, ".nvm/versions/node/v26.14.0/bin/node"),
    "/usr/local/bin/node26",
  ]

  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate
  }

  return undefined
}