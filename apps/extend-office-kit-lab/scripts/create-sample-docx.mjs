#!/usr/bin/env node
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import {
  createMinimalDocxPackage,
  initWasm,
  packageToArrayBuffer,
} from "@extend-ai/react-docx"

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..")
const outDir = path.join(root, "public", "samples")
const outPath = path.join(outDir, "lab-report.docx")

const WORD_MAIN_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"

const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="${WORD_MAIN_NS}">
  <w:body>
    <w:p>
      <w:pPr><w:pStyle w:val="Heading1"/></w:pPr>
      <w:r><w:t>Extend Office Kit Lab</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:pStyle w:val="Heading2"/></w:pPr>
      <w:r><w:t>Sample report</w:t></w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:t>This paragraph demonstrates in-browser DOCX parsing, viewing, and editing with @extend-ai/react-docx.</w:t>
      </w:r>
    </w:p>
    <w:tbl>
      <w:tr>
        <w:tc><w:p><w:r><w:t>Package</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Format</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>@extend-ai/react-docx</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>DOCX</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>@extend-ai/react-xlsx</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>XLSX</w:t></w:r></w:p></w:tc>
      </w:tr>
    </w:tbl>
    <w:p><w:r><w:t>• Parse documents locally in WebAssembly</w:t></w:r></w:p>
    <w:p><w:r><w:t>• No API keys or server upload</w:t></w:r></w:p>
    <w:p><w:r><w:t>• Inspect structured document blocks</w:t></w:r></w:p>
    <w:sectPr>
      <w:pgSz w:w="12240" w:h="15840"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`

await initWasm()
const pkg = createMinimalDocxPackage(documentXml)
const bytes = await packageToArrayBuffer(pkg)
fs.mkdirSync(outDir, { recursive: true })
fs.writeFileSync(outPath, Buffer.from(bytes))
console.log(`Wrote ${outPath} (${bytes.byteLength} bytes)`)