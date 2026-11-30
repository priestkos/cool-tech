import type { KnowledgeDB } from "megamemory/dist/db.js";
import { buildGraphPayload } from "./explorer-api.ts";

type SseClient = {
  send: (payload: unknown) => void;
};

export function createSseHub(db: KnowledgeDB) {
  const clients = new Set<SseClient>();
  let lastKnownNodeIds = new Set<string>();
  let lastKnownNodeUpdates = new Map<string, string>();
  let lastKnownEdgeKeys = new Set<string>();

  function initializeSnapshot() {
    const nodes = db.getAllActiveNodes();
    const edges = db.getAllEdges();
    lastKnownNodeIds = new Set(nodes.map((n) => n.id));
    lastKnownNodeUpdates = new Map(nodes.map((n) => [n.id, n.updated_at]));
    lastKnownEdgeKeys = new Set(
      edges.map((e) => `${e.from_id}|${e.to_id}|${e.relation}`),
    );
  }

  function broadcast(event: unknown) {
    for (const client of clients) {
      client.send(event);
    }
  }

  function detectChanges() {
    const nodes = db.getAllActiveNodes();
    const edges = db.getAllEdges();
    const currentNodeIds = new Set(nodes.map((n) => n.id));
    const currentNodeUpdates = new Map(nodes.map((n) => [n.id, n.updated_at]));
    const currentEdgeKeys = new Set(
      edges.map((e) => `${e.from_id}|${e.to_id}|${e.relation}`),
    );
    const nodeById = new Map(nodes.map((n) => [n.id, n]));
    const edgeByKey = new Map(
      edges.map((e) => [`${e.from_id}|${e.to_id}|${e.relation}`, e]),
    );
    const edgeCounts = new Map<string, number>();
    for (const e of edges) {
      edgeCounts.set(e.from_id, (edgeCounts.get(e.from_id) ?? 0) + 1);
      edgeCounts.set(e.to_id, (edgeCounts.get(e.to_id) ?? 0) + 1);
    }
    let hasChanges = false;

    for (const id of currentNodeIds) {
      if (!lastKnownNodeIds.has(id)) {
        const node = nodeById.get(id);
        if (!node) continue;
        broadcast({
          type: "node_added",
          data: {
            id: node.id,
            name: node.name,
            kind: node.kind,
            summary: node.summary,
            parent_id: node.parent_id,
            edge_count: edgeCounts.get(node.id) ?? 0,
          },
        });
        hasChanges = true;
      }
    }

    for (const [id, updatedAt] of currentNodeUpdates) {
      if (!lastKnownNodeIds.has(id)) continue;
      if ((lastKnownNodeUpdates.get(id) ?? "") !== updatedAt) {
        const node = nodeById.get(id);
        if (!node) continue;
        broadcast({
          type: "node_updated",
          data: {
            id: node.id,
            name: node.name,
            kind: node.kind,
            summary: node.summary,
          },
        });
        hasChanges = true;
      }
    }

    for (const id of lastKnownNodeIds) {
      if (!currentNodeIds.has(id)) {
        broadcast({ type: "node_removed", data: { id } });
        hasChanges = true;
      }
    }

    for (const key of currentEdgeKeys) {
      if (!lastKnownEdgeKeys.has(key)) {
        const edge = edgeByKey.get(key);
        if (!edge) continue;
        broadcast({
          type: "edge_added",
          data: {
            from: edge.from_id,
            to: edge.to_id,
            relation: edge.relation,
            description: edge.description,
          },
        });
        hasChanges = true;
      }
    }

    for (const key of lastKnownEdgeKeys) {
      if (!currentEdgeKeys.has(key)) {
        const [from, to, relation] = key.split("|");
        broadcast({
          type: "edge_removed",
          data: { from, to, relation },
        });
        hasChanges = true;
      }
    }

    lastKnownNodeIds = currentNodeIds;
    lastKnownNodeUpdates = currentNodeUpdates;
    lastKnownEdgeKeys = currentEdgeKeys;

    if (hasChanges) {
      const stats = db.getStats();
      const kinds = db.getKindsBreakdown();
      broadcast({
        type: "stats",
        data: {
          nodes: stats.nodes,
          edges: stats.edges,
          removed: stats.removed,
          kinds,
        },
      });
    }
  }

  function openEventStream(): Response {
    const { nodes, edges } = buildGraphPayload(db);
    const stats = db.getStats();
    const kinds = db.getKindsBreakdown();
    const initPayload = {
      nodes,
      edges,
      stats: {
        nodes: stats.nodes,
        edges: stats.edges,
        removed: stats.removed,
      },
      kinds,
    };

    let removeClient: (() => void) | undefined;

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const encoder = new TextEncoder();
        const client: SseClient = {
          send(payload: unknown) {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(payload)}\n\n`),
            );
          },
        };
        clients.add(client);
        client.send({ type: "init", data: initPayload });
        removeClient = () => clients.delete(client);
      },
      cancel() {
        removeClient?.();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }

  return {
    initializeSnapshot,
    detectChanges,
    openEventStream,
    heartbeat() {
      for (const client of clients) {
        client.send({ type: "heartbeat" });
      }
    },
    closeAll() {
      clients.clear();
    },
  };
}