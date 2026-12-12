import "../server/configure-transformers.ts";
import type { KnowledgeDB } from "megamemory/dist/db.js";
import { describe, expect, test } from "bun:test";
import { createSseHub } from "../server/sse-hub.ts";

type ActiveNode = {
  id: string;
  name: string;
  kind: string;
  summary: string;
  parent_id: string | null;
  updated_at: string;
};

type ActiveEdge = {
  from_id: string;
  to_id: string;
  relation: string;
  description: string | null;
};

function liveDb() {
  const nodes: ActiveNode[] = [];
  const edges: ActiveEdge[] = [];
  const stats = { nodes: 0, edges: 0, removed: 0 };
  const kinds: Record<string, number> = {};
  const db = {
    getAllActiveNodes: () => nodes.map((node) => ({ ...node })),
    getAllEdges: () => edges.map((edge) => ({ ...edge })),
    getStats: () => ({ ...stats }),
    getKindsBreakdown: () => ({ ...kinds }),
  } as unknown as KnowledgeDB;
  return { nodes, edges, stats, kinds, db };
}

function expectSseHeaders(response: Response) {
  expect(response.headers.get("content-type")).toBe("text/event-stream");
  expect(response.headers.get("cache-control")).toBe("no-cache");
  expect(response.headers.get("access-control-allow-origin")).toBeNull();
}

type EventReader = {
  read: () => Promise<{ done: boolean; value?: Uint8Array }>;
  cancel: () => Promise<void>;
};

async function readEvent(reader: EventReader) {
  const { done, value } = await reader.read();
  if (done || value === undefined) {
    throw new Error("expected an SSE event");
  }
  const text = new TextDecoder().decode(value);
  expect(text.startsWith("data: ")).toBe(true);
  expect(text.endsWith("\n\n")).toBe(true);
  return JSON.parse(text.slice("data: ".length, text.length - 2)) as {
    type: string;
    data?: unknown;
  };
}

async function readEvents(reader: EventReader, count: number) {
  const events = [];
  for (let i = 0; i < count; i += 1) {
    events.push(await readEvent(reader));
  }
  return events;
}

function readerFor(response: Response): EventReader {
  if (response.body === null) {
    throw new Error("expected a response body");
  }
  return response.body.getReader();
}

describe("sse hub", () => {
  test("broadcasts add, update, and remove without a timer", async () => {
    const { nodes, edges, stats, kinds, db } = liveDb();
    const hub = createSseHub(db);
    hub.initializeSnapshot();

    const first = hub.openEventStream();
    expectSseHeaders(first);
    const reader1 = readerFor(first);
    let reader2: EventReader | undefined;

    try {
      expect(await readEvent(reader1)).toEqual({
        type: "init",
        data: {
          nodes: [],
          edges: [],
          stats: { nodes: 0, edges: 0, removed: 0 },
          kinds: {},
        },
      });

      const second = hub.openEventStream();
      expectSseHeaders(second);
      const secondReader = readerFor(second);
      reader2 = secondReader;
      expect(await readEvent(secondReader)).toEqual({
        type: "init",
        data: {
          nodes: [],
          edges: [],
          stats: { nodes: 0, edges: 0, removed: 0 },
          kinds: {},
        },
      });

      nodes.push({
        id: "p",
        name: "P",
        kind: "module",
        summary: "primary",
        parent_id: "root",
        updated_at: "t1",
      });
      edges.push({
        from_id: "p",
        to_id: "q",
        relation: "depends_on",
        description: "p depends on q",
      });
      stats.nodes = 1;
      stats.edges = 1;
      stats.removed = 0;
      kinds.module = 1;
      hub.detectChanges();

      const added = [
        {
          type: "node_added",
          data: {
            id: "p",
            name: "P",
            kind: "module",
            summary: "primary",
            parent_id: "root",
            edge_count: 1,
          },
        },
        {
          type: "edge_added",
          data: {
            from: "p",
            to: "q",
            relation: "depends_on",
            description: "p depends on q",
          },
        },
        {
          type: "stats",
          data: {
            nodes: 1,
            edges: 1,
            removed: 0,
            kinds: { module: 1 },
          },
        },
      ];
      const firstAdded = await readEvents(reader1, 3);
      const secondAdded = await readEvents(secondReader, 3);
      expect(firstAdded).toEqual(added);
      expect(secondAdded).toEqual(added);
      expect(firstAdded.map((event) => event.type)).toEqual([
        "node_added",
        "edge_added",
        "stats",
      ]);

      nodes[0].updated_at = "t2";
      stats.removed = 4;
      hub.detectChanges();
      const updated = [
        {
          type: "node_updated",
          data: {
            id: "p",
            name: "P",
            kind: "module",
            summary: "primary",
          },
        },
        {
          type: "stats",
          data: {
            nodes: 1,
            edges: 1,
            removed: 4,
            kinds: { module: 1 },
          },
        },
      ];
      expect(await readEvents(reader1, 2)).toEqual(updated);
      expect(await readEvents(secondReader, 2)).toEqual(updated);

      edges.splice(0, 1);
      stats.edges = 0;
      hub.detectChanges();
      const removedEdge = [
        {
          type: "edge_removed",
          data: { from: "p", to: "q", relation: "depends_on" },
        },
        {
          type: "stats",
          data: {
            nodes: 1,
            edges: 0,
            removed: 4,
            kinds: { module: 1 },
          },
        },
      ];
      expect(await readEvents(reader1, 2)).toEqual(removedEdge);
      expect(await readEvents(secondReader, 2)).toEqual(removedEdge);

      nodes.splice(0, 1);
      stats.nodes = 0;
      stats.removed = 5;
      delete kinds.module;
      hub.detectChanges();
      const removedNode = [
        { type: "node_removed", data: { id: "p" } },
        {
          type: "stats",
          data: {
            nodes: 0,
            edges: 0,
            removed: 5,
            kinds: {},
          },
        },
      ];
      expect(await readEvents(reader1, 2)).toEqual(removedNode);
      expect(await readEvents(secondReader, 2)).toEqual(removedNode);

      hub.heartbeat();
      expect(await readEvent(reader1)).toEqual({ type: "heartbeat" });
      expect(await readEvent(secondReader)).toEqual({ type: "heartbeat" });

      expect(() => hub.closeAll()).not.toThrow();
    } finally {
      await reader1.cancel();
      await reader2?.cancel();
    }
  });
});
