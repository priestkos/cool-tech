import { describe, expect, test } from "bun:test"
import {
  assertNoForbiddenInsightsScriptSrc,
  isForbiddenInsightsHostname,
} from "./insights-script-guard.mjs"

describe("insights-script-guard", () => {
  test("flags cloudflare insights hosts via URL hostname", () => {
    expect(isForbiddenInsightsHostname("static.cloudflareinsights.com")).toBe(true)
    expect(isForbiddenInsightsHostname("www.static.cloudflareinsights.com")).toBe(true)
    expect(isForbiddenInsightsHostname("cdn.example.com")).toBe(false)
  })

  test("assertNoForbiddenInsightsScriptSrc allows clean html", () => {
    const html = '<script type="module" src="openvector.js"></script>'
    expect(() => assertNoForbiddenInsightsScriptSrc(html)).not.toThrow()
  })

  test("assertNoForbiddenInsightsScriptSrc rejects beacon script src", () => {
    const html =
      '<script defer src="https://static.cloudflareinsights.com/beacon.min.js"></script>'
    expect(() => assertNoForbiddenInsightsScriptSrc(html)).toThrow()
  })
})