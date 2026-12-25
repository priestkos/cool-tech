import { describe, expect, test } from "bun:test"
import {
  filterRules,
  listUpstreamRules,
  runDetection,
  sanitizeFilename,
  sanitizePlatform,
} from "./detector-adapter.ts"

describe("sanitizeFilename", () => {
  test("rejects path traversal", () => {
    expect(() => sanitizeFilename("../evil.tsx")).toThrow()
    expect(() => sanitizeFilename("nested/evil.tsx")).toThrow()
    expect(() => sanitizeFilename("no-ext")).toThrow()
  })

  test("accepts basenames", () => {
    expect(sanitizeFilename("Dashboard.tsx")).toBe("Dashboard.tsx")
  })
})

describe("sanitizePlatform", () => {
  test("accepts known platforms", () => {
    expect(sanitizePlatform("mobile")).toBe("mobile")
  })

  test("rejects unknown", () => {
    expect(() => sanitizePlatform("desktop")).toThrow()
  })
})

describe("upstream detector", () => {
  test("lists 55 rules (unslop-anything@4.0.0)", () => {
    expect(listUpstreamRules().length).toBe(55)
  })

  test("filterRules matches query", () => {
    const rules = listUpstreamRules()
    const hits = filterRules(rules, "gradient", "web")
    expect(hits.some((r) => r.id.includes("gradient"))).toBe(true)
  })

  test("sloppy web sample yields gradient findings", () => {
    const sloppy = `export default function Dashboard() {
  return (
    <div className="bg-gradient-to-br from-purple-600 to-indigo-600 p-8 rounded-2xl shadow-xl">
      <h1 className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-600">Hi</h1>
      <p>Unlock your potential</p>
      <button className="bg-gradient-to-r from-violet-500 to-purple-600">Go ✨</button>
    </div>
  );
}`
    const web = runDetection({ code: sloppy, filename: "Dashboard.tsx", platform: "web" })
    expect(web.findings.length).toBeGreaterThan(3)
    expect(web.score.score).toBeLessThan(24)
    const clean = runDetection({
      code: `export default function Zones() {
  return <main><h1>Zones</h1><button type="button">Add</button></main>;
}`,
      filename: "Zones.tsx",
      platform: "web",
    })
    expect(clean.findings.length).toBe(0)
    expect(clean.score.score).toBe(24)
  })

  test("mobile platform can differ from web for hover rules", () => {
    const code = `<button className="hover:scale-105 transition-all">Tap</button>`
    const web = runDetection({ code, filename: "Btn.tsx", platform: "web" })
    const mobile = runDetection({ code, filename: "Btn.tsx", platform: "mobile" })
    expect(web.findings.length).toBeGreaterThanOrEqual(mobile.findings.length)
  })
})