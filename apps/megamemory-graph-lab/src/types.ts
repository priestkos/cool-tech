export type GraphMatch = {
  id: string;
  name: string;
  kind: string;
  summary: string;
  why?: string | null;
  similarity?: number;
  children: Array<{ id: string; name: string; kind: string; summary: string }>;
  edges: Array<{
    to: string;
    to_name: string;
    relation: string;
    description?: string | null;
  }>;
  incoming_edges: Array<{
    from: string;
    from_name: string;
    relation: string;
    description?: string | null;
  }>;
  parent?: { id: string; name: string } | null;
  file_refs?: string[] | null;
};