import { describe, expect, test } from "bun:test"
import { handleRequest } from "../server/index"

describe("slicer API validation", () => {
  test("rejects non-image upload", async () => {
    const request = new Request("http://localhost:3924/api/slice", {
      method: "POST",
      headers: { host: "localhost:3924", "content-type": "application/json" },
      body: JSON.stringify({ name: "note.txt", type: "text/plain", data: "bm90IGFuIGltYWdl", options: {} }),
    })
    expect((await handleRequest(request)).status).toBe(415)
  })
})
