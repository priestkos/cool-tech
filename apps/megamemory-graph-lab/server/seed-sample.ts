import type { KnowledgeDB } from "megamemory/dist/db.js";
import {
  createConcept,
  link,
  listRoots,
} from "megamemory/dist/tools.js";

export async function seedSampleGraph(db: KnowledgeDB): Promise<void> {
  const { roots } = listRoots(db);
  if (roots.length > 0) {
    return;
  }

  await createConcept(db, {
    name: "Todo Web App",
    kind: "feature",
    summary:
      "A minimal single-page todo application with local persistence and semantic project memory.",
    why: "Demo root for MegaMemory Graph Lab sample graph.",
    file_refs: ["apps/todo-demo/README.md"],
    created_by_task: "megamemory-graph-lab-seed",
  });

  await createConcept(db, {
    name: "Auth Module",
    kind: "module",
    summary: "Handles session cookies and optional OAuth sign-in for the todo app.",
    parent_id: "todo-web-app",
    file_refs: ["apps/todo-demo/src/auth/session.ts"],
    created_by_task: "megamemory-graph-lab-seed",
  });

  await createConcept(db, {
    name: "API Layer",
    kind: "module",
    summary: "REST handlers for listing, creating, and completing todos.",
    parent_id: "todo-web-app",
    file_refs: ["apps/todo-demo/src/api/routes.ts"],
    created_by_task: "megamemory-graph-lab-seed",
  });

  await createConcept(db, {
    name: "UI Shell",
    kind: "module",
    summary: "React components for the todo list, filters, and accessibility labels.",
    parent_id: "todo-web-app",
    file_refs: ["apps/todo-demo/src/components/TodoList.tsx"],
    created_by_task: "megamemory-graph-lab-seed",
  });

  await createConcept(db, {
    name: "SQLite Persistence",
    kind: "decision",
    summary: "Store todos in SQLite via libsql for offline-first local development.",
    why: "Matches MegaMemory's own storage stack and keeps the demo deploy-free.",
    file_refs: ["apps/todo-demo/schema.sql"],
    created_by_task: "megamemory-graph-lab-seed",
  });

  await createConcept(db, {
    name: "Repository Pattern",
    kind: "pattern",
    summary: "Isolate SQL access behind a TodoRepository interface consumed by API handlers.",
    file_refs: ["apps/todo-demo/src/data/todo-repository.ts"],
    created_by_task: "megamemory-graph-lab-seed",
  });

  await createConcept(db, {
    name: "Vite Dev Server",
    kind: "config",
    summary: "Run the todo UI on port 5173 with HMR during local development.",
    file_refs: ["apps/todo-demo/vite.config.ts"],
    created_by_task: "megamemory-graph-lab-seed",
  });

  link(db, {
    from: "todo-web-app/api-layer",
    to: "todo-web-app/auth-module",
    relation: "depends_on",
    description: "Protected routes require an authenticated session.",
  });

  link(db, {
    from: "todo-web-app/ui-shell",
    to: "todo-web-app/api-layer",
    relation: "calls",
    description: "Client components fetch todos from the API layer.",
  });

  link(db, {
    from: "todo-web-app/api-layer",
    to: "sqlite-persistence",
    relation: "configured_by",
    description: "API layer reads connection string from SQLite decision.",
  });

  link(db, {
    from: "todo-web-app/api-layer",
    to: "repository-pattern",
    relation: "implements",
    description: "Handlers delegate persistence to the repository abstraction.",
  });

  link(db, {
    from: "todo-web-app/ui-shell",
    to: "vite-dev-server",
    relation: "connects_to",
    description: "UI is served and hot-reloaded by the Vite dev server.",
  });
}
