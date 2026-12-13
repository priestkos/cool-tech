export async function readFile(): Promise<never> {
  throw new Error("Node fs is unavailable in the browser bundle")
}