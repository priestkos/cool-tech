import { randomBytes, timingSafeEqual } from "node:crypto";
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, lstatSync } from "node:fs";
import path from "node:path";
import type { Plugin, Connect } from "vite";
import type { ServerResponse } from "node:http";
import { accessAgentFile, resolveInsideAgentRoot } from "./agent-path";

const agentRoot = path.resolve(process.cwd(), "agent");

type TreeNode = {
  name: string;
  path: string;
  kind: "file" | "directory";
  children?: TreeNode[];
};

function buildTree(dir: string, base = agentRoot): TreeNode[] {
  const entries = readdirSync(dir).sort();
  const nodes: TreeNode[] = [];
  for (const name of entries) {
    const full = path.join(dir, name);
  const rel = path.relative(base, full);
    const stat = lstatSync(full);
    if (stat.isSymbolicLink()) continue;
    if (stat.isDirectory()) {
      nodes.push({
        name,
        path: rel,
        kind: "directory",
        children: buildTree(full, base),
      });
    } else {
      nodes.push({ name, path: rel, kind: "file" });
    }
  }
  return nodes;
}

const MAX_BODY_BYTES = 1024 * 1024;
class BodyTooLarge extends Error {}

function readJsonBody(req: Connect.IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let failed = false;
    req.on("data", (chunk) => {
      if (failed) return;
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        failed = true;
        chunks.length = 0;
        reject(new BodyTooLarge("Request body too large"));
        return;
      }
      chunks.push(Buffer.from(chunk));
    });
    req.on("end", () => {
      if (failed) return;
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw.length > 0 ? JSON.parse(raw) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(payload));
}

function killEveDevServer(): { killed: boolean; detail: string } {
  try {
    const output = execSync("ps -eo pid,cmd | grep -E 'eve dev' | grep -v grep || true", {
      encoding: "utf8",
    });
    const lines = output
      .trim()
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      return { killed: false, detail: "No eve dev process found (it may restart on the next chat request)." };
    }
    for (const line of lines) {
      const pid = Number.parseInt(line.split(/\s+/)[0] ?? "", 10);
      if (Number.isFinite(pid)) {
        try {
          process.kill(pid, "SIGKILL");
        } catch {
          // ignore individual pid failures
        }
      }
    }
    return { killed: true, detail: `Sent SIGKILL to ${lines.length} eve dev process(es). Vite will respawn on demand.` };
  } catch (error) {
    return { killed: false, detail: error instanceof Error ? error.message : "Unknown kill error" };
  }
}

export function eveAgentLabPlugin(): Plugin {
  const token = randomBytes(32).toString("hex");
  let activeWrites = 0;
  const writes: number[] = [];
  const MAX_ACTIVE_WRITES = 8;
  const MAX_WRITES_PER_MINUTE = 120;
  return {
    name: "eve-agent-lab",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/lab/api/")) {
          next();
          return;
        }

        const url = new URL(req.url, "http://localhost");
        if (req.method === "GET" && url.pathname === "/lab/api/session-token") {
          const host = req.headers.host ?? "";
          const origin = req.headers.origin;
          try {
            const parsed = new URL(`http://${host}`);
            if (parsed.host !== host || !["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname) || (origin && origin !== `http://${host}`)) throw new Error("Forbidden");
          } catch { sendJson(res, 403, { error: "Forbidden" }); return; }
          res.setHeader("cache-control", "no-store");
          sendJson(res, 200, { token });
          return;
        }
        if (req.method !== "GET" && req.method !== "HEAD") {
          const host = req.headers.host ?? "";
          const origin = req.headers.origin;
          let validHost = false;
          try {
            const parsed = new URL(`http://${host}`);
            validHost = parsed.host === host && ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
          } catch { /* reject */ }
          if (!validHost || (origin && origin !== `http://${host}`)) {
            sendJson(res, 403, { error: "Forbidden" });
            return;
          }
          if (req.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
            sendJson(res, 415, { error: "Expected application/json" });
            return;
          }
          const supplied = req.headers["x-lab-token"];
          if (typeof supplied !== "string" || !/^[0-9a-f]{64}$/.test(supplied) || !timingSafeEqual(Buffer.from(supplied), Buffer.from(token))) {
            sendJson(res, 403, { error: "Invalid session token" });
            return;
          }
          const now = Date.now();
          while (writes.length && writes[0]! <= now - 60_000) writes.shift();
          if (writes.length >= MAX_WRITES_PER_MINUTE || activeWrites >= MAX_ACTIVE_WRITES) {
            sendJson(res, 429, { error: "Too many requests" });
            return;
          }
          writes.push(now);
          activeWrites++;
          let released = false;
          const release = () => { if (!released) { released = true; activeWrites--; } };
          res.once("finish", release);
          res.once("close", release);
          req.setTimeout(30_000, () => req.destroy());
        }

        if (req.method === "GET" && url.pathname === "/lab/api/agent-tree") {
          sendJson(res, 200, { tree: buildTree(agentRoot) });
          return;
        }

        if (req.method === "GET" && url.pathname === "/lab/api/agent-file") {
          const rel = url.searchParams.get("path") ?? "instructions.md";
          const resolved = resolveInsideAgentRoot(agentRoot, rel);
          if (!resolved.ok) {
            sendJson(res, 403, { error: resolved.error });
            return;
          }
          try {
            sendJson(res, 200, { path: rel, content: accessAgentFile(agentRoot, rel) });
          } catch {
            sendJson(res, 403, { error: "Unsafe or unavailable agent file" });
          }
          return;
        }

        if (req.method === "PUT" && url.pathname === "/lab/api/agent-file") {
          try {
            const body = (await readJsonBody(req)) as { path?: string; content?: string };
            const rel = body.path ?? "instructions.md";
            const content = body.content ?? "";
            const resolved = resolveInsideAgentRoot(agentRoot, rel);
            if (!resolved.ok) {
              sendJson(res, 403, { error: resolved.error });
              return;
            }
            try {
              accessAgentFile(agentRoot, rel, content);
            } catch {
              sendJson(res, 403, { error: "Unsafe or unavailable agent file" });
              return;
            }
            sendJson(res, 200, { ok: true, path: rel });
          } catch (error) {
            res.setHeader("connection", "close");
            sendJson(res, error instanceof BodyTooLarge ? 413 : 400, { error: error instanceof Error ? error.message : "Bad request" });
          }
          return;
        }

        if (req.method === "GET" && url.pathname === "/lab/api/traces") {
          const tracePath = path.join(process.cwd(), ".eve", "lab-spans.json");
          const stepPath = path.join(process.cwd(), ".eve", "lab-step-log.json");
          sendJson(res, 200, {
            spans: existsSync(tracePath) ? JSON.parse(readFileSync(tracePath, "utf8")) : { spans: [] },
            steps: existsSync(stepPath) ? JSON.parse(readFileSync(stepPath, "utf8")) : { entries: [] },
          });
          return;
        }

        if (req.method === "POST" && url.pathname === "/lab/api/reset-steps") {
          const stepPath = path.join(process.cwd(), ".eve", "lab-step-log.json");
          mkdirSync(path.dirname(stepPath), { recursive: true });
          writeFileSync(stepPath, JSON.stringify({ entries: [] }, null, 2), "utf8");
          sendJson(res, 200, { ok: true });
          return;
        }

        if (req.method === "POST" && url.pathname === "/lab/api/simulate-crash") {
          sendJson(res, 200, killEveDevServer());
          return;
        }

        if (req.method === "POST" && url.pathname === "/lab/api/runtime") {
          try {
            const body = (await readJsonBody(req)) as {
              useMock?: boolean;
              model?: string;
              apiKey?: string;
            };
            const runtimePath = path.join(process.cwd(), ".eve", "lab-runtime.json");
            mkdirSync(path.dirname(runtimePath), { recursive: true });
            writeFileSync(
              runtimePath,
              JSON.stringify(
                {
                  useMock: body.useMock !== false,
                  model: body.model ?? "openai/gpt-5.4-mini",
                  apiKey: body.apiKey ?? "",
                },
                null,
                2,
              ),
              "utf8",
            );
            sendJson(res, 200, { ok: true, note: "Restart eve dev (use Simulate crash) to pick up runtime model changes." });
          } catch (error) {
            res.setHeader("connection", "close");
            sendJson(res, error instanceof BodyTooLarge ? 413 : 400, { error: error instanceof Error ? error.message : "Bad request" });
          }
          return;
        }

        if (req.method === "GET" && url.pathname === "/lab/api/about") {
          sendJson(res, 200, {
            eve: "1.0.0",
            ai: "7.0.172",
            license: "Apache-2.0",
            nodeRequired: ">=24",
            eveDevUrl: process.env.EVE_BASE_URL ?? null,
          });
          return;
        }

        sendJson(res, 404, { error: "Not found" });
      });
    },
  };
}