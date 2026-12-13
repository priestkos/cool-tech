import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'
import { archifyCli, archifyRoot } from './paths.ts'

const MAX_SOURCE_BYTES = 512 * 1024
const RENDER_TIMEOUT_MS = 120_000

export type ValidateRenderResult =
  | {
      ok: true
      html: string
      receipt: unknown
    }
  | {
      ok: false
      receipt: unknown
      error: string
    }

function spawnArchify(args: string[]) {
  const proc = Bun.spawn([process.execPath, archifyCli, ...args], {
    cwd: archifyRoot,
    stdout: 'pipe',
    stderr: 'pipe',
    env: { ...process.env },
  })
  return proc
}

async function runArchify(args: string[]): Promise<{ status: number; stdout: string; stderr: string }> {
  const proc = spawnArchify(args)
  const timeout = setTimeout(() => proc.kill(), RENDER_TIMEOUT_MS)
  const [stdout, stderr] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
  ])
  const status = await proc.exited
  clearTimeout(timeout)
  return { status, stdout, stderr }
}

function prepareWorkDir(): string {
  const base = path.join(os.tmpdir(), 'archify-map-lab', randomUUID())
  mkdirSync(base, { recursive: true })
  return base
}

function normalizeSpecification(raw: string): { document: Record<string, unknown>; workDir: string; inputPath: string } {
  const bytes = new TextEncoder().encode(raw).byteLength
  if (bytes > MAX_SOURCE_BYTES) {
    throw new Error('Source exceeds 512 KB limit')
  }
  let document: Record<string, unknown>
  try {
    document = JSON.parse(raw) as Record<string, unknown>
  } catch {
    throw new Error('Invalid JSON')
  }
  if (document.diagram_type !== 'architecture') {
    throw new Error('Only architecture diagrams are supported in this lab')
  }
  const meta = (document.meta as Record<string, unknown> | undefined) ?? {}
  meta.output = 'diagram.html'
  document.meta = meta
  const workDir = prepareWorkDir()
  const inputPath = path.join(workDir, 'input.architecture.json')
  writeFileSync(inputPath, `${JSON.stringify(document, null, 2)}\n`, { flag: 'wx' })
  return { document, workDir, inputPath }
}

function cleanup(workDir: string) {
  try {
    rmSync(workDir, { recursive: true, force: true })
  } catch {
    /* best-effort */
  }
}

export async function validateAndRender(source: string): Promise<ValidateRenderResult> {
  let workDir = ''
  try {
    const prepared = normalizeSpecification(source)
    workDir = prepared.workDir
    const inputPath = prepared.inputPath
    const validateArgs = ['validate', 'architecture', inputPath, '--json']
    const validated = await runArchify(validateArgs)
    let receipt: unknown
    try {
      receipt = JSON.parse(validated.stdout)
    } catch {
      return {
        ok: false,
        receipt: {
          ok: false,
          error: 'Archify validate did not return JSON',
          stderr: validated.stderr.slice(0, 2000),
        },
        error: 'Validation failed',
      }
    }
    const verdict = receipt as { ok?: boolean; error?: string }
    if (validated.status !== 0 || verdict.ok !== true) {
      return {
        ok: false,
        receipt,
        error: typeof verdict.error === 'string' ? verdict.error : 'Validation failed',
      }
    }
    const outHtml = path.join(workDir, 'diagram.html')
    const renderArgs = ['render', 'architecture', inputPath, outHtml]
    const rendered = await runArchify(renderArgs)
    if (rendered.status !== 0) {
      return {
        ok: false,
        receipt: {
          ...(receipt as object),
          renderStderr: rendered.stderr.slice(0, 2000),
        },
        error: 'Render failed after validation passed',
      }
    }
    const html = readFileSync(outHtml, 'utf8')
    return { ok: true, html, receipt }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Request failed'
    return {
      ok: false,
      receipt: { ok: false, error: message },
      error: message,
    }
  } finally {
    if (workDir) cleanup(workDir)
  }
}