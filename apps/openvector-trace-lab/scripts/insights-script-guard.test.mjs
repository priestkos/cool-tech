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

  test("cloudflareinsights.com is forbidden", () => {
    expect(isForbiddenInsightsHostname("cloudflareinsights.com")).toBe(true)
  })

  test("www strip and case fold the apex host", () => {
    expect(isForbiddenInsightsHostname("WWW.CloudflareInsights.com")).toBe(true)
  })

  test("a lookalike suffix is not the apex host", () => {
    expect(isForbiddenInsightsHostname("evil.cloudflareinsights.com")).toBe(false)
  })

  test("a script tag with no src does not throw", () => {
    expect(() => assertNoForbiddenInsightsScriptSrc("<script>console.log(1)</script>")).not.toThrow()
  })

  test("an unparseable script src throws", () => {
    expect(() => assertNoForbiddenInsightsScriptSrc('<script src="http://["></script>')).toThrow(
      "Invalid script src URL",
    )
  })

  test("a single-quoted beacon src throws", () => {
    const html = "<script src='https://static.cloudflareinsights.com/beacon.min.js'></script>"
    expect(() => assertNoForbiddenInsightsScriptSrc(html)).toThrow()
  })

  test("a clean script before a beacon script still throws", () => {
    const html = [
      '<script type="module" src="openvector.js"></script>',
      '<script src="https://static.cloudflareinsights.com/beacon.min.js"></script>',
    ].join("")
    expect(() => assertNoForbiddenInsightsScriptSrc(html)).toThrow()
  })
})