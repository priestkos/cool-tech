import { describe, expect, test } from "bun:test"
import {
  extensionOf,
  formatKindFromName,
  isSafeHttpUrl,
  isSupportedOfficeFile,
} from "./safe"

describe("office file names", () => {
  test("extensionOf uses the last dot and lowercases", () => {
    expect(extensionOf("Report.DOCX")).toBe(".docx")
    expect(extensionOf("archive.tar.xlsx")).toBe(".xlsx")
    expect(extensionOf("no-extension")).toBe("")
    expect(extensionOf("")).toBe("")
    expect(extensionOf(".hidden")).toBe(".hidden")
  })

  test("accepts the office extensions the loader advertises", () => {
    for (const name of [
      "a.docx",
      "a.doc",
      "a.odt",
      "a.xlsx",
      "a.pptx",
      "a.ppt",
      "a.odp",
      "Sheet.XLSX",
    ]) {
      expect(isSupportedOfficeFile(name)).toBe(true)
    }
  })

  test("rejects lookalikes, missing extensions, and unrelated types", () => {
    for (const name of [
      "notes.pdf",
      "sheet.xlsx.exe",
      "docx",
      "file.",
      "file.xlsm",
      "file.csv",
      "",
    ]) {
      expect(isSupportedOfficeFile(name)).toBe(false)
    }
  })

  test("maps names onto the three lab tabs", () => {
    expect(formatKindFromName("brief.doc")).toBe("word")
    expect(formatKindFromName("brief.odt")).toBe("word")
    expect(formatKindFromName("book.xlsx")).toBe("excel")
    expect(formatKindFromName("deck.ppt")).toBe("powerpoint")
    expect(formatKindFromName("deck.odp")).toBe("powerpoint")
    expect(formatKindFromName("book.XLSX")).toBe("excel")
    expect(formatKindFromName("notes.pdf")).toBeNull()
    expect(formatKindFromName("xlsx")).toBeNull()
  })
})

describe("isSafeHttpUrl", () => {
  test("allows http and https only", () => {
    expect(isSafeHttpUrl("https://docs.extend.ai/office-kit/overview")).toBe(true)
    expect(isSafeHttpUrl("http://localhost:5173/samples/lab-report.docx")).toBe(true)
  })

  test("rejects script, data, file, and relative hrefs", () => {
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false)
    expect(isSafeHttpUrl("data:text/html,hi")).toBe(false)
    expect(isSafeHttpUrl("file:///etc/passwd")).toBe(false)
    expect(isSafeHttpUrl("/apps/extend-office-kit-lab/")).toBe(false)
    expect(isSafeHttpUrl("")).toBe(false)
    expect(isSafeHttpUrl("https://")).toBe(false)
  })
})
