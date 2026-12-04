import { afterAll, describe, expect, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { resolveVendorStatic } from "./vendor-static"

const root = fs.mkdtempSync(path.join(os.tmpdir(), "directed-ocean-vendor-"))
const vendorRoot = path.join(root, "directed-ocean")

afterAll(() => {
  fs.rmSync(root, { recursive: true, force: true })
})

function write(rel: string, contents: string) {
  const file = path.join(root, rel)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, contents)
}

write("directed-ocean/index.html", "home")
write("directed-ocean/app.js", "js")
write("directed-ocean/logo.png", "")
write("directed-ocean/style.css", "")
write("directed-ocean/note.json", "")
write("directed-ocean/README.md", "")
write("directed-ocean/sub/nested.txt", "nested")
write("directed-ocean-evil/secret.txt", "secret")
write("secret.txt", "parent-secret")

describe("resolveVendorStatic", () => {
  test("unrelated urls are left to the next handler", () => {
    expect(resolveVendorStatic(vendorRoot, undefined)).toEqual({ action: "next" })
    expect(resolveVendorStatic(vendorRoot, "")).toEqual({ action: "next" })
    expect(resolveVendorStatic(vendorRoot, "/other")).toEqual({ action: "next" })
    expect(resolveVendorStatic(vendorRoot, "/Vendor/directed-ocean/app.js")).toEqual({
      action: "next",
    })
  })

  test("the vendor directory itself serves index.html", () => {
    for (const url of ["/vendor/directed-ocean", "/vendor/directed-ocean/"]) {
      expect(resolveVendorStatic(vendorRoot, url)).toEqual({
        action: "file",
        file: path.join(vendorRoot, "index.html"),
        contentType: "text/html; charset=utf-8",
      })
    }
  })

  test("known extensions keep their content types", () => {
    expect(resolveVendorStatic(vendorRoot, "/vendor/directed-ocean/app.js?hide=barge")).toEqual({
      action: "file",
      file: path.join(vendorRoot, "app.js"),
      contentType: "text/javascript; charset=utf-8",
    })
    expect(resolveVendorStatic(vendorRoot, "/vendor/directed-ocean/logo.png")).toEqual({
      action: "file",
      file: path.join(vendorRoot, "logo.png"),
      contentType: "image/png",
    })
    expect(resolveVendorStatic(vendorRoot, "/vendor/directed-ocean/style.css")).toEqual({
      action: "file",
      file: path.join(vendorRoot, "style.css"),
      contentType: "text/css; charset=utf-8",
    })
    expect(resolveVendorStatic(vendorRoot, "/vendor/directed-ocean/note.json")).toEqual({
      action: "file",
      file: path.join(vendorRoot, "note.json"),
      contentType: "application/json",
    })
    expect(resolveVendorStatic(vendorRoot, "/vendor/directed-ocean/README.md")).toEqual({
      action: "file",
      file: path.join(vendorRoot, "README.md"),
      contentType: "text/markdown; charset=utf-8",
    })
  })

  test("an unknown extension is an octet stream", () => {
    expect(resolveVendorStatic(vendorRoot, "/vendor/directed-ocean/sub/nested.txt")).toEqual({
      action: "file",
      file: path.join(vendorRoot, "sub", "nested.txt"),
      contentType: "application/octet-stream",
    })
  })

  test("missing files and directories are not found", () => {
    expect(resolveVendorStatic(vendorRoot, "/vendor/directed-ocean/missing.js")).toEqual({
      action: "not-found",
    })
    expect(resolveVendorStatic(vendorRoot, "/vendor/directed-ocean/sub")).toEqual({
      action: "not-found",
    })
    expect(resolveVendorStatic(vendorRoot, "/vendor/directed-ocean/sub/")).toEqual({
      action: "not-found",
    })
    expect(resolveVendorStatic(vendorRoot, "/vendor/directed-ocean/index.html/")).toEqual({
      action: "not-found",
    })
  })

  test("dot-dot that normalizes outside the vendor root is not found", () => {
    expect(resolveVendorStatic(vendorRoot, "/vendor/directed-ocean/%2e%2e%2fsecret.txt")).toEqual({
      action: "not-found",
    })
  })

  test("malformed percents throw", () => {
    expect(() => resolveVendorStatic(vendorRoot, "/vendor/directed-ocean/%")).toThrow(URIError)
    expect(() => resolveVendorStatic(vendorRoot, "/vendor/directed-ocean/%ZZ")).toThrow(URIError)
  })

  test("a prefix sibling still resolves outside the vendor directory", () => {
    expect(
      resolveVendorStatic(
        vendorRoot,
        "/vendor/directed-ocean%2e%2e/directed-ocean-evil/secret.txt",
      ),
    ).toEqual({
      action: "file",
      file: path.join(root, "directed-ocean-evil", "secret.txt"),
      contentType: "application/octet-stream",
    })
  })

  test("a double-encoded dot segment stays inside the vendor directory", () => {
    expect(resolveVendorStatic(vendorRoot, "/vendor/directed-ocean/%252e%252e/secret.txt")).toEqual({
      action: "not-found",
    })
  })
})
