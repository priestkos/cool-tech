export function idle() {
  return new Promise((done) => (globalThis.requestIdleCallback ?? ((f) => setTimeout(f, 100)))(() => done()));
}
export async function fetchFont(url) {
  const response = await fetch(new URL(url, document.baseURI));
  if (!response.ok) throw new Error(`${url}: ${response.status} ${response.statusText}`);
  return new Uint8Array(await response.arrayBuffer());
}