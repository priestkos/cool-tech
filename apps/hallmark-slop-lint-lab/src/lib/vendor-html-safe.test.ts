import { describe, expect, test } from "bun:test"
import {
  decodeHtmlEntities,
  escRe,
  sanitizeMdHtmlSample,
  stripHtmlTags,
} from "../../vendor/hallmark/skills/hallmark/scripts/html-safe.mjs"

describe("vendor html-safe patch", () => {
  test("stripHtmlTags removes nested script tag splices", () => {
    const stripped = stripHtmlTags("<scr<script>ipt>alert(1)</scr</script>ipt>")
    expect(stripped).not.toMatch(/[<>]/)
    expect(stripped.toLowerCase()).not.toContain("script")
  })

  test("decodeHtmlEntities unescapes &amp; after &lt;", () => {
    expect(decodeHtmlEntities("&amp;lt;")).toBe("&lt;")
    expect(decodeHtmlEntities("&amp;lt;tag&amp;gt;")).toBe("&lt;tag&gt;")
  })

  test("sanitizeMdHtmlSample matches closing script tags with whitespace", () => {
    const html = '<p>x</p><script type="text/javascript">bad()</script ><p>y</p>'
    expect(sanitizeMdHtmlSample(html)).toBe("xy")
  })

  test("escRe escapes regex metacharacters in slugs", () => {
    expect(escRe("a.b")).toBe("a\\.b")
    new RegExp(`\\b${escRe("theme.slug")}:`).test("theme.slug: navy")
  })
})