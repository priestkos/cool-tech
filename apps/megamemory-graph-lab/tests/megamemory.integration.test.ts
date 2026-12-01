import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import "../server/configure-transformers.ts";
import { KnowledgeDB } from "megamemory/dist/db.js";
import {
  EMBEDDING_DIM,
  embed,
  initializeEmbeddings,
} from "megamemory/dist/embeddings.js";
import { env } from "@xenova/transformers";
import {
  createConcept,
  getConcept,
  link,
  listRoots,
  makeId,
  understand,
  updateConcept,
} from "megamemory/dist/tools.js";
import { seedSampleGraph } from "../server/seed-sample.ts";

const appRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

function tempDbPath(): string {
  return path.join(appRoot, ".megamemory", `test-${crypto.randomUUID()}.db`);
}

describe("megamemory@1.6.2 real package", () => {
  test("createConcept uses official makeId slug rules", async () => {
    expect(makeId("Hello World")).toBe("hello-world");
    expect(makeId("API Layer", "todo-web-app")).toBe("todo-web-app/api-layer");

    const dbPath = tempDbPath();
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const db = new KnowledgeDB(dbPath);
  try {
      await initializeEmbeddings();
      await createConcept(db, {
        name: "Probe Feature",
        kind: "feature",
        summary: "Integration test root concept for slug verification.",
      });
      const concept = getConcept(db, { id: "probe-feature" });
      expect(concept.id).toBe("probe-feature");
      const { roots } = listRoots(db);
      expect(roots.some((r) => r.id === "probe-feature")).toBe(true);
    } finally {
      db.close();
      fs.unlinkSync(dbPath);
    }
  });

  test("updateConcept and link surface in NodeWithContext", async () => {
    const dbPath = tempDbPath();
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const db = new KnowledgeDB(dbPath);
    try {
      await initializeEmbeddings();
      await seedSampleGraph(db);
      await updateConcept(db, {
        id: "todo-web-app",
        changes: {
          summary: "Updated todo feature summary for integration test.",
        },
      });
      const updated = getConcept(db, { id: "todo-web-app" });
      expect(updated.summary).toContain("Updated todo feature");

      const withEdge = getConcept(db, {
        id: "todo-web-app/api-layer",
      });
      expect(
        withEdge.edges.some(
          (e) => e.relation === "depends_on" && e.to === "todo-web-app/auth-module",
        ),
      ).toBe(true);

      link(db, {
        from: "todo-web-app",
        to: "repository-pattern",
        relation: "connects_to",
        description: "Test-only extra edge",
      });
      const root = getConcept(db, { id: "todo-web-app" });
      expect(
        root.edges.some(
          (e) => e.relation === "connects_to" && e.to === "repository-pattern",
        ),
      ).toBe(true);
    } finally {
      db.close();
      fs.unlinkSync(dbPath);
    }
  });

  test("understand returns ranked seeded hits offline", async () => {
    const dbPath = tempDbPath();
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const db = new KnowledgeDB(dbPath);
    try {
      await initializeEmbeddings();
      await seedSampleGraph(db);
      const { matches } = await understand(db, {
        query: "sqlite local persistence todos",
        top_k: 3,
      });
      expect(matches.length).toBeGreaterThan(0);
      expect(matches[0].similarity).toBeGreaterThan(0);
      expect(matches.some((m) => m.id === "sqlite-persistence")).toBe(true);
    } finally {
      db.close();
      fs.unlinkSync(dbPath);
    }
  });

  test("embeddings are 384-dim with remote models disabled", async () => {
    expect(env.allowRemoteModels).toBe(false);
    await initializeEmbeddings();
    const buffer = await embed("feature: Offline — verify 384-dim embedding.");
    expect(buffer.length).toBe(EMBEDDING_DIM * Float32Array.BYTES_PER_ELEMENT);
  });
});

describe("vendored explorer assets", () => {
  test("official explorer HTML has no CDN or HF script tags", () => {
    const html = fs.readFileSync(
      path.join(appRoot, "vendor/explorer/index.html"),
      "utf-8",
    );
    expect(html).toContain("/api/graph");
    expect(html).not.toMatch(/cdnjs|jsdelivr|huggingface/i);
    expect(html).toContain('/vendor/d3/d3.min.js');
  });

  test("vendored d3 and onnx hashes match pins", () => {
    const d3Path = path.join(appRoot, "vendor/d3/d3.min.js");
    const onnxPath = path.join(
      appRoot,
      "vendor/models/Xenova/all-MiniLM-L6-v2/onnx/model_quantized.onnx",
    );
    const d3Hash = createHash("sha256")
      .update(fs.readFileSync(d3Path))
      .digest("hex");
    const onnxHash = createHash("sha256")
      .update(fs.readFileSync(onnxPath))
      .digest("hex");
    expect(d3Hash).toBe(
      "f2094bbf6141b359722c4fe454eb6c4b0f0e42cc10cc7af921fc158fceb86539",
    );
    expect(onnxHash).toBe(
      "afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1",
    );
  });
});