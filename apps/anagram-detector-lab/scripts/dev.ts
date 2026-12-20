const API_PORT = process.env.ANAGRAM_LAB_API_PORT ?? "5199"
const root = `${import.meta.dir}/..`
const python = process.env.ANAGRAM_LAB_PYTHON ?? `${root}/.venv/bin/python`

const api = Bun.spawn([python, "-m", "server"], {
  cwd: root,
  env: { ...process.env, ANAGRAM_LAB_API_PORT: API_PORT },
  stdout: "inherit",
  stderr: "inherit",
})

const vite = Bun.spawn(["bun", "run", "vite"], {
  cwd: root,
  env: { ...process.env, ANAGRAM_LAB_API_PORT: API_PORT },
  stdout: "inherit",
  stderr: "inherit",
})

const shutdown = () => {
  api.kill()
  vite.kill()
  process.exit(0)
}

process.on("SIGINT", shutdown)
process.on("SIGTERM", shutdown)

await Promise.race([api.exited, vite.exited])
shutdown()