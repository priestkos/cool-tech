import type { KnowledgeDB } from "megamemory/dist/db.js";
import {
  buildNodeWithContext,
  understand,
} from "megamemory/dist/tools.js";
import { initializeEmbeddings } from "megamemory/dist/embeddings.js";

function parseBooleanParam(value: string | null): boolean {
  return value === "true" || value === "1";
}

function clampInt(
  value: string | null,
  defaultValue: number,
  min: number,
  max: number,
): number {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed)) return defaultValue;
  return Math.min(max, Math.max(min, parsed));
}

function safeJsonParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

function parseAffectedIds(raw: string): string[] {
  const parsed = safeJsonParse(raw);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((value) => typeof value === "string");
}

type TimelineRow = {
  seq: number;
  timestamp: string;
  tool: string;
  params: Record<string, unknown>;
  result_summary: string;
  is_write: boolean;
  is_error: boolean;
  affected_ids: string[];
};

function buildNodeTimestampEntries(db: KnowledgeDB): TimelineRow[] {
  const staged: Array<
    TimelineRow & { order: number }
  > = [];
  const nodes = db.getAllNodesRaw();
  for (const node of nodes) {
    if (node.created_at) {
      staged.push({
        seq: 0,
        timestamp: node.created_at,
        tool: "create_concept",
        params: { id: node.id, kind: node.kind, parent_id: node.parent_id },
        result_summary: `created ${node.id}`,
        is_write: true,
        is_error: false,
        affected_ids: [node.id],
        order: 0,
      });
    }
    if (node.updated_at && node.updated_at !== node.created_at) {
      staged.push({
        seq: 0,
        timestamp: node.updated_at,
        tool: "update_concept",
        params: { id: node.id },
        result_summary: `updated ${node.id}`,
        is_write: true,
        is_error: false,
        affected_ids: [node.id],
        order: 1,
      });
    }
    if (node.removed_at) {
      staged.push({
        seq: 0,
        timestamp: node.removed_at,
        tool: "remove_concept",
        params: { id: node.id },
        result_summary: `removed ${node.id}`,
        is_write: true,
        is_error: false,
        affected_ids: [node.id],
        order: 2,
      });
    }
  }
  staged.sort((a, b) => {
    const timestampCmp = a.timestamp.localeCompare(b.timestamp);
    if (timestampCmp !== 0) return timestampCmp;
    const orderCmp = a.order - b.order;
    if (orderCmp !== 0) return orderCmp;
    return (a.affected_ids[0] ?? "").localeCompare(b.affected_ids[0] ?? "");
  });
  return staged.map((entry, index) => ({
    seq: index + 1,
    timestamp: entry.timestamp,
    tool: entry.tool,
    params: entry.params,
    result_summary: entry.result_summary,
    is_write: entry.is_write,
    is_error: entry.is_error,
    affected_ids: entry.affected_ids,
  }));
}

function buildMergedTimelineEntries(
  db: KnowledgeDB,
  options: {
    writesOnly?: boolean;
    tool?: string;
    since?: string;
    until?: string;
    limit?: number;
  } = {},
): { entries: TimelineRow[]; source: string } {
  const syntheticEntries = buildNodeTimestampEntries(db)
    .filter((entry) => !options.tool || entry.tool === options.tool)
    .filter((entry) => !options.since || entry.timestamp >= options.since)
    .filter((entry) => !options.until || entry.timestamp <= options.until);

  const bounds = db.getTimelineBounds();
  const realEntries =
    bounds.count > 0
      ? db
          .getTimelineEntries({
            writesOnly: options.writesOnly,
            tool: options.tool,
            since: options.since,
            until: options.until,
          })
          .map((row) => ({
            seq: row.seq,
            timestamp: row.timestamp,
            tool: row.tool,
            params: safeJsonParse(row.params) as Record<string, unknown>,
            result_summary: row.result_summary,
            is_write: row.is_write === 1,
            is_error: row.is_error === 1,
            affected_ids: parseAffectedIds(row.affected_ids),
          }))
      : [];

  const realCreateIds = new Set<string>();
  const realUpdateIds = new Set<string>();
  const realRemoveIds = new Set<string>();
  for (const entry of realEntries) {
    if (entry.tool === "create_concept") {
      for (const id of entry.affected_ids) realCreateIds.add(id);
    } else if (entry.tool === "update_concept") {
      for (const id of entry.affected_ids) realUpdateIds.add(id);
    } else if (entry.tool === "remove_concept") {
      for (const id of entry.affected_ids) realRemoveIds.add(id);
    }
  }

  const dedupedSyntheticEntries = syntheticEntries
    .filter((entry) => !options.writesOnly || entry.is_write)
    .filter((entry) => {
      const id = entry.affected_ids[0];
      if (!id) return true;
      if (entry.tool === "create_concept") return !realCreateIds.has(id);
      if (entry.tool === "update_concept") return !realUpdateIds.has(id);
      if (entry.tool === "remove_concept") return !realRemoveIds.has(id);
      return true;
    });

  const merged = [...realEntries, ...dedupedSyntheticEntries]
    .map((entry, idx) => ({ entry, idx }))
    .sort((a, b) => {
      const timestampCmp = a.entry.timestamp.localeCompare(b.entry.timestamp);
      if (timestampCmp !== 0) return timestampCmp;
      return a.idx - b.idx;
    })
    .map(({ entry }, idx) => ({
      ...entry,
      seq: idx + 1,
    }));

  const limited =
    typeof options.limit === "number" ? merged.slice(0, options.limit) : merged;

  const source =
    realEntries.length > 0 && dedupedSyntheticEntries.length > 0
      ? "merged"
      : realEntries.length > 0
        ? "timeline"
        : "node_timestamps";

  return { entries: limited, source };
}

function sampleEntries<T extends { seq: number }>(entries: T[], n: number): T[] {
  if (entries.length <= n) return entries;
  if (n <= 1) return [entries[0]];
  const sampled: T[] = [];
  const maxIndex = entries.length - 1;
  const step = maxIndex / (n - 1);
  const seen = new Set<number>();
  for (let i = 0; i < n; i += 1) {
    const index = i === n - 1 ? maxIndex : Math.round(i * step);
    if (seen.has(index)) continue;
    seen.add(index);
    sampled.push(entries[index]);
  }
  return sampled;
}

export function buildGraphPayload(db: KnowledgeDB) {
  const nodes = db.getAllActiveNodes().map((n) => ({
    id: n.id,
    name: n.name,
    kind: n.kind,
    summary: n.summary,
    parent_id: n.parent_id,
    edge_count: 0,
  }));
  const edges = db.getAllEdges().map((e) => ({
    from: e.from_id,
    to: e.to_id,
    relation: e.relation,
    description: e.description,
  }));
  const edgeCounts = new Map<string, number>();
  for (const e of edges) {
    edgeCounts.set(e.from, (edgeCounts.get(e.from) ?? 0) + 1);
    edgeCounts.set(e.to, (edgeCounts.get(e.to) ?? 0) + 1);
  }
  for (const n of nodes) {
    n.edge_count = edgeCounts.get(n.id) ?? 0;
  }
  return { nodes, edges };
}

export type ExplorerApiState = {
  db: KnowledgeDB;
  embeddingsReady: boolean;
  embeddingInitError: string | null;
};

export async function handleExplorerApi(
  state: ExplorerApiState,
  req: Request,
): Promise<Response> {
  const url = new URL(req.url);

  if (pathnameIs(url.pathname, "/api/graph") && req.method === "GET") {
    return Response.json(buildGraphPayload(state.db));
  }

  if (pathnameIs(url.pathname, "/api/search") && req.method === "GET") {
    const query = (url.searchParams.get("q") ?? "").trim();
    const rawTopK = Number.parseInt(url.searchParams.get("top_k") ?? "10", 10);
    const topK = Number.isFinite(rawTopK)
      ? Math.min(50, Math.max(1, rawTopK))
      : 10;
    if (query.length === 0) {
      return Response.json({ matches: [] });
    }
    if (!state.embeddingsReady) {
      try {
        await initializeEmbeddings();
        state.embeddingsReady = true;
        state.embeddingInitError = null;
      } catch (err) {
        state.embeddingInitError =
          err instanceof Error ? err.message : String(err);
        return Response.json(
          {
            error: "Semantic search is temporarily unavailable",
            detail: state.embeddingInitError,
          },
          { status: 503 },
        );
      }
    }
    const results = await understand(state.db, { query, top_k: topK });
    return Response.json(results);
  }

  if (url.pathname.startsWith("/api/node/") && req.method === "GET") {
    const id = decodeURIComponent(url.pathname.slice("/api/node/".length));
    const node = state.db.getNode(id);
    if (!node) {
      return Response.json({ error: `Concept "${id}" not found` }, { status: 404 });
    }
    const ctx = buildNodeWithContext(state.db, node);
    return Response.json({
      ...ctx,
      created_at: node.created_at,
      updated_at: node.updated_at,
      created_by_task: node.created_by_task,
    });
  }

  if (pathnameIs(url.pathname, "/api/stats") && req.method === "GET") {
    const stats = state.db.getStats();
    const kinds = state.db.getKindsBreakdown();
    return Response.json({ ...stats, kinds });
  }

  if (pathnameIs(url.pathname, "/api/timeline/bounds") && req.method === "GET") {
    const merged = buildMergedTimelineEntries(state.db);
    if (merged.entries.length > 0) {
      return Response.json({
        first: merged.entries[0].timestamp,
        last: merged.entries[merged.entries.length - 1].timestamp,
        count: merged.entries.length,
        source: merged.source,
      });
    }
    return Response.json({
      first: null,
      last: null,
      count: 0,
      source: "none",
    });
  }

  if (pathnameIs(url.pathname, "/api/timeline/ticks") && req.method === "GET") {
    const n = clampInt(url.searchParams.get("n"), 100, 1, 500);
    const merged = buildMergedTimelineEntries(state.db);
    const ticks = sampleEntries(merged.entries, n).map((row) => ({
      seq: row.seq,
      timestamp: row.timestamp,
      tool: row.tool,
      result_summary: row.result_summary,
    }));
    return Response.json({ ticks, source: merged.source });
  }

  if (pathnameIs(url.pathname, "/api/timeline") && req.method === "GET") {
    const writesOnly = parseBooleanParam(url.searchParams.get("writes_only"));
    const tool = (url.searchParams.get("tool") ?? "").trim();
    const since = (url.searchParams.get("since") ?? "").trim();
    const until = (url.searchParams.get("until") ?? "").trim();
    const limit = clampInt(url.searchParams.get("limit"), 1000, 1, 50000);
    const { entries, source } = buildMergedTimelineEntries(state.db, {
      writesOnly,
      tool: tool || undefined,
      since: since || undefined,
      until: until || undefined,
      limit,
    });
    return Response.json({ entries, source });
  }

  if (pathnameIs(url.pathname, "/api/graph/at") && req.method === "GET") {
    const t = (url.searchParams.get("t") ?? "").trim();
    if (!t) {
      return Response.json(
        { error: "Missing required query parameter: t" },
        { status: 400 },
      );
    }
    const nodes = state.db.getNodesAtTime(t).map((n) => ({
      id: n.id,
      name: n.name,
      kind: n.kind,
      summary: n.summary,
      parent_id: n.parent_id,
      edge_count: 0,
    }));
    const edges = state.db.getEdgesAtTime(t).map((e) => ({
      from: e.from_id,
      to: e.to_id,
      relation: e.relation,
      description: e.description,
    }));
    const edgeCounts = new Map<string, number>();
    for (const edge of edges) {
      edgeCounts.set(edge.from, (edgeCounts.get(edge.from) ?? 0) + 1);
      edgeCounts.set(edge.to, (edgeCounts.get(edge.to) ?? 0) + 1);
    }
    for (const node of nodes) {
      node.edge_count = edgeCounts.get(node.id) ?? 0;
    }
    return Response.json({ nodes, edges });
  }

  return new Response("Not found", { status: 404 });
}

function pathnameIs(pathname: string, expected: string): boolean {
  return pathname === expected;
}