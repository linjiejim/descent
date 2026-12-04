/*
 * Screenshots of /dev/lab (the lab frames demo) for review: 1280 and 390 wide, light and dark, into
 * docs/images/lab-frames/. Also checks 310 wide for sideways overflow. Needs the dev server:
 *
 *   npx vite --port 5292 &
 *   node scripts/dev/lab-screens.ts [http://localhost:5292]
 *
 * Steps the demos forward first (step-through to step 3, replay to its 5th event) so the shots show more than
 * the opening state.
 */
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { chromium, type Page } from "playwright-core"

const args = process.argv.slice(2)
/** --parts <dir>: also shoot each <Lab> on its own (sharper than the full page, for checking details). */
const partsAt = args.indexOf("--parts")
const parts = partsAt >= 0 ? args.splice(partsAt, 2)[1] : undefined
const base = args[0] ?? "http://localhost:5292"
const out = path.resolve(import.meta.dirname, "../../docs/images/lab-frames")

async function advance(page: Page) {
  const step = page.getByRole("group", { name: "单步推演" })
  await step.getByRole("button", { name: "下一步" }).click()
  await step.getByRole("button", { name: "下一步" }).click()
  const replay = page.getByRole("group", { name: "记录回放" })
  for (let i = 0; i < 4; i++) await replay.getByRole("button", { name: "下一步" }).click()
}

/** Elements whose box pokes out past the right edge of the window, and whether the page scrolls sideways. */
async function overflow(page: Page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth
    const wide = [...document.querySelectorAll("main *")]
      .filter((el) => {
        const r = el.getBoundingClientRect()
        if (r.width === 0 || r.right <= vw + 0.5) return false
        // inside a box that scrolls on its own (code, JSON): not the page's problem
        for (let p = el.parentElement; p; p = p.parentElement) {
          const s = getComputedStyle(p)
          if (/(auto|scroll|hidden|clip)/.test(s.overflowX) && p.getBoundingClientRect().right <= vw + 0.5) return false
        }
        return true
      })
      .slice(0, 10)
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} → ${Math.round(el.getBoundingClientRect().right)}`)
    return { scrolls: document.documentElement.scrollWidth > vw, wide }
  })
}

/** playwright-core's own browser if it is installed, else the newest headless shell already on this machine. */
function executable(): string | undefined {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH
  if (fs.existsSync(chromium.executablePath())) return undefined
  const cache = path.join(os.homedir(), "Library/Caches/ms-playwright")
  const shells = fs.existsSync(cache) ? fs.readdirSync(cache).filter((d) => d.startsWith("chromium_headless_shell-")).sort() : []
  for (const d of shells.reverse()) {
    const dir = path.join(cache, d)
    for (const sub of fs.readdirSync(dir)) {
      const bin = path.join(dir, sub, "chrome-headless-shell")
      if (fs.existsSync(bin)) return bin
    }
  }
  return undefined
}

const browser = await chromium.launch({ executablePath: executable() })
try {
  for (const scheme of ["light", "dark"] as const) {
    for (const width of [1280, 390, 310]) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme, deviceScaleFactor: width < 1000 ? 2 : 1, reducedMotion: "reduce" })
      const page = await ctx.newPage()
      const errors: string[] = []
      page.on("pageerror", (e) => errors.push(e.message))
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
      await page.goto(`${base}/dev/lab`, { waitUntil: "networkidle" })
      await page.getByRole("group", { name: "单步推演" }).waitFor()
      await advance(page)
      await page.mouse.move(0, 0)
      const o = await overflow(page)
      console.log(`${scheme} ${width}: ${o.scrolls ? "PAGE SCROLLS SIDEWAYS" : "no sideways scroll"}${o.wide.length ? `\n  ${o.wide.join("\n  ")}` : ""}`)
      if (errors.length) console.log(`  console errors:\n  ${errors.join("\n  ")}`)
      if (parts) {
        fs.mkdirSync(parts, { recursive: true })
        const labs = page.locator("[data-lab]")
        for (let i = 0; i < (await labs.count()); i++) await labs.nth(i).screenshot({ path: path.join(parts, `lab${i}-${width}-${scheme}.png`) })
      }
      if (width !== 310) {
        // a window as tall as the page instead of fullPage: sticky bars (sidebar, phone top bar) stay where they belong
        const height = await page.evaluate(() => document.documentElement.scrollHeight)
        await page.setViewportSize({ width, height })
        await page.screenshot({ path: path.join(out, `lab-${width}-${scheme}.png`) })
      }
      await ctx.close()
    }
  }
} finally {
  await browser.close()
}
