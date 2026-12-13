export type ArchitectureConnection = { id?: string; from: string; to: string; label?: string }
export type ArchitectureComponent = { id: string; label?: string }

export type TraceGraph = {
  downstream: Map<string, string[]>
  upstream: Map<string, string[]>
  labels: Map<string, string>
}

export function buildTraceGraph(
  components: ArchitectureComponent[],
  connections: ArchitectureConnection[],
): TraceGraph {
  const downstream = new Map<string, string[]>()
  const upstream = new Map<string, string[]>()
  const labels = new Map<string, string>()
  for (const component of components) {
    labels.set(component.id, component.label ?? component.id)
    downstream.set(component.id, [])
    upstream.set(component.id, [])
  }
  for (const edge of connections) {
    if (!downstream.has(edge.from) || !upstream.has(edge.to)) continue
    downstream.get(edge.from)!.push(edge.to)
    upstream.get(edge.to)!.push(edge.from)
  }
  for (const [id, list] of downstream) downstream.set(id, [...new Set(list)].sort())
  for (const [id, list] of upstream) upstream.set(id, [...new Set(list)].sort())
  return { downstream, upstream, labels }
}

export function traverseDownstream(graph: TraceGraph, startId: string): string[] {
  const seen = new Set<string>()
  const queue = [startId]
  const order: string[] = []
  while (queue.length) {
    const current = queue.shift()!
    for (const next of graph.downstream.get(current) ?? []) {
      if (seen.has(next)) continue
      seen.add(next)
      order.push(next)
      queue.push(next)
    }
  }
  return order
}

export function parseArchitectureSource(source: string) {
  const doc = JSON.parse(source) as {
    components?: ArchitectureComponent[]
    connections?: ArchitectureConnection[]
  }
  return {
    components: doc.components ?? [],
    connections: doc.connections ?? [],
  }
}