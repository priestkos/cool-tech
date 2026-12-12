import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "./configure-transformers.ts";
import { KnowledgeDB } from "megamemory/dist/db.js";
import { initializeEmbeddings } from "megamemory/dist/embeddings.js";
import { getConcept, listRoots, understand } from "megamemory/dist/tools.js";
import {
  ensureDbDirectory,
  removeDbFile,
  resolveDbPath,
} from "./db-path.ts";
import {
  type ExplorerApiState,
  handleExplorerApi,
} from "./explorer-api.ts";
import { createSseHub } from "./sse-hub.ts";
import { createLocalSession } from "./local-session.ts";
import { seedSampleGraph } from "./seed-sample.ts";

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HOST = process.env.MEGAMEMORY_LAB_HOST ?? "127.0.0.1";
if (!["127.0.0.1", "localhost", "::1"].includes(HOST)) {
  throw new Error("MEGAMEMORY_LAB_HOST must be a loopback address");
}
const PORT = Number(process.env.MEGAMEMORY_LAB_PORT ?? "8791");
const session = createLocalSession();
const canReset = process.env.MEGAMEMORY_DB_PATH === undefined;

const explorerHtml = fs.readFileSync(
  path.join(appRoot, "vendor/explorer/index.html"),
  "utf-8",
);
const d3Js = fs.readFileSync(path.join(appRoot, "vendor/d3/d3.min.js"));

let dbPath = resolveDbPath();
ensureDbDirectory(dbPath);

let db = new KnowledgeDB(dbPath);
let sseHub = createSseHub(db);
sseHub.initializeSnapshot();

const apiState: ExplorerApiState = {
  db,
  embeddingsReady: false,
  embeddingInitError: null,
};

async function ensureEmbeddings(): Promise<void> {
  if (apiState.embeddingsReady) return;
  await initializeEmbeddings();
  apiState.embeddingsReady = true;
  apiState.embeddingInitError = null;
}

async function bootstrapDatabase(): Promise<void> {
  const stats = db.getStats();
  if (stats.nodes === 0) {
    await ensureEmbeddings();
    await seedSampleGraph(db);
    sseHub.initializeSnapshot();
  }
}

async function resetDatabase(): Promise<void> {
  db.close();
  sseHub.closeAll();
  removeDbFile(dbPath);
  ensureDbDirectory(dbPath);
  db = new KnowledgeDB(dbPath);
  sseHub = createSseHub(db);
  apiState.db = db;
  await ensureEmbeddings();
  await seedSampleGraph(db);
  sseHub.initializeSnapshot();
}

console.log("Loading embedding model (offline vendored MiniLM)…");
try {
  await ensureEmbeddings();
  console.log("Embedding model ready.");
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  apiState.embeddingInitError = message;
  console.error(`Embedding init failed: ${message}`);
  process.exit(1);
}

await bootstrapDatabase();

const pollInterval = setInterval(() => sseHub.detectChanges(), 1500);
const heartbeatInterval = setInterval(() => sseHub.heartbeat(), 30_000);

const server = Bun.serve({
  hostname: HOST,
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);
    if (!session.acceptsRequest(req)) {
      return Response.json({ error: "Untrusted Host or Origin" }, { status: 403 });
    }

    if (
      url.pathname === "/vendor/d3/d3.min.js" &&
      req.method === "GET"
    ) {
      return new Response(d3Js, {
        headers: {
          "Content-Type": "application/javascript; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }

    if (url.pathname === "/" && req.method === "GET") {
      return new Response(explorerHtml, {
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }

    if (url.pathname === "/api/events" && req.method === "GET") {
      if (!session.acceptsToken(url.searchParams.get("token"))) {
        return Response.json({ error: "Invalid session token" }, { status: 403 });
      }
      return sseHub.openEventStream();
    }

    if (url.pathname === "/api/lab/session" && req.method === "GET") {
      return Response.json(
        { token: session.token, canReset },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    if (url.pathname === "/api/lab/health" && req.method === "GET") {
      const stats = db.getStats();
      return Response.json({
        ok: true,
        dbPath,
        embeddingsReady: apiState.embeddingsReady,
        stats,
        offline: true,
      });
    }

    if (url.pathname === "/api/lab/roots" && req.method === "GET") {
      return Response.json(listRoots(db));
    }

    if (url.pathname === "/api/lab/search" && req.method === "GET") {
      const query = (url.searchParams.get("q") ?? "").trim();
      const topK = Number.parseInt(url.searchParams.get("top_k") ?? "6", 10);
      if (!query) {
        return Response.json({ matches: [] });
      }
      const results = await understand(db, {
        query,
        top_k: Number.isFinite(topK) ? topK : 6,
      });
      return Response.json(results);
    }

    if (url.pathname.startsWith("/api/lab/concept/") && req.method === "GET") {
      const id = decodeURIComponent(
        url.pathname.slice("/api/lab/concept/".length),
      );
      return Response.json(getConcept(db, { id }));
    }

    if (url.pathname === "/api/lab/reset" && req.method === "POST") {
      if (!session.acceptsToken(req.headers.get("x-lab-token"))) {
        return Response.json({ error: "Invalid session token" }, { status: 403 });
      }
      if (!canReset) {
        return Response.json({ error: "Reset is disabled for an externally configured database" }, { status: 403 });
      }
      await resetDatabase();
      return Response.json({ ok: true, message: "Sample graph re-seeded." });
    }

    const explorerResponse = await handleExplorerApi(apiState, req);
    if (explorerResponse.status !== 404) {
      return explorerResponse;
    }

    return new Response("Not found", { status: 404 });
  },
});

console.log(
  `MegaMemory lab API + official explorer on http://${HOST}:${server.port}`,
);
console.log(`SQLite: ${dbPath}`);

function shutdown() {
  clearInterval(pollInterval);
  clearInterval(heartbeatInterval);
  sseHub.closeAll();
  db.close();
  server.stop();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);