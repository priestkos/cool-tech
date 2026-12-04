export function parseSeedInput(raw: string): number {
  return Number.parseInt(raw, 10) || 0
}
