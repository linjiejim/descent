/*
 * npm run films:lines -- [<chapter>/<lesson> …] [--url http://localhost:5291] [--step 2]
 *
 * One pass over every film (or the ones named), about seven minutes for all: words off the stage or over other
 * words (the kit's frame check), and words with a line running through them, which that check does not see. It
 * samples points along every visible stroke of a frame and reports the texts they pass through, with the times.
 * Left out: a text on its own opaque background or with a halo, one-letter axis names, faint grid strokes (--border).
 * What it lists is for a person to judge: a crossed-out word or a label on a contour map is meant.
 */
import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { chromium } from "playwright-core"

const args = process.argv.slice(2)
const opt = (name: string, d: string) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : d)
const url = opt("url", "http://localhost:5291")
const step = Number(opt("step", "2"))
const named = args.filter((a) => /^[\w-]+\/[\w-]+$/.test(a))
const all = readdirSync("src/films", { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== "kit")
  .flatMap((c) => readdirSync(path.join("src/films", c.name), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `${c.name}/${d.name}`))
const keys = named.length ? named : all

const browser = await chromium.launch({ channel: "chrome" })
const page = await browser.newPage({ viewport: { width: 2000, height: 800 }, deviceScaleFactor: 1 })
let found = 0
for (const key of keys) {
  const { duration } = JSON.parse(readFileSync(path.join("src/films", key, "timing.json"), "utf8")) as { duration: number }
  const times: number[] = []
  for (let t = step; t <= duration; t += step) times.push(t)
  const seen = new Map<string, number[]>()
  for (let i = 0; i < times.length; i += 24) {
    const part = times.slice(i, i + 24)
    await page.goto(`${url}/dev/film/${key}?w=480&cols=4&t=${part.join(",")}`)
    await page.waitForSelector("body[data-ready]", { timeout: 20000 })
    // the kit's own check: words off the stage or on other words
    for (const { t, issue } of await page.evaluate(() => (window as unknown as { __filmAudit(): { t: number; issue: string }[] }).__filmAudit())) seen.set(issue, [...(seen.get(issue) ?? []), t])
    const hits = await page.evaluate(() => {
      const shown = (el: Element, stop: Element) => {
        let o = 1
        for (let e: Element | null = el; e && e !== stop.parentElement; e = e.parentElement) {
          const s = getComputedStyle(e)
          if (s.display === "none" || s.visibility === "hidden") return 0
          o *= Number(s.opacity)
        }
        return o
      }
      const alpha = (c: string) => (c === "transparent" ? 0 : /^rgba?\(.*[,/]\s*([\d.]+)\)$/.test(c) && (c.startsWith("rgba") || c.includes("/")) ? Number(/([\d.]+)\)$/.exec(c)![1]) : /\/\s*([\d.]+)\)/.test(c) ? Number(/\/\s*([\d.]+)\)/.exec(c)![1]) : 1)
      const probe = document.createElement("i")
      probe.style.color = "var(--border)"
      document.body.append(probe)
      const border = getComputedStyle(probe).color
      const out: { frame: number; text: string }[] = []
      const frames = [...document.querySelectorAll("[data-frame]")]
      frames.forEach((frame, frameIndex) => {
        const texts: { text: string; r: DOMRect }[] = []
        const walk = document.createTreeWalker(frame, NodeFilter.SHOW_TEXT)
        while (walk.nextNode()) {
          const n = walk.currentNode
          const el = n.parentElement!
          if (!n.nodeValue!.trim()) continue
          // a label with a number in it is several text nodes; judge and report it whole
          const text = (el.closest("[data-film-text]") ?? el).textContent!.trim()
          if (!text || shown(el, frame) < 0.5) continue
          // one-letter axis names sit on their axis; a halo (a stroke or shadow in the background colour) keeps words legible
          const own = getComputedStyle(el)
          if (text.length < 2 || own.textShadow !== "none" || (own.paintOrder.startsWith("stroke") && own.stroke !== "none")) continue
          let covered = false
          for (let e: Element | null = el, k = 0; e && e !== frame && k < 3; e = e.parentElement, k++) if (alpha(getComputedStyle(e).backgroundColor) > 0.8) covered = true
          if (covered) continue
          const range = document.createRange()
          range.selectNodeContents(n)
          for (const r of range.getClientRects()) texts.push({ text, r })
        }
        for (const g of frame.querySelectorAll<SVGGeometryElement>("path, line, polyline")) {
          if (g.closest(".katex")) continue
          const s = getComputedStyle(g)
          if (s.stroke === "none" || s.stroke === border || Number(s.strokeOpacity) * shown(g, frame) < 0.4) continue
          const m = g.getScreenCTM()
          const total = g.getTotalLength()
          if (!m || !total) continue
          const scale = Math.hypot(m.a, m.b)
          // a stroke being drawn hides its rest with a dash as long as the whole
          const dash = s.strokeDasharray.split(",").map(parseFloat)
          const norm = g.pathLength?.baseVal || 0
          const unit = norm ? total / norm : 1
          const off = parseFloat(s.strokeDashoffset) || 0
          const drawn = dash.length && dash[0] * unit >= total * 0.99 ? total - off * unit : total
          const count = new Map<(typeof texts)[number], number>()
          const mark = (p: DOMPoint) => {
            for (const t of texts) {
              const h = t.r.height
              if (p.x > t.r.left + 2 && p.x < t.r.right - 2 && p.y > t.r.top + h * 0.1 && p.y < t.r.bottom - h * 0.1) count.set(t, (count.get(t) ?? 0) + 1)
            }
          }
          // a long curve (a data line) is its own dense list of points, and walking it by length takes minutes
          const long = g.getAttribute("d") ?? ""
          if (long.length > 1200) {
            const nums = long.match(/-?[\d.]+(?:e-?\d+)?/g)!.map(Number)
            for (let k = 0; k + 1 < nums.length; k += 2) mark(new DOMPoint(nums[k], nums[k + 1]).matrixTransform(m))
          } else for (let d = 0, every = Math.max(1.5 / scale, drawn / 600); d <= drawn; d += every) mark(g.getPointAtLength(d).matrixTransform(m))
          for (const [t, n] of count) if (n >= 3) out.push({ frame: frameIndex, text: t.text })
        }
      })
      probe.remove()
      return { frames: frames.length, out }
    })
    if (hits.frames !== part.length) console.log(`${key}: ${hits.frames} frames for ${part.length} times`)
    for (const h of hits.out) {
      const at = seen.get(h.text) ?? []
      if (!at.includes(part[h.frame])) at.push(part[h.frame])
      seen.set(h.text, at)
    }
  }
  for (const [text, at] of seen) {
    found++
    console.log(`${key}  「${text}」  ${at.join(", ")} s`)
  }
}
await browser.close()
console.log(`${keys.length} films, ${found} findings`)
process.exit(found ? 1 : 0)
