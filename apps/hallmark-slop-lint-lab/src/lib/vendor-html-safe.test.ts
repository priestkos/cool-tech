import { describe, expect, test } from "bun:test"
import {
  decodeHtmlEntities,
  decodeHtmlEntitiesPlain,
  escRe,
  extractInlineScriptBodies,
  hasArrowInSampleCopy,
  maskHtmlComments,
  maskScriptStylePaired,
  sanitizeMdHtmlSample,
  stripHtmlComments,
  stripHtmlTags,
  stripScriptBlocks,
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
    expect(new RegExp(`\\b${escRe("theme.slug")}:`).test("theme.slug: navy")).toBe(true)
    const dotted = new RegExp(`\\b${escRe("a.b")}:`)
    expect(dotted.test("a.b: navy")).toBe(true)
    expect(dotted.test("axb: navy")).toBe(false)
    expect(new RegExp("\\ba.b:").test("axb: navy")).toBe(true)
    expect(escRe("(a+)")).toBe("\\(a\\+\\)")
  })

  test("stripHtmlComments removes both closers and stops at the first one", () => {
    expect(stripHtmlComments("a<!--<script>alert(1)</script>--!>b")).toBe("ab")
    expect(stripHtmlComments("a<!--hidden-->b")).toBe("ab")
    expect(stripHtmlComments("<!-- <!-- -->still-->")).toBe("still-->")
  })

  test("stripScriptStyleBlocks removes script and style with a loose closer", () => {
    expect(
      stripScriptStyleBlocks(
        "pre<SCRIPT>bad()</SCRIPT>mid<style>bad()</style >end<style>bad()</style\n>tail",
      ),
    ).toBe("premidendtail")
  })

  test("stripScriptBlocks leaves style blocks in place", () => {
    const kept = stripScriptBlocks("<style>keep</style><script>go()</script>tail")
    expect(kept).toBe("<style>keep</style>tail")
    expect(kept).not.toContain("go()")
  })

  test("stripHtmlTags ends a nested script at the first closer", () => {
    expect(stripHtmlTags("<script>outer<script>inner</script>tail</script>")).toBe("tail")
  })

  test("sanitizeMdHtmlSample requires the bang closer and drops style blocks", () => {
    const visible = sanitizeMdHtmlSample("<!--<b>hidden</b>--!>visible")
    expect(visible).toBe("visible")
    expect(visible).not.toContain("hidden")
    expect(sanitizeMdHtmlSample("<STYLE>hidden</STYLE><p>ok</p>")).toBe("ok")
  })

  test("extractInlineScriptBodies keeps each body and a trailing newline", () => {
    expect(extractInlineScriptBodies("<script>a()</script ><SCRIPT>b()</SCRIPT>")).toBe("a()\nb()\n")
  })

  test("decodeHtmlEntities decodes one level and keeps case-insensitive names", () => {
    expect(decodeHtmlEntities("&lt;script&gt;")).toBe("<script>")
    expect(decodeHtmlEntities("&LT;")).toBe("<")
    const once = decodeHtmlEntities("&amp;lt;script&amp;gt;")
    expect(once).toBe("&lt;script&gt;")
    expect(once).not.toContain("<")
  })

  test("decodeHtmlEntitiesPlain turns named entities into spaces before amp", () => {
    const plain = decodeHtmlEntitiesPlain("&amp;lt;script&amp;gt;")
    expect(plain).toBe(" lt;script gt;")
    expect(plain).not.toContain("<")
  })

  test("maskHtmlComments pads the comment and keeps the newline", () => {
    const masked = maskHtmlComments("A<!--x\ny--!>B", (m) => m.replace(/[^\n]/g, " "))
    expect(masked).toBe("A     \n     B")
    expect(masked).not.toContain("<")
  })

  test("maskScriptStylePaired blanks the body and keeps the tags", () => {
    const masked = maskScriptStylePaired("<script>ab</script>Z", (m) => m.replace(/[^\n]/g, " "))
    expect(masked).toBe("<script>  </script>Z")
    expect(masked.endsWith("Z")).toBe(true)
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