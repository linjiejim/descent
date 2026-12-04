/**
 * Training and generation speed in a real Chromium: main thread and Web Worker, at full speed and with the CPU
 * slowed 4× through CDP (Emulation.setCPUThrottlingRate), the usual stand-in for a mid-range phone.
 * Also drives the real training worker once and records how long the main thread was ever blocked.
 * Chrome cannot throttle a worker through CDP, so the 4× rows are main-thread only (see below).
 *
 *   node scripts/bench/browser.ts                 all configs
 *   node scripts/bench/browser.ts S M             only these
 *   CHROMIUM=/path/to/chrome node scripts/bench/browser.ts
 *
 * Needs a Chromium: uses $CHROMIUM, else the newest one under ~/Library/Caches/ms-playwright (or ~/.cache/ms-playwright).
 * Writes scripts/bench/results/browser.json and prints Markdown tables.
 */
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { chromium, type Page } from "playwright-core"
import { createServer } from "vite"
import { CONFIGS, type BenchResult } from "./core.ts"

const ROOT = path.resolve(import.meta.dirname, "../..")

function findChromium(): string {
  if (process.env.CHROMIUM) return process.env.CHROMIUM
  for (const base of [path.join(os.homedir(), "Library/Caches/ms-playwright"), path.join(os.homedir(), ".cache/ms-playwright")]) {
    if (!fs.existsSync(base)) continue
    const dirs = fs.readdirSync(base).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]))
    for (const d of dirs) {
      for (const exe of [
        "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
        "chrome-mac/Chromium.app/Contents/MacOS/Chromium",
        "chrome-linux/chrome",
        "chrome-linux64/chrome",
      ]) {
        const p = path.join(base, d, exe)
        if (fs.existsSync(p)) return p
      }
    }
  }
  throw new Error("no Chromium found; set CHROMIUM=/path/to/chrome")
}

const only = process.argv.slice(2)
const configs = only.length ? CONFIGS.filter((c) => only.includes(c.name)) : CONFIGS

const server = await createServer({
  configFile: false,
  root: path.join(import.meta.dirname, "web"),
  logLevel: "error",
  server: { port: 0, fs: { allow: [ROOT] } },
})
await server.listen()
const url = server.resolvedUrls!.local[0]
const exe = findChromium()
const browser = await chromium.launch({ executablePath: exe, headless: true })
const version = browser.version()

async function freshPage(rate: number): Promise<Page> {
  const page = await browser.newPage()
  page.on("pageerror", (e) => console.error("page error:", e.message))
  await page.goto(url)
  await page.waitForFunction(() => document.getElementById("status")?.textContent === "ready")
  const cdp = await page.context().newCDPSession(page)
  await cdp.send("Emulation.setCPUThrottlingRate", { rate })
  return page
}

type Row = BenchResult & { where: "main" | "worker"; throttle: number }
const rows: Row[] = []
for (const rate of [1, 4]) {
  // Chrome refuses CPU throttling for worker targets ("Operation is only supported for pages, not workers"),
  // so at 4× only the main thread is measured; the 1× rows show main thread and worker run the same code at the same speed.
  for (const where of rate === 1 ? (["main", "worker"] as const) : (["main"] as const)) {
    const page = await freshPage(rate)
    for (const cfg of configs) {
      const opts = { maxSeconds: rate === 1 ? 8 : 15, maxSteps: 40 }
      const r = (await page.evaluate(
        ([fn, name, o]) => (window as unknown as Record<string, (n: string, o: unknown) => Promise<unknown>>)[fn](name, o),
        [where === "main" ? "benchMain" : "benchWorker", cfg.name, opts] as const,
      )) as BenchResult
      rows.push({ ...r, where, throttle: rate })
      console.error(`${rate}× ${where} ${cfg.name}: ${r.msPerStep.toFixed(0)} ms/step (${r.steps} steps), ${r.genTokensPerSec.toFixed(0)} tok/s generating`)
    }
    await page.close()
  }
}

// the real training worker, at 4× throttle: is the page still responsive, does pause land quickly?
const smoke: Record<string, unknown> = {}
for (const rate of [1, 4]) {
  const page = await freshPage(rate)
  smoke[`${rate}x`] = await page.evaluate(
    () => (window as unknown as { trainerSmoke: (ms: number, m: unknown, b: number) => Promise<unknown> }).trainerSmoke(4000, { nLayer: 2, nHead: 4, nEmbd: 44, blockSize: 32 }, 16),
  )
  console.error(`trainer worker smoke ${rate}×:`, JSON.stringify(smoke[`${rate}x`]))
  await page.close()
}

await browser.close()
await server.close()

const fmt = (n: number, d = 1) => (n >= 100 ? n.toFixed(0) : n.toFixed(d))
console.log(`Chromium ${version} (headless), ${os.cpus()[0].model}\n`)
console.log("| 档 | 参数 | 降速 | 线程 | 训练 步/秒 | 每步 ms | 训练 token/秒 | 生成 token/秒 |")
console.log("| --- | --- | --- | --- | --- | --- | --- | --- |")
for (const r of rows) {
  console.log(`| ${r.name} | ${r.params.toLocaleString("en")} | ${r.throttle}× | ${r.where === "main" ? "主线程" : "Worker"} | ${fmt(r.stepsPerSec, 2)} | ${fmt(r.msPerStep)} | ${fmt(r.trainTokensPerSec)} | ${fmt(r.genTokensPerSec)} |`)
}
console.log("\ntrainer worker smoke:", JSON.stringify(smoke, null, 2))
const out = path.join(import.meta.dirname, "results")
fs.mkdirSync(out, { recursive: true })
fs.writeFileSync(path.join(out, "browser.json"), JSON.stringify({ chromium: version, cpu: os.cpus()[0].model, date: new Date().toISOString(), rows, smoke }, null, 2))
