#!/usr/bin/env node
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cutoff = new Date('2026-12-22T11:29:00.000Z');
const lockPath = path.join(__dirname, '../bun.lock');
const lockText = fs.readFileSync(lockPath, 'utf8');
const pkgRegex = /":\s*\["(@?[^"]+@[^"]+)"/g;
const seen = new Set();
const entries = [];
const packageTimeCache = new Map();

async function publishedAt(name, version) {
  if (!packageTimeCache.has(name)) {
    const res = await fetch(`https://registry.npmjs.org/${encodeURIComponent(name)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const meta = await res.json();
    packageTimeCache.set(name, meta.time ?? {});
  }
  const time = packageTimeCache.get(name)[version];
  if (!time) throw new Error('missing time entry');
  return new Date(time);
}

for (const match of lockText.matchAll(pkgRegex)) {
  const id = match[1];
  if (seen.has(id)) continue;
  seen.add(id);

  const at = id.lastIndexOf('@');
  if (at <= 0) continue;
  const name = id.slice(0, at);
  const version = id.slice(at + 1);

  try {
    const published = await publishedAt(name, version);
    entries.push({
      name,
      version,
      published: published.toISOString(),
      eligible: published <= cutoff,
    });
  } catch (error) {
    entries.push({ name, version, eligible: false, error: String(error) });
  }
}

const ineligible = entries.filter((e) => !e.eligible);
const downgrades = [
  {
    package: 'three',
    upstream: '0.186.1',
    lab: '0.177.0',
    reason: '72h publish-age rule at lab build time',
  },
  {
    package: '@mediapipe/tasks-vision',
    upstream: '1.2.2',
    lab: '0.10.20',
    reason: '1.x line too new for cutoff; 0.10.x satisfies age gate',
  },
  {
    package: 'lucide-react',
    upstream: '1.16.0',
    lab: '0.544.0',
    reason: 'pinned to last 0.x release before cutoff',
  },
];

let bunAudit = { advisoryCount: 0, clean: true, output: '' };
try {
  const output = execSync('bun audit', {
    cwd: path.join(__dirname, '..'),
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  bunAudit = { advisoryCount: 0, clean: true, output: output.trim() };
} catch (error) {
  const stdout = error?.stdout?.toString?.() ?? '';
  const stderr = error?.stderr?.toString?.() ?? '';
  const combined = `${stdout}\n${stderr}`.trim();
  const match = combined.match(/(\d+)\s+vulnerabilit/i);
  bunAudit = {
    advisoryCount: match ? Number(match[1]) : -1,
    clean: false,
    output: combined,
  };
}

const summary = {
  auditedAtUtc: new Date().toISOString(),
  cutoffUtc: cutoff.toISOString(),
  packageCount: entries.length,
  ineligibleCount: ineligible.length,
  allEligible: ineligible.length === 0,
  bunAuditClean: bunAudit.clean,
  bunAudit,
  downgrades,
  ineligible,
};

const outPath = path.join(__dirname, '../lockfile-age-audit.json');
fs.writeFileSync(outPath, JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify(summary, null, 2));