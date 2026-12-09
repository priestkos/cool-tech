import { afterAll, beforeAll, expect, test } from "bun:test";
import { createServer, type ViteDevServer } from "vite";
import { mkdtempSync, symlinkSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { eveAgentLabPlugin } from "./vite-lab-plugin";

let server: ViteDevServer;
let base: string;

beforeAll(async () => {
  server = await createServer({ configFile: false, plugins: [eveAgentLabPlugin()], server: { host: "127.0.0.1", port: 0 }, logLevel: "silent" });
  await server.listen();
  const address = server.httpServer?.address();
  if (!address || typeof address === "string") throw new Error("server did not start");
  base = `http://127.0.0.1:${address.port}`;
});
afterAll(async () => { await server?.close(); });

test("refuses a cross-site text/plain write", async () => {
  const response = await fetch(`${base}/lab/api/runtime`, {
    method: "POST", headers: { origin: "https://attacker.example", "content-type": "text/plain" }, body: "{}",
  });
  expect(response.status).toBe(403);
});

test("same-origin JSON file write succeeds with token", async () => {
  const name = `test-file-${crypto.randomUUID()}.txt`;
  const file = path.join(process.cwd(), "agent", name);
  writeFileSync(file, "original");
  try {
    const { token } = await (await fetch(`${base}/lab/api/session-token`)).json() as { token: string };
    const response = await fetch(`${base}/lab/api/agent-file`, {
      method: "PUT", headers: { origin: base, "content-type": "application/json", "x-lab-token": token },
      body: JSON.stringify({path: name, content: "updated"}),
    });
    expect(response.status).toBe(200);
    expect(await Bun.file(file).text()).toBe("updated");
  } finally { rmSync(file, { force: true }); }
});

test("refuses oversized JSON before parsing", async () => {
  const { token } = await (await fetch(`${base}/lab/api/session-token`)).json() as { token: string };
  const response = await fetch(`${base}/lab/api/runtime`, {
    method: "POST", headers: { "content-type": "application/json", "x-lab-token": token }, body: JSON.stringify({ model: "x".repeat(2 * 1024 * 1024) }),
  });
  expect(response.status).toBe(413);
});

test("refuses a local JSON write without a session token", async () => {
  const response = await fetch(`${base}/lab/api/runtime`, {
    method: "POST", headers: { "content-type": "application/json" }, body: "{}",
  });
  expect(response.status).toBe(403);
});

test("refuses a symlink inside agent that points outside", async () => {
  const outside = mkdtempSync(path.join(tmpdir(), "eve-path-test-"));
  const linkName = `test-link-${crypto.randomUUID()}`;
  const link = path.join(process.cwd(), "agent", linkName);
  try {
    writeFileSync(path.join(outside, "secret.txt"), "not available");
    symlinkSync(outside, link);
    const response = await fetch(`${base}/lab/api/agent-file?path=${encodeURIComponent(`${linkName}/secret.txt`)}`);
    expect(response.status).toBe(403);
  } finally { rmSync(link, { force: true }); rmSync(outside, { recursive: true, force: true }); }
});

test("tree does not traverse symlinks outside the agent directory", async () => {
  const outside = mkdtempSync(path.join(tmpdir(), "eve-tree-test-"));
  const name = `test-link-${crypto.randomUUID()}`;
  const link = path.join(process.cwd(), "agent", name);
  try {
    writeFileSync(path.join(outside, "outside-secret.txt"), "not available");
    symlinkSync(outside, link);
    const response = await fetch(`${base}/lab/api/agent-tree`);
    const data = await response.text();
    expect(data).not.toContain("outside-secret.txt");
  } finally { rmSync(link, { force: true }); rmSync(outside, { recursive: true, force: true }); }
});
