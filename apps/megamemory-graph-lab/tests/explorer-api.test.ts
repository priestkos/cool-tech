import "../server/configure-transformers.ts";
import { handleExplorerApi, type ExplorerApiState } from "../server/explorer-api.ts";
import type { KnowledgeDB } from "megamemory/dist/db.js";
import { describe, expect, test } from "bun:test";

type TimelineEntry = {
  seq: number;
  timestamp: string;
  tool: string;
  params: unknown;
  result_summary: string;
  is_write: boolean;
  is_error: boolean;
  affected_ids: string[];
};

const GRAPH = {
  nodes: [
    {
      id: "p",
      name: "P",
      kind: "module",
      summary: "p sum",
      parent_id: null,
      edge_count: 2,
    },
    {
      id: "q",
      name: "Q",
      kind: "feature",
      summary: "q sum",
      parent_id: "p",
      edge_count: 1,
    },
    {
      id: "orphan",
      name: "Orphan",
      kind: "decision",
      summary: "alone",
      parent_id: null,
      edge_count: 1,
    },
  ],
  edges: [
    { from: "p", to: "q", relation: "depends_on", description: "needs q" },
    { from: "p", to: "orphan", relation: "calls", description: "calls orphan" },
  ],
};

const TIMESTAMP_ROWS: TimelineEntry[] = [
  {
    seq: 1,
    timestamp: "2020-01-01T00:00:00.000Z",
    tool: "create_concept",
    params: { id: "z", kind: "module", parent_id: "m" },
    result_summary: "created z",
    is_write: true,
    is_error: false,
    affected_ids: ["z"],
  },
  {
    seq: 2,
    timestamp: "2020-01-02T00:00:00.000Z",
    tool: "create_concept",
    params: { id: "a", kind: "decision", parent_id: null },
    result_summary: "created a",
    is_write: true,
    is_error: false,
    affected_ids: ["a"],
  },
  {
    seq: 3,
    timestamp: "2020-06-01T00:00:00.000Z",
    tool: "create_concept",
    params: { id: "b", kind: "feature", parent_id: null },
    result_summary: "created b",
    is_write: true,
    is_error: false,
    affected_ids: ["b"],
  },
  {
    seq: 4,
    timestamp: "2020-06-01T00:00:00.000Z",
    tool: "create_concept",
    params: { id: "m", kind: "feature", parent_id: null },
    result_summary: "created m",
    is_write: true,
    is_error: false,
    affected_ids: ["m"],
  },
  {
    seq: 5,
    timestamp: "2020-06-01T00:00:00.000Z",
    tool: "update_concept",
    params: { id: "z" },
    result_summary: "updated z",
    is_write: true,
    is_error: false,
    affected_ids: ["z"],
  },
  {
    seq: 6,
    timestamp: "2020-06-01T00:00:00.000Z",
    tool: "remove_concept",
    params: { id: "a" },
    result_summary: "removed a",
    is_write: true,
    is_error: false,
    affected_ids: ["a"],
  },
];

function withSeq(entry: TimelineEntry, seq: number): TimelineEntry {
  return { ...entry, seq };
}

function tickOf(entry: TimelineEntry) {
  return {
    seq: entry.seq,
    timestamp: entry.timestamp,
    tool: entry.tool,
    result_summary: entry.result_summary,
  };
}

function api(state: ExplorerApiState, path: string, method = "GET") {
  return handleExplorerApi(state, new Request(`http://127.0.0.1${path}`, { method }));
}

function graphState() {
  const nodeLookups: string[] = [];
  const nodesAt: string[] = [];
  const edgesAt: string[] = [];
  const activeNodes = [
    { id: "p", name: "P", kind: "module", summary: "p sum", parent_id: null },
    { id: "q", name: "Q", kind: "feature", summary: "q sum", parent_id: "p" },
    { id: "orphan", name: "Orphan", kind: "decision", summary: "alone", parent_id: null },
  ];
  const activeEdges = [
    { from_id: "p", to_id: "q", relation: "depends_on", description: "needs q" },
    { from_id: "p", to_id: "orphan", relation: "calls", description: "calls orphan" },
  ];
  const db = {
    getAllActiveNodes: () => activeNodes,
    getAllEdges: () => activeEdges,
    getNode(id: string) {
      nodeLookups.push(id);
      return undefined;
    },
    getStats: () => ({ nodes: 9, edges: 8, removed: 7 }),
    getKindsBreakdown: () => ({ module: 4, feature: 3, decision: 2 }),
    getNodesAtTime(timestamp: string) {
      nodesAt.push(timestamp);
      return activeNodes;
    },
    getEdgesAtTime(timestamp: string) {
      edgesAt.push(timestamp);
      return activeEdges;
    },
  } as unknown as KnowledgeDB;
  const state: ExplorerApiState = {
    db,
    embeddingsReady: false,
    embeddingInitError: null,
  };
  return { state, nodeLookups, nodesAt, edgesAt };
}

function timestampState() {
  const db = {
    getAllNodesRaw: () => [
      {
        id: "skip",
        kind: "note",
        parent_id: null,
        created_at: "",
        updated_at: null,
        removed_at: null,
      },
      {
        id: "m",
        kind: "feature",
        parent_id: null,
        created_at: "2020-06-01T00:00:00.000Z",
        updated_at: "2020-06-01T00:00:00.000Z",
        removed_at: null,
      },
      {
        id: "z",
        kind: "module",
        parent_id: "m",
        created_at: "2020-01-01T00:00:00.000Z",
        updated_at: "2020-06-01T00:00:00.000Z",
        removed_at: null,
      },
      {
        id: "b",
        kind: "feature",
        parent_id: null,
        created_at: "2020-06-01T00:00:00.000Z",
        updated_at: "2020-06-01T00:00:00.000Z",
        removed_at: null,
      },
      {
        id: "a",
        kind: "decision",
        parent_id: null,
        created_at: "2020-01-02T00:00:00.000Z",
        updated_at: "2020-01-02T00:00:00.000Z",
        removed_at: "2020-06-01T00:00:00.000Z",
      },
    ],
    getTimelineBounds: () => ({ first: null, last: null, count: 0 }),
    getTimelineEntries() {
      throw new Error("getTimelineEntries must not be called");
    },
  } as unknown as KnowledgeDB;
  const state: ExplorerApiState = {
    db,
    embeddingsReady: false,
    embeddingInitError: null,
  };
  return state;
}

function emptyState(): ExplorerApiState {
  const db = {
    getAllNodesRaw: () => [],
    getTimelineBounds: () => ({ first: null, last: null, count: 0 }),
    getTimelineEntries() {
      throw new Error("getTimelineEntries must not be called");
    },
  } as unknown as KnowledgeDB;
  return { db, embeddingsReady: false, embeddingInitError: null };
}

type TimelineQuery = {
  writesOnly?: boolean;
  tool?: string;
  since?: string;
  until?: string;
};

function dedupState() {
  const calls: TimelineQuery[] = [];
  const db = {
    getAllNodesRaw: () => [
      {
        id: "z",
        kind: "module",
        parent_id: null,
        created_at: "2020-01-01T00:00:00.000Z",
        updated_at: "2020-02-01T00:00:00.000Z",
        removed_at: null,
      },
    ],
    getTimelineBounds: () => ({
      first: "2019-01-01T00:00:00.000Z",
      last: "2020-03-01T00:00:00.000Z",
      count: 3,
    }),
    getTimelineEntries(options: TimelineQuery = {}) {
      calls.push(options);
      return [
        {
          seq: 50,
          timestamp: "2019-01-01T00:00:00.000Z",
          tool: "mystery",
          params: "{}",
          result_summary: "boom",
          is_write: 0,
          is_error: 1,
          affected_ids: "[]",
        },
        {
          seq: 51,
          timestamp: "2020-01-01T00:00:00.000Z",
          tool: "create_concept",
          params: "{not json",
          result_summary: "created z",
          is_write: 1,
          is_error: 0,
          affected_ids: '["z",1,"z"]',
        },
        {
          seq: 52,
          timestamp: "2020-03-01T00:00:00.000Z",
          tool: "note",
          params: "null",
          result_summary: "noted",
          is_write: 1,
          is_error: 0,
          affected_ids: '[1,"ok"]',
        },
      ];
    },
  } as unknown as KnowledgeDB;
  const state: ExplorerApiState = {
    db,
    embeddingsReady: false,
    embeddingInitError: null,
  };
  return { state, calls };
}

describe("explorer graph", () => {
  test("counts both ends of depends_on and calls", async () => {
    const { state } = graphState();
    const response = await api(state, "/api/graph");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(GRAPH);
  });

  test("trailing slash and POST are not the graph route", async () => {
    const { state } = graphState();
    const slashed = await api(state, "/api/graph/");
    expect(slashed.status).toBe(404);
    expect(await slashed.text()).toBe("Not found");

    const posted = await api(state, "/api/graph", "POST");
    expect(posted.status).toBe(404);
    expect(await posted.text()).toBe("Not found");
  });
});

describe("explorer search without the model", () => {
  test("blank queries return no matches and leave embeddings untouched", async () => {
    const { state } = graphState();
    for (const path of [
      "/api/search",
      "/api/search?q=",
      "/api/search?q=%20%20",
      "/api/search?q=+",
      "/api/search?q=%09",
    ]) {
      const response = await api(state, path);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ matches: [] });
      expect(state.embeddingsReady).toBe(false);
      expect(state.embeddingInitError).toBeNull();
    }
  });
});

describe("explorer node", () => {
  test("decodes one slash and rejects a broken escape", async () => {
    const { state, nodeLookups } = graphState();
    const missing = await api(state, "/api/node/todo-web-app%2Fapi-layer");
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({
      error: 'Concept "todo-web-app/api-layer" not found',
    });
    expect(nodeLookups).toEqual(["todo-web-app/api-layer"]);

    await expect(api(state, "/api/node/%")).rejects.toThrow(URIError);
    expect(nodeLookups).toEqual(["todo-web-app/api-layer"]);

    const bare = await api(state, "/api/node");
    expect(bare.status).toBe(404);
    expect(await bare.text()).toBe("Not found");
    expect(nodeLookups).toEqual(["todo-web-app/api-layer"]);
  });
});

describe("explorer stats", () => {
  test("spreads getStats and adds kinds", async () => {
    const { state } = graphState();
    const response = await api(state, "/api/stats");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      nodes: 9,
      edges: 8,
      removed: 7,
      kinds: { module: 4, feature: 3, decision: 2 },
    });
  });
});

describe("explorer graph at a time", () => {
  test("missing t is a 400", async () => {
    const { state, nodesAt, edgesAt } = graphState();
    for (const path of ["/api/graph/at", "/api/graph/at?t="]) {
      const response = await api(state, path);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: "Missing required query parameter: t",
      });
    }
    expect(nodesAt).toEqual([]);
    expect(edgesAt).toEqual([]);
  });

  test("passes the timestamp through and counts edges", async () => {
    const { state, nodesAt, edgesAt } = graphState();
    const response = await api(state, "/api/graph/at?t=2020-06-01T00:00:00.000Z");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(GRAPH);
    expect(nodesAt).toEqual(["2020-06-01T00:00:00.000Z"]);
    expect(edgesAt).toEqual(["2020-06-01T00:00:00.000Z"]);
  });
});

describe("explorer timeline from node timestamps", () => {
  test("bounds and the unfiltered list", async () => {
    const state = timestampState();
    const bounds = await api(state, "/api/timeline/bounds");
    expect(bounds.status).toBe(200);
    expect(await bounds.json()).toEqual({
      first: "2020-01-01T00:00:00.000Z",
      last: "2020-06-01T00:00:00.000Z",
      count: 6,
      source: "node_timestamps",
    });

    const timeline = await api(state, "/api/timeline");
    expect(timeline.status).toBe(200);
    expect(await timeline.json()).toEqual({
      entries: TIMESTAMP_ROWS,
      source: "node_timestamps",
    });
  });

  test("only the tokens true and 1 enable writes_only", async () => {
    const state = timestampState();
    for (const token of ["yes", "TRUE", "0"]) {
      const response = await api(state, `/api/timeline?writes_only=${token}`);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        entries: TIMESTAMP_ROWS,
        source: "node_timestamps",
      });
    }

    for (const token of ["1", "true"]) {
      const response = await api(state, `/api/timeline?writes_only=${token}`);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        entries: TIMESTAMP_ROWS,
        source: "node_timestamps",
      });
    }
  });

  test("tool=remove_concept keeps the remove row and renumbers seq", async () => {
    const state = timestampState();
    const response = await api(state, "/api/timeline?tool=remove_concept");
    expect(response.status).toBe(200);
    // seq is assigned again after the tool filter, so the lone row is 1.
    expect(await response.json()).toEqual({
      entries: [withSeq(TIMESTAMP_ROWS[5], 1)],
      source: "node_timestamps",
    });
  });

  test("since keeps the four June rows and renumbers seq", async () => {
    const state = timestampState();
    const response = await api(
      state,
      "/api/timeline?since=2020-06-01T00:00:00.000Z",
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      entries: [
        withSeq(TIMESTAMP_ROWS[2], 1),
        withSeq(TIMESTAMP_ROWS[3], 2),
        withSeq(TIMESTAMP_ROWS[4], 3),
        withSeq(TIMESTAMP_ROWS[5], 4),
      ],
      source: "node_timestamps",
    });
  });

  test("until keeps the January creates", async () => {
    const state = timestampState();
    const response = await api(state, "/api/timeline?until=2020-01-02T00:00:00.000Z");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      entries: [TIMESTAMP_ROWS[0], TIMESTAMP_ROWS[1]],
      source: "node_timestamps",
    });
  });

  test("limit clamps to 1..50000 and falls back to 1000", async () => {
    const state = timestampState();
    const firstOnly = [TIMESTAMP_ROWS[0]];
    const firstTwo = [TIMESTAMP_ROWS[0], TIMESTAMP_ROWS[1]];

    for (const limit of ["0", "-3"]) {
      const response = await api(state, `/api/timeline?limit=${limit}`);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        entries: firstOnly,
        source: "node_timestamps",
      });
    }

    const fractional = await api(state, "/api/timeline?limit=2.9");
    expect(fractional.status).toBe(200);
    expect(await fractional.json()).toEqual({
      entries: firstTwo,
      source: "node_timestamps",
    });

    for (const path of ["/api/timeline?limit=abc", "/api/timeline", "/api/timeline?limit=999999"]) {
      const response = await api(state, path);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        entries: TIMESTAMP_ROWS,
        source: "node_timestamps",
      });
    }
  });

  test("ticks sample after seq is assigned", async () => {
    const state = timestampState();
    const cases: Array<{ path: string; indexes: number[] }> = [
      { path: "/api/timeline/ticks?n=1", indexes: [0] },
      { path: "/api/timeline/ticks?n=0", indexes: [0] },
      { path: "/api/timeline/ticks?n=2", indexes: [0, 5] },
      { path: "/api/timeline/ticks?n=3", indexes: [0, 3, 5] },
      { path: "/api/timeline/ticks?n=4", indexes: [0, 2, 3, 5] },
      { path: "/api/timeline/ticks", indexes: [0, 1, 2, 3, 4, 5] },
      { path: "/api/timeline/ticks?n=10000", indexes: [0, 1, 2, 3, 4, 5] },
    ];
    for (const item of cases) {
      const response = await api(state, item.path);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        ticks: item.indexes.map((index) => tickOf(TIMESTAMP_ROWS[index])),
        source: "node_timestamps",
      });
    }
  });
});

describe("explorer timeline bounds for an empty db", () => {
  test("reports source none", async () => {
    const response = await api(emptyState(), "/api/timeline/bounds");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      first: null,
      last: null,
      count: 0,
      source: "none",
    });
  });
});

describe("explorer timeline merge", () => {
  test("drops the synthetic create, keeps the update, and records query options", async () => {
    const { state, calls } = dedupState();
    const response = await api(state, "/api/timeline");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      source: "merged",
      entries: [
        {
          seq: 1,
          timestamp: "2019-01-01T00:00:00.000Z",
          tool: "mystery",
          params: {},
          result_summary: "boom",
          is_write: false,
          is_error: true,
          affected_ids: [],
        },
        {
          seq: 2,
          timestamp: "2020-01-01T00:00:00.000Z",
          tool: "create_concept",
          params: "{not json",
          result_summary: "created z",
          is_write: true,
          is_error: false,
          affected_ids: ["z", "z"],
        },
        {
          seq: 3,
          timestamp: "2020-02-01T00:00:00.000Z",
          tool: "update_concept",
          params: { id: "z" },
          result_summary: "updated z",
          is_write: true,
          is_error: false,
          affected_ids: ["z"],
        },
        {
          seq: 4,
          timestamp: "2020-03-01T00:00:00.000Z",
          tool: "note",
          params: null,
          result_summary: "noted",
          is_write: true,
          is_error: false,
          affected_ids: ["ok"],
        },
      ],
    });
    expect(Object.keys(calls[0] ?? {})).toEqual(["writesOnly", "tool", "since", "until"]);
    expect(calls[0]).toEqual({
      writesOnly: false,
      tool: undefined,
      since: undefined,
      until: undefined,
    });

    const filtered = await api(
      state,
      "/api/timeline?writes_only=1&tool=note&since=2020&until=2021&limit=1",
    );
    expect(filtered.status).toBe(200);
    expect(await filtered.json()).toEqual({
      source: "timeline",
      entries: [
        {
          seq: 1,
          timestamp: "2019-01-01T00:00:00.000Z",
          tool: "mystery",
          params: {},
          result_summary: "boom",
          is_write: false,
          is_error: true,
          affected_ids: [],
        },
      ],
    });
    expect(Object.keys(calls[1] ?? {})).toEqual(["writesOnly", "tool", "since", "until"]);
    expect(calls[1]).toEqual({
      writesOnly: true,
      tool: "note",
      since: "2020",
      until: "2021",
    });
  });
});
