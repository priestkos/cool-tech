const API_PORT = process.env.MEGAMEMORY_LAB_PORT ?? "8791";

const server = Bun.spawn(["bun", "run", "server/index.ts"], {
  cwd: import.meta.dir + "/..",
  env: { ...process.env, MEGAMEMORY_LAB_PORT: API_PORT },
  stdout: "inherit",
  stderr: "inherit",
});

const vite = Bun.spawn(["bun", "run", "vite"], {
  cwd: import.meta.dir + "/..",
  env: { ...process.env, MEGAMEMORY_LAB_PORT: API_PORT },
  stdout: "inherit",
  stderr: "inherit",
});

const shutdown = () => {
  server.kill();
  vite.kill();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

await Promise.race([server.exited, vite.exited]);
shutdown();