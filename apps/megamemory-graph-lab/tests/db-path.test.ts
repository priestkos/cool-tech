import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, test } from "bun:test";
import { ensureDbDirectory, removeDbFile, resolveDbPath } from "../server/db-path.ts";

describe("database path", () => {
  test("honors MEGAMEMORY_DB_PATH and otherwise stays in the app .megamemory dir", () => {
    const previous = process.env.MEGAMEMORY_DB_PATH;
    try {
      delete process.env.MEGAMEMORY_DB_PATH;
      const fallback = resolveDbPath();
      expect(path.isAbsolute(fallback)).toBe(true);
      expect(fallback.endsWith(`${path.sep}.megamemory${path.sep}knowledge.db`)).toBe(true);
      expect(fallback.includes(`${path.sep}megamemory-graph-lab${path.sep}`)).toBe(true);

      process.env.MEGAMEMORY_DB_PATH = "rel/knowledge.db";
      expect(resolveDbPath()).toBe(path.resolve("rel/knowledge.db"));

      const absolute = path.join(os.tmpdir(), "megamemory-abs.db");
      process.env.MEGAMEMORY_DB_PATH = absolute;
      expect(resolveDbPath()).toBe(absolute);
    } finally {
      if (previous === undefined) delete process.env.MEGAMEMORY_DB_PATH;
      else process.env.MEGAMEMORY_DB_PATH = previous;
    }
  });

  test("creates the parent directory and removes only db, wal, and shm", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "megamemory-db-"));
    const dbPath = path.join(root, "nested", "knowledge.db");
    try {
      ensureDbDirectory(dbPath);
      expect(fs.statSync(path.dirname(dbPath)).isDirectory()).toBe(true);
      ensureDbDirectory(dbPath);

      fs.writeFileSync(dbPath, "db");
      fs.writeFileSync(`${dbPath}-wal`, "wal");
      fs.writeFileSync(`${dbPath}-shm`, "shm");
      fs.writeFileSync(`${dbPath}.bak`, "bak");
      removeDbFile(dbPath);
      expect(fs.existsSync(dbPath)).toBe(false);
      expect(fs.existsSync(`${dbPath}-wal`)).toBe(false);
      expect(fs.existsSync(`${dbPath}-shm`)).toBe(false);
      expect(fs.readFileSync(`${dbPath}.bak`, "utf8")).toBe("bak");
      removeDbFile(dbPath);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
