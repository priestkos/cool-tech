import { useCallback, useEffect, useId, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { GraphMatch } from "./types";

const SUGGESTED = [
  "sqlite persistence offline todos",
  "react ui accessibility labels",
  "repository pattern api handlers",
  "vite dev server hot reload",
];

export default function App() {
  const queryId = useId();
  const [query, setQuery] = useState(SUGGESTED[0]);
  const [matches, setMatches] = useState<GraphMatch[]>([]);
  const [selected, setSelected] = useState<GraphMatch | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const [session, setSession] = useState<{ token: string; canReset: boolean } | null>(null);
  const [explorerKey, setExplorerKey] = useState(0);

  const runSearch = useCallback(async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/lab/search?q=${encodeURIComponent(trimmed)}&top_k=6`,
      );
      if (!res.ok) {
        throw new Error(await res.text());
      }
      const data = (await res.json()) as { matches: GraphMatch[] };
      setMatches(data.matches);
      setSelected(data.matches[0] ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void runSearch(SUGGESTED[0]);
    void fetch("/api/lab/session")
      .then(async (res) => {
        if (!res.ok) throw new Error("Could not load the local lab session");
        setSession(await res.json());
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)));
  }, [runSearch]);

  const onReset = async () => {
    if (!session?.canReset) return;
    setResetting(true);
    setError(null);
    try {
      const res = await fetch("/api/lab/reset", {
        method: "POST",
        headers: { "x-lab-token": session.token },
      });
      if (!res.ok) throw new Error(await res.text());
      setExplorerKey((k) => k + 1);
      await runSearch(query);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-b border-border bg-card px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Local / dev-only lab
            </p>
            <h1 className="text-balance text-2xl font-semibold tracking-tight">
              MegaMemory Graph Lab
            </h1>
            <p className="mt-1 max-w-2xl text-pretty text-sm text-muted-foreground">
              Real megamemory@1.6.2 tools, vendored MiniLM embeddings, and the
              official d3-force explorer — not static-hostable.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={resetting || !session?.canReset}
            title={session?.canReset === false ? "Reset is disabled for an externally configured database" : undefined}
            onClick={() => void onReset()}
            aria-label="Reset sample graph via official createConcept and link tools"
          >
            {resetting ? "Resetting…" : "Reset sample graph"}
          </Button>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-4 px-4 py-4 sm:px-6 lg:grid-cols-5">
        <section
          className="flex flex-col gap-4 lg:col-span-2"
          aria-labelledby="search-heading"
        >
          <Card>
            <CardHeader>
              <CardTitle id="search-heading" className="text-base">
                Natural-language understand()
              </CardTitle>
              <CardDescription>
                Queries hit the real understand tool on the local SQLite graph.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <form
                className="space-y-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void runSearch(query);
                }}
              >
                <Label htmlFor={queryId}>Search query</Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    id={queryId}
                    name="query"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="min-w-0 flex-1"
                    autoComplete="off"
                    aria-describedby="suggested-queries"
                  />
                  <Button type="submit" disabled={loading}>
                    {loading ? "Searching…" : "Search"}
                  </Button>
                </div>
              </form>
              <SuggestedQueries
                onPick={(q) => {
                  setQuery(q);
                  void runSearch(q);
                }}
              />
              {error ? (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card className="min-h-0 flex-1">
            <CardHeader>
              <CardTitle className="text-base">Ranked matches</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[min(50vh,28rem)] px-4 pb-4">
                <ul className="space-y-2" aria-live="polite">
                  {matches.map((match) => (
                    <li key={match.id}>
                      <button
                        type="button"
                        className="w-full rounded-md border border-border bg-card p-3 text-left outline-none transition hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                        aria-pressed={selected?.id === match.id}
                        onClick={() => setSelected(match)}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-medium">{match.name}</span>
                          {match.similarity !== undefined ? (
                            <Badge variant="secondary">
                              {(match.similarity * 100).toFixed(1)}%
                            </Badge>
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {match.kind} · {match.id}
                        </p>
                        <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">
                          {match.summary}
                        </p>
                      </button>
                    </li>
                  ))}
                  {!loading && matches.length === 0 ? (
                    <li className="text-sm text-muted-foreground">
                      No matches yet. Reset the sample graph or try another
                      query.
                    </li>
                  ) : null}
                </ul>
              </ScrollArea>
            </CardContent>
          </Card>
        </section>

        <section className="flex flex-col gap-4 lg:col-span-3">
          <Tabs defaultValue="explorer">
            <TabsList aria-label="Lab views">
              <TabsTrigger value="explorer">Official explorer</TabsTrigger>
              <TabsTrigger value="details">Concept details</TabsTrigger>
              <TabsTrigger value="about">About</TabsTrigger>
            </TabsList>
            <TabsContent value="explorer" className="mt-3">
              <div className="overflow-hidden rounded-lg border border-border bg-black">
                <iframe
                  key={explorerKey}
                  title="Official MegaMemory d3 graph explorer"
                  src="/explorer/"
                  className="aspect-[4/3] w-full min-h-[min(70vh,36rem)] bg-[#0f1117]"
                />
              </div>
            </TabsContent>
            <TabsContent value="details" className="mt-3">
              <ConceptDetails selected={selected} />
            </TabsContent>
            <TabsContent value="about" className="mt-3">
              <AboutPanel />
            </TabsContent>
          </Tabs>
        </section>
      </main>
    </div>
  );
}

function SuggestedQueries({
  onPick,
}: {
  onPick: (q: string) => void;
}) {
  return (
    <div id="suggested-queries" className="flex flex-wrap gap-2">
      {SUGGESTED.map((q) => (
        <Button
          key={q}
          type="button"
          size="sm"
          variant="secondary"
          className="h-auto whitespace-normal text-left"
          onClick={() => onPick(q)}
        >
          {q}
        </Button>
      ))}
    </div>
  );
}

function ConceptDetails({ selected }: { selected: GraphMatch | null }) {
  if (!selected) {
    return (
      <Card>
        <CardContent className="py-8 text-sm text-muted-foreground">
          Select a match to see children, edges, and file refs from the real
          buildNodeWithContext payload.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="text-lg">{selected.name}</CardTitle>
          <Badge>{selected.kind}</Badge>
        </div>
        <CardDescription>{selected.id}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <p>{selected.summary}</p>
        {selected.why ? (
          <p>
            <span className="font-medium">Why:</span> {selected.why}
          </p>
        ) : null}
        {selected.file_refs?.length ? (
          <div>
            <p className="font-medium">File refs</p>
            <ul className="mt-1 list-disc pl-5 text-muted-foreground">
              {selected.file_refs.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <Separator />
        <div>
          <p className="font-medium">Outgoing edges</p>
          <ul className="mt-2 space-y-1 text-muted-foreground">
            {selected.edges.map((e) => (
              <li key={`${e.relation}-${e.to}`}>
                <span className="text-foreground">{e.relation}</span> →{" "}
                {e.to_name} ({e.to})
              </li>
            ))}
            {selected.edges.length === 0 ? <li>None</li> : null}
          </ul>
        </div>
        <div>
          <p className="font-medium">Children</p>
          <ul className="mt-2 space-y-1 text-muted-foreground">
            {selected.children.map((c) => (
              <li key={c.id}>
                {c.name}{" "}
                <span className="text-xs">({c.kind})</span>
              </li>
            ))}
            {selected.children.length === 0 ? <li>None</li> : null}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}

function AboutPanel() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>About this demo</CardTitle>
        <CardDescription>
          Independent lab build for cool-tech; not affiliated with 0xk3vin.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm text-muted-foreground">
        <p>
          This app runs only on your machine: Bun + Vite + a local API backed by
          real libsql SQLite, ONNX embeddings, and megamemory@1.6.2. Do not deploy
          to static hosts or paid edge backends — that would miss native
          dependencies and could incur Cloudflare or API billing.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <a
              className="text-foreground underline outline-none focus-visible:ring-2 focus-visible:ring-ring"
              href="https://github.com/0xK3vin/MegaMemory"
              target="_blank"
              rel="noreferrer"
            >
              MegaMemory (MIT)
            </a>
          </li>
          <li>
            <a
              className="text-foreground underline"
              href="https://www.npmjs.com/package/megamemory/v/1.6.2"
              target="_blank"
              rel="noreferrer"
            >
              npm megamemory@1.6.2
            </a>{" "}
            — commit e0bb3c270d7fb4f6f280ae4685e0c538eb225d93
          </li>
          <li>
            <a
              className="text-foreground underline"
              href="https://huggingface.co/Xenova/all-MiniLM-L6-v2/tree/751bff37182d3f1213fa05d7196b954e230abad9"
              target="_blank"
              rel="noreferrer"
            >
              Vendored Xenova/all-MiniLM-L6-v2
            </a>{" "}
            (no HuggingFace runtime fetch)
          </li>
        </ul>
      </CardContent>
    </Card>
  );
}