export async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`Could not load ${url}: HTTP ${res.status}`)
  }
  const contentType = res.headers.get("content-type") ?? ""
  if (!contentType.toLowerCase().includes("json")) {
    throw new Error(
      `Could not load ${url}: expected JSON, got ${contentType || "text/html"} (status ${res.status})`,
    )
  }
  return (await res.json()) as T
}