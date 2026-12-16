/** Asset under this app's `public/` (honors Vite `base` on Pages). */
export function publicUrl(path: string): string {
  const rel = path.startsWith("/") ? path.slice(1) : path
  return `${import.meta.env.BASE_URL ?? "/"}${rel}`
}