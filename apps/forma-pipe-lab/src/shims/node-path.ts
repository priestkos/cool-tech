export function join(...parts: string[]): string {
  return parts.filter(Boolean).join("/").replace(/\/+/g, "/")
}

export function dirname(path: string): string {
  const idx = path.lastIndexOf("/")
  return idx === -1 ? "." : path.slice(0, idx)
}