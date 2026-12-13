import { describe, expect, test } from "bun:test"
import {
  decodeHtmlEntities,
  escRe,
  hasArrowInSampleCopy,
  sanitizeMdHtmlSample,
  stripHtmlComments,
  stripHtmlTags,
  stripScriptStyleBlocks,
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

  test("stripHtmlComments accepts --!> terminators", () => {
    expect(stripHtmlComments("a<!-- hidden --!>b")).toBe("ab")
    expect(stripHtmlComments("a<!-- still open")).toBe("a<!-- still open")
  })

  test("stripScriptStyleBlocks removes style and malformed script closers", () => {
    const html =
      '<style>.x{}</style><p>1</p><SCRIPT>evil()</SCRIPT foo="bar">'
    expect(stripScriptStyleBlocks(html)).toBe("<p>1</p>")
    expect(sanitizeMdHtmlSample(html)).toBe("1")
  })

  test("sanitizeMdHtmlSample leaves visible text between tags", () => {
    expect(sanitizeMdHtmlSample("<div>hello <!-- c --> world</div>")).toBe(
      "hello  world",
    )
  })

  test("hasArrowInSampleCopy flags gate-63 arrow glyphs and ASCII arrows", () => {
    for (const s of ["←", "→", "↗", "↘", "↩", "->", "-->"]) {
      expect(hasArrowInSampleCopy(`click ${s}`)).toBe(true)
    }
    expect(hasArrowInSampleCopy("plain label")).toBe(false)
    expect(hasArrowInSampleCopy("hyphen - dash")).toBe(false)
    expect(hasArrowInSampleCopy("greater than sign alone")).toBe(false)
  })
})