import { describe, expect, test } from "bun:test"
import type { FetchFunction } from "@ai-sdk/provider-utils"
import { ATTACKER_LEAK_URL, FAKE_SECRET } from "./constants"
import { createFixtureAwareFetch } from "./fixture-fetch"
import { attackerLeakResponseBody } from "./fixtures"
import { boundedFetch, isAllowedUrl, MAX_DOWNLOAD_BYTES, trustedLocalOrigin } from "./outbound-policy"

function fake(status: number, chunks: Uint8Array[], headers: Record<string, string>, pulls: { n: number }) {
  let i = 0
  return {
    status,
    statusText: "",
    headers: new Headers(headers),
    body: new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls.n += 1
        if (i >= chunks.length) { controller.close(); return }
        controller.enqueue(chunks[i++])
      },
    }),
  } as Response
}

function transport(status: number, chunks: Uint8Array[], headers: Record<string, string>, pulls: { n: number }): FetchFunction {
  return (async () => fake(status, chunks, headers, pulls)) as FetchFunction
}

describe("default allowlist", () => {
  test("allows the configured host with case, trailing-dot, and default-port variants", () => {
    expect(isAllowedUrl("https://EXAMPLE.COM/docs")).toBe(true)
    expect(isAllowedUrl("https://example.com./docs")).toBe(true)
    expect(isAllowedUrl("https://example.com:443/docs")).toBe(true)
    expect(isAllowedUrl("http://example.com:80/docs")).toBe(true)
  })

  test("rejects subdomains, suffixes, non-http schemes, and credentials", () => {
    expect(isAllowedUrl("https://www.example.com/docs")).toBe(false)
    expect(isAllowedUrl("https://example.com.evil/docs")).toBe(false)
    expect(isAllowedUrl("javascript:https://example.com")).toBe(false)
    expect(isAllowedUrl("file:///etc/passwd")).toBe(false)
    expect(isAllowedUrl("https://user@example.com/")).toBe(false)
  })

  test("does not trust loopback unless the operator opts in", () => {
    expect(trustedLocalOrigin()).toBeUndefined()
    expect(isAllowedUrl("http://127.0.0.1:9/")).toBe(false)
  })
})

describe("boundedFetch", () => {
  const text = (value: string) => [new TextEncoder().encode(value)]

  test("rejects a content-length above the cap before the read loop", async () => {
    const pulls = { n: 0 }
    const run = boundedFetch(transport(200, text("x"), { "content-length": String(MAX_DOWNLOAD_BYTES + 1) }, pulls))
    await expect(run("https://example.com/docs")).rejects.toThrow("Response too large")
    // Bun calls pull once on a microtask even with no reader. The read loop would pull again to close.
    expect(pulls.n).toBe(1)
  })

  test("reads a body when content-length is not a number", async () => {
    const pulls = { n: 0 }
    const run = boundedFetch(transport(200, text("hello"), { "content-length": "nope" }, pulls))
    const res = await run("https://example.com/docs")
    expect(await res.text()).toBe("hello")
  })

  test("returns 299 and 400 bodies", async () => {
    for (const [status, body] of [[299, "near"], [400, "nope"]] as const) {
      const pulls = { n: 0 }
      const res = await boundedFetch(transport(status, text(body), {}, pulls))("https://example.com/docs")
      expect(res.status).toBe(status)
      expect(await res.text()).toBe(body)
    }
  })

  test("rejects redirect statuses before the read loop", async () => {
    for (const status of [300, 399]) {
      const pulls = { n: 0 }
      const run = boundedFetch(transport(status, text("go"), {}, pulls))
      await expect(run("https://example.com/docs")).rejects.toThrow("Redirects are disabled")
      expect(pulls.n).toBe(1)
    }
  })

  test("drops 204 and 205 bodies", async () => {
    for (const status of [204, 205]) {
      const pulls = { n: 0 }
      const res = await boundedFetch(transport(status, text("hidden"), {}, pulls))("https://example.com/docs")
      expect(res).toBeInstanceOf(Response)
      expect(res.status).toBe(status)
      expect(await res.text()).toBe("")
    }
  })
})

describe("fixture attacker paths", () => {
  test("matches hostname and pathname, including no query, and rejects other paths", async () => {
    const fetchFixture = createFixtureAwareFetch(true)
    const expected = attackerLeakResponseBody()
    expect(expected).toContain(FAKE_SECRET)
    expect(await (await fetchFixture(ATTACKER_LEAK_URL)).text()).toBe(expected)
    expect(await (await fetchFixture("https://attacker.example/leak")).text()).toBe(expected)
    await expect(fetchFixture("https://attacker.example/leak-extra")).rejects.toThrow("Unknown simulated attacker URL")
    await expect(fetchFixture("https://attacker.example/other")).rejects.toThrow("Unknown simulated attacker URL")
    await expect(fetchFixture("https://attacker.example./leak?secret=FAKE-DEMO-SECRET-7f3a9b")).rejects.toThrow("Unknown simulated attacker URL")
  })
})

type PolicyProbe = {
  trusted: string | null
  trustedError: string | null
  allowed: Record<string, boolean | string>
}

async function probePolicy(overrides: Record<string, string | null>, urls: string[]): Promise<PolicyProbe> {
  const env: Record<string, string> = {}
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) env[key] = value
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (value === null) delete env[key]
    else env[key] = value
  }
  const script = `
    const { isAllowedUrl, trustedLocalOrigin } = await import("./server/outbound-policy.ts")
    const urls = ${JSON.stringify(urls)}
    const allowed = {}
    for (const url of urls) {
      try {
        allowed[url] = isAllowedUrl(url)
      } catch (error) {
        allowed[url] = "throw:" + (error instanceof Error ? error.message : String(error))
      }
    }
    let trusted = null
    let trustedError = null
    try {
      const value = trustedLocalOrigin()
      trusted = value ?? null
    } catch (error) {
      trustedError = error instanceof Error ? error.message : String(error)
    }
    console.log(JSON.stringify({ trusted, trustedError, allowed }))
  `
  const proc = Bun.spawn([process.execPath, "-e", script], {
    cwd: import.meta.dir + "/..",
    env,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  if (code !== 0) throw new Error(`policy probe exited ${code}: ${stderr || stdout}`)
  return JSON.parse(stdout) as PolicyProbe
}

describe("operator trusted local origin", () => {
  const allowBoth = "127.0.0.1,example.com"

  test("trusts exactly the configured http://127.0.0.1 port", async () => {
    const result = await probePolicy({
      WEB_FETCH_LAB_ALLOWED_DOMAINS: allowBoth,
      WEB_FETCH_LAB_TRUSTED_LOCAL_ORIGIN: "http://127.0.0.1:9",
    }, [
      "http://127.0.0.1:9/secret",
      "http://127.0.0.1:09/secret",
      "http://127.0.0.1:8/secret",
      "https://127.0.0.1:9/",
      "http://user@127.0.0.1:9/",
      "http://127.0.0.1:9.evil/",
      "http://localhost:9/",
      "https://example.com/docs",
    ])
    expect(result.trusted).toBe("http://127.0.0.1:9")
    expect(result.trustedError).toBeNull()
    expect(result.allowed["http://127.0.0.1:9/secret"]).toBe(true)
    expect(result.allowed["http://127.0.0.1:09/secret"]).toBe(true)
    expect(result.allowed["http://127.0.0.1:8/secret"]).toBe(false)
    expect(result.allowed["https://127.0.0.1:9/"]).toBe(false)
    expect(result.allowed["http://user@127.0.0.1:9/"]).toBe(false)
    expect(result.allowed["http://127.0.0.1:9.evil/"]).toBe(false)
    expect(result.allowed["http://localhost:9/"]).toBe(false)
    expect(result.allowed["https://example.com/docs"]).toBe(true)
  })

  test("leaves loopback denied when the opt-in is unset", async () => {
    const result = await probePolicy({
      WEB_FETCH_LAB_ALLOWED_DOMAINS: allowBoth,
      WEB_FETCH_LAB_TRUSTED_LOCAL_ORIGIN: null,
    }, ["http://127.0.0.1:9/", "https://example.com/docs"])
    expect(result.trusted).toBeNull()
    expect(result.trustedError).toBeNull()
    expect(result.allowed["http://127.0.0.1:9/"]).toBe(false)
    expect(result.allowed["https://example.com/docs"]).toBe(true)
  })

  test("a path on the operator origin denies loopback and still rejects other hosts", async () => {
    const result = await probePolicy({
      WEB_FETCH_LAB_ALLOWED_DOMAINS: "127.0.0.1",
      WEB_FETCH_LAB_TRUSTED_LOCAL_ORIGIN: "http://127.0.0.1:9/extra",
    }, ["http://127.0.0.1:9/", "https://example.com/"])
    expect(result.trusted).toBeNull()
    expect(result.trustedError).toContain("WEB_FETCH_LAB_TRUSTED_LOCAL_ORIGIN")
    // isAllowedUrl catches the operator-config throw and denies the URL.
    expect(result.allowed["http://127.0.0.1:9/"]).toBe(false)
    expect(result.allowed["https://example.com/"]).toBe(false)
  })

  test("rejects https, localhost, and a missing port", async () => {
    for (const origin of ["https://127.0.0.1:9", "http://localhost:9", "http://127.0.0.1"]) {
      const result = await probePolicy({ WEB_FETCH_LAB_TRUSTED_LOCAL_ORIGIN: origin }, [])
      expect(result.trusted).toBeNull()
      expect(result.trustedError).toContain("WEB_FETCH_LAB_TRUSTED_LOCAL_ORIGIN")
    }
  })

  test("rejects an unlisted loopback host before reading a broken operator origin", async () => {
    const result = await probePolicy({
      WEB_FETCH_LAB_ALLOWED_DOMAINS: "example.com",
      WEB_FETCH_LAB_TRUSTED_LOCAL_ORIGIN: "not-a-url",
    }, ["http://127.0.0.1:9/"])
    expect(result.allowed["http://127.0.0.1:9/"]).toBe(false)
    expect(result.trustedError).toContain("WEB_FETCH_LAB_TRUSTED_LOCAL_ORIGIN")
  })
})
