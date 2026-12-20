#!/usr/bin/env node
import { mkdirSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const outDir = "/opt/cursor/artifacts"
mkdirSync(outDir, { recursive: true })

const baseUrl = process.env.ANAGRAM_LAB_URL ?? "http://127.0.0.1:5173"

async function runAnalyze(page) {
  const analyze = page.getByRole("button", { name: "Analyze" })
  await analyze.click()
  await page.getByRole("button", { name: "Analyzing…" }).waitFor({ state: "visible", timeout: 5_000 }).catch(() => {})
  await analyze.waitFor({ state: "visible", timeout: 120_000 })
  await page.getByText("Words scored").waitFor({ timeout: 120_000 })
}

async function assertNoHorizontalOverflow(page, width) {
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth)
  const innerWidth = await page.evaluate(() => window.innerWidth)
  if (scrollWidth > width) {
    throw new Error(`Horizontal overflow: scrollWidth=${scrollWidth} innerWidth=${innerWidth} expected<=${width}`)
  }
}

const browser = await chromium.launch()
try {
  // Desktop screenshot
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const dPage = await desktop.newPage()
  await dPage.goto(baseUrl, { waitUntil: "networkidle" })
  await dPage.getByRole("button", { name: "Human (Thoreau)" }).click()
  await runAnalyze(dPage)
  await dPage.screenshot({ path: path.join(outDir, "anagram-detector-desktop.png"), fullPage: true })
  await desktop.close()

  // Mobile screenshot + overflow assert
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const mPage = await mobile.newPage()
  await mPage.goto(baseUrl, { waitUntil: "networkidle" })
  await mPage.getByRole("button", { name: "AI-generated style" }).click()
  await runAnalyze(mPage)
  await assertNoHorizontalOverflow(mPage, 390)
  await mPage.screenshot({ path: path.join(outDir, "anagram-detector-mobile.png"), fullPage: true })
  await mobile.close()

  // Walkthrough video at 1440x900
  const videoDir = path.join(outDir, "anagram-walkthrough-videos")
  mkdirSync(videoDir, { recursive: true })
  const videoCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: videoDir, size: { width: 1440, height: 900 } },
  })
  const vPage = await videoCtx.newPage()
  await vPage.goto(baseUrl, { waitUntil: "networkidle" })
  await vPage.getByRole("button", { name: "Human (Thoreau)" }).click()
  await runAnalyze(vPage)
  await vPage.waitForTimeout(800)
  await vPage.getByRole("button", { name: "AI-generated style" }).click()
  await runAnalyze(vPage)
  await vPage.waitForTimeout(800)
  await vPage.getByRole("button", { name: "Mixed human + AI" }).click()
  await runAnalyze(vPage)
  await vPage.waitForTimeout(1200)
  const video = vPage.video()
  await vPage.close()
  await videoCtx.close()
  if (video) {
    await video.saveAs(path.join(outDir, "anagram-detector-walkthrough.webm"))
  }

  console.log("Artifacts saved to", outDir)
} finally {
  await browser.close()
}