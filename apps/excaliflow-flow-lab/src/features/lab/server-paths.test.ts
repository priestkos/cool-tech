import { createRequire } from "node:module"
import http from "node:http"
import { readFileSync } from "node:fs"
import path from "node:path"
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import type { Server } from "node:http"

const require = createRequire(import.meta.url)
const server = require("../../../public/excaliflow/server.js") as Server
const ENGINE = path.join(import.meta.dirname, "../../../public/excaliflow")

let port = 0

function rawRequest(method: string, urlPath: string) {
  return new Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }>(
    (resolve, reject) => {
      const req = http.request(
        { hostname: "127.0.0.1", port, method, path: urlPath },
        (res) => {
          const chunks: Buffer[] = []
          res.on("data", (chunk: Buffer) => chunks.push(chunk))
          res.on("end", () =>
            resolve({
              status: res.statusCode ?? 0,
              headers: res.headers,
              body: Buffer.concat(chunks),
            }),
          )
        },
      )
      req.on("error", reject)
      req.end()
    },
  )
}

beforeAll(async () => {
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve)
  })
  const address = server.address()
  if (address === null || typeof address === "string") {
    throw new Error("expected a TCP port")
  }
  port = address.port
})

afterAll(async () => {
  if (!server.listening) return
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()))
  })
})

describe("vendored static server path checks", () => {
  test("serves files inside the engine root", async () => {
    const file = readFileSync(path.join(ENGINE, "package.json"))
    const got = await rawRequest("GET", "/package.json")
    expect(got.status).toBe(200)
    expect(got.headers["content-type"]).toBe("application/json; charset=utf-8")
    expect(got.headers["cache-control"]).toBe("no-cache")
    expect(got.body.equals(file)).toBe(true)

    const queried = await rawRequest("GET", "/package.json?x=1")
    expect(queried.status).toBe(200)
    expect(queried.body.equals(file)).toBe(true)

    const slashed = await rawRequest("GET", "//package.json")
    expect(slashed.status).toBe(200)
    expect(slashed.body.equals(file)).toBe(true)

    const index = readFileSync(path.join(ENGINE, "index.html"))
    const trailed = await rawRequest("GET", "/index.html/")
    expect(trailed.status).toBe(200)
    expect(trailed.headers["content-type"]).toBe("text/html; charset=utf-8")
    expect(trailed.body.equals(index)).toBe(true)
  })

  test("HEAD returns length and an empty body", async () => {
    const file = readFileSync(path.join(ENGINE, "package.json"))
    const got = await rawRequest("HEAD", "/package.json")
    expect(got.status).toBe(200)
    expect(Number(got.headers["content-length"])).toBe(file.length)
    expect(got.body.length).toBe(0)

    const font = await rawRequest("HEAD", "/fonts/excalidraw/Virgil.woff2")
    expect(font.status).toBe(200)
    expect(font.headers["content-type"]).toBe("font/woff2")
    expect(font.body.length).toBe(0)
  })

  test("unknown extensions and dotfiles stay inside the root", async () => {
    const ignore = readFileSync(path.join(ENGINE, ".gitignore"))
    const got = await rawRequest("GET", "/.gitignore")
    expect(got.status).toBe(200)
    expect(got.headers["content-type"]).toBe("application/octet-stream")
    expect(got.body.equals(ignore)).toBe(true)

    const script = await rawRequest("GET", "/verify.js")
    expect(script.status).toBe(200)
    expect(script.headers["content-type"]).toBe("application/javascript; charset=utf-8")
  })

  test("rejects traversal, root-only paths, and bad escapes", async () => {
    for (const urlPath of [
      "/../package.json",
      "/foo/../../package.json",
      "/%2e%2e/package.json",
      "/%2e%2e%2fpackage.json",
      "/%2e%2e%5cpackage.json",
      "/foo/..",
      "/../../../etc/passwd",
    ]) {
      const got = await rawRequest("GET", urlPath)
      expect(got.status, urlPath).toBeGreaterThanOrEqual(400)
      expect(got.status, urlPath).toBeLessThan(500)
    }

    const root = await rawRequest("GET", "/.")
    expect(root.status).toBeGreaterThanOrEqual(400)
    expect(root.status).toBeLessThan(500)

    for (const urlPath of ["/%", "/%ZZ"]) {
      const got = await rawRequest("GET", urlPath)
      expect(got.status, urlPath).toBe(400)
      expect(got.body.toString()).toBe("400 Bad Request")
    }
  })

  test("a leading slash is joined under the engine root", async () => {
    const got = await rawRequest("GET", "/etc/passwd")
    expect(got.status).toBe(404)
    expect(got.body.toString()).toBe("404 Not Found")

    const once = await rawRequest("GET", "/%252e%252e/package.json")
    expect(once.status).toBe(404)
    expect(once.body.toString()).toBe("404 Not Found")
  })

  test("directories are not listings", async () => {
    for (const urlPath of ["/fonts", "/fonts/", "/no-such-file.txt"]) {
      const got = await rawRequest("GET", urlPath)
      expect(got.status, urlPath).toBe(404)
      expect(got.body.toString()).toBe("404 Not Found")
    }
  })

  test("only GET and HEAD are allowed", async () => {
    for (const method of ["POST", "PUT"]) {
      const got = await rawRequest(method, "/package.json")
      expect(got.status, method).toBe(405)
      expect(got.body.toString()).toBe("405 Method Not Allowed")
    }
  })
})
