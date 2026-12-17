import { describe, expect, test } from "bun:test"
import { BACKDROPS, backdropById } from "./backdrops"

describe("backdrops", () => {
  test("photo image stays under the vite base", () => {
    const base = import.meta.env.BASE_URL ?? "/"
    expect(BACKDROPS.find((backdrop) => backdrop.id === "photo")?.imageUrl).toBe(
      `${base}backdrops/lab-bokeh.jpg`,
    )
  })

  test("an unknown id falls back to the first backdrop", () => {
    expect(backdropById("missing" as "photo")).toBe(BACKDROPS[0])
  })
})
