/*
 * The recording entry the later lessons of this chapter share. A suite is a set of variants run on a set of
 * cases; each (variant, case, trial) is one "trial": either a plain agent loop (loop.ts) or a flow of the
 * suite's own that chains several model calls (ctx.ask / ctx.agent). Every request and response body is kept.
 *
 *   set -a; source <env file>; set +a
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/agent/<lesson>-suite.ts
 *
 * Writes public/data/agent/<id>.raw.json (everything, unedited; request headers are never kept) and
 * src/widgets/agent/<id>-runs.json (per trial: what was answered, which tools were called, tokens, the judge's verdict).
 * Temperature 0, thinking off, at most 60 calls per suite. Run once; the lesson says what was recorded.
 */
import { mkdirSync, writeFileSync } from "node:fs"
import path from "node:path"
import { runAgent, type RunLog } from "./loop.ts"
import { usageOf } from "./convert.ts"
import { assertNoSecret } from "./record.ts"
import type { ToolDef, ToolOutput } from "./toy-tools.ts"
import { openai, type Settings } from "./wires.ts"

export interface Stage {
  /** What the program used this call (or loop) for: 「分类」「写回复」. */
  name: string
  run: RunLog
}

export interface Ctx {
  /** One call, no tools: the reply text. */
  ask(name: string, system: string, user: string): Promise<string>
  /** An agent loop with tools: the last reply text. */
  agent(name: string, o: { system: string; task: string; tools?: ToolDef[]; run?: (n: string, i: unknown) => ToolOutput; maxCalls?: number }): Promise<string>
}

export interface Variant {
  id: string
  label: string
  description: string
}

export interface Case {
  id: string
  /** What the model is asked. */
  task: string
}

export interface Verdict {
  ok: boolean
  /** Why, in one short line; shown on the page. */
  note: string
}

export interface Suite {
  id: string
  variants: Variant[]
  cases: Case[]
  trials?: number
  /** Which chapter's folders the files go to (public/data/<chapter>, src/widgets/<chapter>); "agent" if not set. */
  chapter?: string
  /** 0 if not set. */
  temperature?: number
  /** Output cap per call; 1024 if not set. */
  maxTokens?: number
  /** Where the raw bodies and the summary go, when a chapter other than 7.3 records; absolute paths. */
  outDir?: string
  srcDir?: string
  flow(ctx: Ctx, variant: Variant, c: Case): Promise<string>
  judge(t: { answer: string; stages: Stage[] }, variant: Variant, c: Case): Verdict
}

export interface Step {
  stage: string
  /** The model's text, if any, and the tools it asked for. */
  text: string
  calls: { name: string; input: unknown; output?: string }[]
  input: number
  output: number
  /** Milliseconds from request to response. */
  ms?: number
  /** Present when the output cap cut this reply off. */
  cut?: true
}

export interface Trial {
  variant: string
  case: string
  trial: number
  answer: string
  ok: boolean
  note: string
  modelCalls: number
  inputTokens: number
  outputTokens: number
  steps: Step[]
}

export interface Summary {
  about: string
  model: string
  recordedAt: string
  temperature: number
  totalCalls: number
  variants: Variant[]
  cases: Case[]
  trials: Trial[]
}

const MAX_CALLS = 60
const OUT = path.resolve(import.meta.dirname, "../../../public/data/agent")
/** The per-trial summaries are imported by the lesson's widgets and films, so they live with them. */
const SRC = path.resolve(import.meta.dirname, "../../../src/widgets/agent")

const textOf = (res: any): string => res.choices[0].message.content ?? ""

export function stepsOf(stages: Stage[]): Step[] {
  return stages.flatMap(({ name, run }) =>
    run.calls.map((c) => {
      const res = c.response as any
      const u = usageOf("openai", res)
      return {
        stage: name,
        text: textOf(res),
        calls: ((res.choices[0].message.tool_calls ?? []) as any[]).map((t) => {
          const ran = run.toolRuns.find((r) => r.id === t.id)
          return { name: t.function.name as string, input: ran?.input ?? t.function.arguments, ...(ran && { output: ran.output }) }
        }),
        input: u.input,
        output: u.output,
        ms: c.receivedAt - c.sentAt,
        ...(res.choices[0].finish_reason === "length" && { cut: true as const }),
      }
    }),
  )
}

export async function recordSuite(suite: Suite): Promise<void> {
  const env = (k: string) => {
    const v = process.env[k]
    if (!v) throw new Error(`缺少环境变量 ${k}`)
    return v
  }
  const base = env("DESCENT_LLM_BASE_URL").replace(/\/+$/, "")
  const key = env("DESCENT_LLM_API_KEY")
  const settings: Settings = { model: env("DESCENT_LLM_MODEL"), maxTokens: suite.maxTokens ?? 1024, temperature: suite.temperature ?? 0, extra: { thinking: { type: "disabled" } } }
  let used = 0
  const callModel = async (body: Record<string, unknown>) => {
    if (++used > MAX_CALLS) throw new Error(`超过 ${MAX_CALLS} 次调用`)
    const res = await fetch(base + openai.path, { method: "POST", headers: openai.headers(key), body: JSON.stringify(body) })
    const text = await res.text()
    if (!res.ok) throw new Error(`${res.status}: ${text.split(key).join("<key>").slice(0, 300)}`)
    return JSON.parse(text)
  }

  const trials: Trial[] = []
  const raw: { variant: string; case: string; trial: number; stages: Stage[] }[] = []
  const save = () => {
    const recordedAt = new Date().toLocaleDateString("en-CA")
    const summary: Summary = {
      about: `${suite.id} 的汇总：每一次试验的回答、工具调用、token 数（接口报的）和程序判分。原文在 ${suite.id}.raw.json。`,
      model: (raw[0]?.stages[0]?.run.calls[0]?.response as any)?.model ?? settings.model,
      recordedAt,
      temperature: settings.temperature!,
      totalCalls: used,
      variants: suite.variants,
      cases: suite.cases,
      trials,
    }
    const full = { about: "每一个请求体和响应体原样保存（请求头不保存）。", recordedAt, settings, runs: raw }
    const rawDir = suite.outDir ?? path.join(OUT, "..", suite.chapter ?? "agent")
    const srcDir = suite.srcDir ?? path.join(SRC, "..", suite.chapter ?? "agent")
    mkdirSync(rawDir, { recursive: true })
    mkdirSync(srcDir, { recursive: true })
    for (const [file, value] of [
      [path.join(rawDir, `${suite.id}.raw.json`), full],
      [path.join(srcDir, `${suite.id}-runs.json`), summary],
    ] as const) {
      const out = `${JSON.stringify(value, null, 1)}\n`
      assertNoSecret(out, key)
      writeFileSync(file, out)
    }
  }

  for (const v of suite.variants)
    for (const c of suite.cases)
      for (let trial = 0; trial < (suite.trials ?? 1); trial++) {
        const stages: Stage[] = []
        const loop = async (name: string, o: Parameters<Ctx["agent"]>[1]) => {
          const run = await runAgent({ wire: openai, settings, callModel, system: o.system, task: o.task, tools: o.tools, run: o.run, maxCalls: o.maxCalls ?? 6 })
          stages.push({ name, run })
          return textOf(run.calls.at(-1)!.response)
        }
        const ctx: Ctx = { ask: (name, system, user) => loop(name, { system, task: user, maxCalls: 1 }), agent: loop }
        const answer = await suite.flow(ctx, v, c)
        if (stages.length === 0) continue // this variant does not apply to this case
        const steps = stepsOf(stages)
        const verdict = suite.judge({ answer, stages }, v, c)
        raw.push({ variant: v.id, case: c.id, trial, stages })
        trials.push({
          variant: v.id,
          case: c.id,
          trial,
          answer,
          ...verdict,
          modelCalls: steps.length,
          inputTokens: steps.reduce((s, x) => s + x.input, 0),
          outputTokens: steps.reduce((s, x) => s + x.output, 0),
          steps,
        })
        save()
        console.log(`${v.id} ${c.id} #${trial}: ${verdict.ok ? "对" : "错"}（${verdict.note}） 调用 ${steps.length}，累计 ${used}`)
      }
}
