import { expect, test } from "bun:test"
import { mkdir, rm, utimes, writeFile } from "node:fs/promises"
import path from "node:path"
import { APP_ROOT } from "../server/paths"
import { readJobFile } from "../server/slicer"
import { handleRequest } from "../server/index"

test("refuses a cross-site multipart upload before processing it", async () => {
  const body = new FormData()
  body.append("file", Bun.file(new URL("../public/gallery/round-pot-sheet.png", import.meta.url)), "round-pot.png")
  body.append("slices", "20")
  const request = new Request("http://localhost:3924/api/slice", {
    method: "POST",
    headers: { host: "localhost:3924", origin: "https://attacker.example" },
    body,
  })
  const response = await handleRequest(request)
  expect(response.status).toBe(403)
})

test("refuses plain text even from a loopback client", async () => {
  const request = new Request("http://localhost:3924/api/slice", {
    method: "POST",
    headers: { host: "localhost:3924", "content-type": "text/plain" },
    body: "{}",
  })
  expect((await handleRequest(request)).status).toBe(415)
})

test("stops oversized streamed JSON before parsing", async () => {
  const chunk = new Uint8Array(1024 * 1024)
  let sent = 0
  const stream = new ReadableStream({
    pull(controller) {
      if (++sent > 16) controller.close()
      else controller.enqueue(chunk)
    },
  })
  const request = new Request("http://localhost:3924/api/slice", {
    method: "POST",
    headers: { host: "localhost:3924", "content-type": "application/json" },
    body: stream,
  })
  expect((await handleRequest(request)).status).toBe(413)
})

test("same-origin JSON upload completes and returns job assets", async () => {
  const request = new Request("http://localhost:3924/api/slice", {
    method: "POST",
    headers: { host: "localhost:3924", origin: "http://localhost:5173", "content-type": "application/json" },
    body: JSON.stringify({
      name: "round-pot.png", type: "image/png",
      data: Buffer.from(await Bun.file(new URL("../public/gallery/round-pot-sheet.png", import.meta.url)).arrayBuffer()).toString("base64"),
      options: { slices: 20, round: true, colours: 24, order: "auto", sideNose: "left", shade: 0.2 },
    }),
  })
  const response = await handleRequest(request)
  if (response.status !== 200) console.log(await response.clone().text())
  expect(response.status).toBe(200)
  const result = await response.json() as { stripUrl: string }
  expect((await handleRequest(new Request(`http://localhost:3924${result.stripUrl}`))).status).toBe(200)
}, 120000)

test("caps simultaneous body readers before either finishes", async () => {
  const controllers: ReadableStreamDefaultController<Uint8Array>[] = []
  const start = () => handleRequest(new Request("http://localhost:3924/api/slice", {
    method: "POST",
    headers: { host: "localhost:3924", "content-type": "application/json" },
    body: new ReadableStream({ start(c) { controllers.push(c) } }),
  }))
  const a = start()
  const b = start()
  const c = start()
  expect((await c).status).toBe(429)
  controllers.forEach((controller) => controller.close())
  await Promise.all([a, b])
})

test("rejects out-of-range slice counts before launching the CLI", async () => {
  const request = new Request("http://localhost:3924/api/slice", {
    method: "POST",
    headers: { host: "localhost:3924", "content-type": "application/json" },
    body: JSON.stringify({
      name: "round-pot.png", type: "image/png",
      data: Buffer.from(await Bun.file(new URL("../public/gallery/round-pot-sheet.png", import.meta.url)).arrayBuffer()).toString("base64"),
      options: { slices: -1 },
    }),
  })
  expect((await handleRequest(request)).status).toBe(400)
})

test("expired job files are not retained or served", async () => {
  const id = crypto.randomUUID()
  const dir = path.join(APP_ROOT, ".cache/slicer-jobs", id)
  await mkdir(dir, { recursive: true })
  try {
    await writeFile(path.join(dir, "x-strip.png"), "not image")
    const old = new Date(Date.now() - 48 * 60 * 60 * 1000)
    await utimes(dir, old, old)
    expect(await readJobFile(id, "strip")).toBeNull()
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test("rejects image headers that announce excessive dimensions", async () => {
  const png = Buffer.alloc(33)
  Buffer.from([137,80,78,71,13,10,26,10]).copy(png)
  png.writeUInt32BE(13, 8)
  png.write("IHDR", 12)
  png.writeUInt32BE(50000, 16)
  png.writeUInt32BE(50000, 20)
  const request = new Request("http://localhost:3924/api/slice", {
    method: "POST",
    headers: { host: "localhost:3924", "content-type": "application/json" },
    body: JSON.stringify({name:"bomb.png", type:"image/png", data:png.toString("base64"), options:{slices:20}}),
  })
  expect((await handleRequest(request)).status).toBe(413)
})
