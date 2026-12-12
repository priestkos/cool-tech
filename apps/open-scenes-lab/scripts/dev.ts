const DIRECTOR_PORT = process.env.OPEN_SCENES_DIRECTOR_PORT ?? '8731'
const viteEnv = {
  ...process.env,
  OPEN_SCENES_DIRECTOR_URL: `http://127.0.0.1:${DIRECTOR_PORT}`,
}

const director = Bun.spawn(['node', 'vendor/open-scenes/server/director.mjs'], {
  cwd: import.meta.dir + '/..',
  env: {
    ...process.env,
    PORT: DIRECTOR_PORT,
    HOST: '127.0.0.1',
    ENABLE_DEBUG: '1',
  },
  stdout: 'inherit',
  stderr: 'inherit',
})

const vite = Bun.spawn(['bun', 'run', 'vite'], {
  cwd: import.meta.dir + '/..',
  env: viteEnv,
  stdout: 'inherit',
  stderr: 'inherit',
})

const shutdown = () => {
  director.kill()
  vite.kill()
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

await Promise.race([director.exited, vite.exited])
shutdown()