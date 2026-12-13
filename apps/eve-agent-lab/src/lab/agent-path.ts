import path from "node:path";
import { closeSync, constants, fstatSync, ftruncateSync, openSync, readFileSync, writeFileSync } from "node:fs";

export function resolveInsideAgentRoot(
  agentRoot: string,
  rel: string,
): { ok: true; target: string } | { ok: false; error: "Path escapes agent root." } {
  const root = path.resolve(agentRoot);
  if (!rel || path.isAbsolute(rel) || /^[a-zA-Z]:/.test(rel) || rel.includes("\\") || rel.includes("\0") || rel.split("/").some((part) => !part || part === "." || part === "..")) {
    return { ok: false, error: "Path escapes agent root." };
  }
  const target = path.resolve(root, rel);
  const relative = path.relative(root, target);
  if (!relative || relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    return { ok: false, error: "Path escapes agent root." };
  }
  return { ok: true, target };
}

// Linux /proc fd paths provide openat-like traversal anchored to each opened directory.
// Refuse other platforms rather than fall back to race-prone pathname checks.
export function accessAgentFile(root: string, rel: string, content?: string): string {
  const resolved = resolveInsideAgentRoot(root, rel);
  if (!resolved.ok || process.platform !== "linux") throw new Error("Unsafe agent path");
  const descriptors: number[] = [];
  try {
    let fd = openSync(root, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
    descriptors.push(fd);
    const parts = rel.split("/");
    for (const part of parts.slice(0, -1)) {
      fd = openSync(`/proc/self/fd/${fd}/${part}`, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
      descriptors.push(fd);
    }
    const final = parts[parts.length - 1]!;
    const flags = content === undefined ? constants.O_RDONLY : constants.O_WRONLY;
    const file = openSync(`/proc/self/fd/${fd}/${final}`, flags | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    descriptors.push(file);
    if (!fstatSync(file).isFile()) throw new Error("Not a regular file");
    if (content !== undefined) {
      // Truncate only after the opened descriptor has been checked.
      ftruncateSync(file, 0);
      writeFileSync(file, content, "utf8");
      return "";
    }
    return readFileSync(file, "utf8");
  } finally {
    for (const fd of descriptors.reverse()) closeSync(fd);
  }
}
