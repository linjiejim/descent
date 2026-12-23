/*
 * agent-systems/computer-use: the model books a room on the tiny page of computer-use-app.ts, once per case and per
 * way of seeing the screen (a screenshot, or the screen read out as text). It answers with click(x, y) / type(text).
 *
 *   set -a; source <env file>; set +a
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/agent-systems/computer-use-record.ts
 *
 * Screenshots are the page's own SVG rendered by headless Chromium at 640 x 480. In the raw file each image is
 * written as "shot:<name>" and the PNG is kept beside it; everything else is as sent and received. 4096 output
 * tokens, temperature 0, thinking off, at most 60 calls, run once.
 */
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { chromium } from "playwright-core"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { createServer } from "vite"
import { assertNoSecret } from "../agent/record.ts"
import { CASES, H, TASK, W, apply, grade, screenText, start, type Action } from "../../../src/widgets/agent-systems/computer-use-app.ts"

const root = path.resolve(import.meta.dirname, "../../..")
const OUT = path.join(root, "public/data/agent-systems")
const SHOTS = path.join(OUT, "computer-use-shots")
const RUNS = path.join(root, "src/widgets/agent-systems/computer-use-runs.json")
const LIGHT = { bg: "#ffffff", panel: "#f5f5f4", text: "#1c1917", muted: "#78716c", line: "#d6d3d1", cover: "#000000" }

const env = (k: string) => {
  const v = process.env[k]
  if (!v) throw new Error(`缺少环境变量 ${k}`)
  return v
}
const base = env("DESCENT_LLM_BASE_URL").replace(/\/+$/, "")
const key = env("DESCENT_LLM_API_KEY")
const model = env("DESCENT_LLM_MODEL")

function executable(): string | undefined {
  if (fs.existsSync(chromium.executablePath())) return undefined
  const cache = path.join(os.homedir(), "Library/Caches/ms-playwright")
  for (const d of fs.readdirSync(cache).filter((d) => d.startsWith("chromium_headless_shell-")).sort().reverse())
    for (const sub of fs.readdirSync(path.join(cache, d))) {
      const exe = path.join(cache, d, sub, "chrome-headless-shell")
      if (fs.existsSync(exe)) return exe
    }
  return undefined
}

const vite = await createServer({ root, server: { middlewareMode: true }, appType: "custom", logLevel: "error" })
const { ScreenShapes } = await vite.ssrLoadModule("/src/widgets/agent-systems/computer-use-screen.tsx")
const browser = await chromium.launch({ executablePath: executable() })
const page = await browser.newPage({ viewport: { width: W, height: H } })
fs.mkdirSync(SHOTS, { recursive: true })

const images = new Map<string, string>()
async function shoot(state: ReturnType<typeof start>, name: string): Promise<string> {
  const svg = renderToStaticMarkup(createElement("svg", { xmlns: "http://www.w3.org/2000/svg", width: W, height: H, viewBox: `0 0 ${W} ${H}`, fontFamily: "system-ui, sans-serif" }, createElement(ScreenShapes, { state, palette: LIGHT })))
  await page.setContent(`<body style="margin:0">${svg}</body>`)
  const png = await page.screenshot()
  fs.writeFileSync(path.join(SHOTS, `${name}.png`), png)
  const url = `data:image/png;base64,${png.toString("base64")}`
  images.set(url, `shot:${name}`)
  return url
}

const tool = (name: string, description: string, properties: Record<string, unknown>) => ({ type: "function", function: { name, description, parameters: { type: "object", properties, required: Object.keys(properties) } } })
const TOOLS = [
  tool("click", "用鼠标点屏幕上的一点。", { x: { type: "number" }, y: { type: "number" } }),
  tool("type", "往当前选中的输入框里打字。", { text: { type: "string" } }),
  tool("finish", "任务做完了（或做不下去了），用一句话报告。", { report: { type: "string" } }),
]
const VARIANTS = [
  { id: "shot", system: `你在操作一台电脑上的网页。屏幕宽 ${W}、高 ${H} 像素，左上角是 (0, 0)。每一步你会收到一张当前屏幕的截图。用 click 点坐标，用 type 打字，做完用 finish 报告。一次只做一个动作。` },
  { id: "text", system: `你在操作一台电脑上的网页。屏幕宽 ${W}、高 ${H} 像素，左上角是 (0, 0)。每一步你会收到当前屏幕上的元素清单（读屏文本，带中心坐标）。用 click 点坐标，用 type 打字，做完用 finish 报告。一次只做一个动作。` },
]
const MAX_STEPS = 14
let used = 0
const raw: unknown[] = []
const trials: unknown[] = []
let recorded = model

function save() {
  const recordedAt = new Date().toLocaleDateString("en-CA")
  for (const [file, value] of [
    [path.join(OUT, "computer-use.raw.json"), { about: "每个请求体和响应体原样保存，只有图片换成了 computer-use-shots/ 里的文件名。请求头不保存。", recordedAt, runs: raw }],
    [RUNS, { about: "每一次试验的动作、token 数和判分。原文在 public/data/agent-systems/computer-use.raw.json。", model: recorded, recordedAt, totalCalls: used, maxSteps: MAX_STEPS, task: TASK, trials }],
  ] as const) {
    const out = `${JSON.stringify(value, (_, v) => (typeof v === "string" && images.has(v) ? images.get(v) : v), 1)}\n`
    assertNoSecret(out, key)
    fs.writeFileSync(file, out)
  }
}

for (const c of CASES)
  for (const v of VARIANTS) {
    let state = start(c.id)
    const look = async (n: number) =>
      v.id === "shot"
        ? { role: "user", content: [{ type: "text", text: "当前屏幕：" }, { type: "image_url", image_url: { url: await shoot(state, `${c.id}-${n}`) } }] }
        : { role: "user", content: `当前屏幕：\n${screenText(state)}` }
    const messages: any[] = [{ role: "system", content: v.system }, { role: "user", content: `任务：${TASK}` }, await look(0)]
    const calls: unknown[] = []
    const steps: unknown[] = []
    let report = ""
    let input = 0
    let output = 0
    for (let n = 1; n <= MAX_STEPS; n++) {
      if (++used > 60) throw new Error("超过 60 次调用")
      const request = structuredClone({ model, max_tokens: 4096, temperature: 0, thinking: { type: "disabled" }, messages, tools: TOOLS })
      const t0 = performance.now()
      const res = await fetch(`${base}/chat/completions`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${key}` }, body: JSON.stringify(request) })
      const text = await res.text()
      if (!res.ok) throw new Error(`${res.status}: ${text.split(key).join("<key>").slice(0, 300)}`)
      const response = JSON.parse(text)
      recorded = response.model
      calls.push({ request, response, ms: Math.round(performance.now() - t0) })
      input += response.usage.prompt_tokens
      output += response.usage.completion_tokens
      const choice = response.choices[0]
      const asked = (choice.message.tool_calls ?? []) as any[]
      const actions: Action[] = []
      let finished = asked.length === 0
      messages.push(choice.message)
      for (const t of asked) {
        const a = JSON.parse(t.function.arguments || "{}")
        if (t.function.name === "finish") {
          report = String(a.report ?? "")
          finished = true
        } else if (t.function.name === "click") actions.push({ kind: "click", x: Number(a.x), y: Number(a.y) })
        else actions.push({ kind: "type", text: String(a.text ?? "") })
        messages.push({ role: "tool", tool_call_id: t.id, content: "已执行" })
      }
      for (const a of actions) state = apply(state, a)
      if (finished && !report) report = choice.message.content ?? ""
      steps.push({ say: choice.message.content ?? "", actions, input: response.usage.prompt_tokens, ...(choice.finish_reason === "length" && { cut: true }) })
      if (finished) break
      messages.push(await look(n))
    }
    const verdict = grade(state)
    raw.push({ case: c.id, variant: v.id, calls })
    trials.push({ case: c.id, variant: v.id, steps, report, ...verdict, modelCalls: steps.length, inputTokens: input, outputTokens: output })
    save()
    console.log(c.id, v.id, verdict.ok ? "对" : "错", verdict.note, "调用", steps.length, "累计", used, "输入", input)
  }

await browser.close()
await vite.close()
