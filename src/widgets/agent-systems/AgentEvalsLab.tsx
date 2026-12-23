import * as React from "react"
import { Lab, LabNote, SliderField, Source, formatCount } from "@/lab"
import { rng } from "@/engine"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { TASK } from "./agent-evals-shop.ts"
import { CAPS, RUNS, VARIANTS, amountDue, calculation, stats, trials, wilson, type Way } from "./agent-evals-core"

export const LAB_TITLE = "看一次，还是看十次"

/** Which way is shown as 甲 and which as 乙. */
export const BLIND: { name: string; way: Way }[] = [
  { name: "方案甲", way: "calc" },
  { name: "方案乙", way: "plain" },
]

const DETAIL = (
  <>
    模型 {RUNS.model}（DeepSeek 的 OpenAI 兼容接口），{RUNS.recordedAt} 录制，关掉思考模式，温度 {RUNS.temperature}，两种配置各跑十次。订单和规则都是编的。原文在 public/data/agent-systems/agent-evals.raw.json。
  </>
)

const chip = (on: boolean) => cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", on && "border-foreground font-medium text-foreground")
const pct = (x: number) => `${Math.round(x * 100)}%`

export function AgentEvalsLab() {
  const [guess, setGuess] = React.useState<Way | null>(null)
  const [shown, setShown] = React.useState(false)
  const [n, setN] = React.useState(1)
  const [seed, setSeed] = React.useState(0)
  const [way, setWay] = React.useState<Way>("calc")
  const [open, setOpen] = React.useState(0)
  const all = trials(way)
  // seed 0 is the order they were recorded in, so n = 1 is the run shown first
  const order = seed === 0 ? all : rng(seed).shuffle([...all])
  const visible = order.slice(0, n)
  const k = visible.filter((t) => t.ok).length
  const [lo, hi] = wilson(k, n)
  const t = visible.find((r) => r.trial === open) ?? visible[0]

  return (
    <Lab title={LAB_TITLE} hint="两个方案做同一道算账题。各看第一次的回答，猜哪一边更稳。" actions={<Source kind="recorded" detail={DETAIL} />}>
      <div className="flex flex-col gap-2 px-4 py-3">
        <p className="text-small font-medium">{TASK}</p>
        <div className="grid gap-2 @2xl:grid-cols-2">
          {BLIND.map((b) => (
            <div key={b.name} className="rounded-md border p-2.5">
              <p className="text-small font-medium">{b.name} · 第 1 次运行</p>
              <p className="max-h-40 overflow-y-auto text-small whitespace-pre-wrap">{trials(b.way)[0].answer}</p>
              <p className="text-small font-medium tabular">最后给出：应付 {trials(b.way)[0].said} 元</p>
              {!shown && (
                <button type="button" className={chip(guess === b.way)} aria-pressed={guess === b.way} onClick={() => setGuess(b.way)}>
                  猜{b.name}更稳
                </button>
              )}
              {shown && (
                <p className="text-small tabular">
                  {VARIANTS.find((v) => v.id === b.way)!.label}。实际 {stats(b.way).ok} / {stats(b.way).n}。{guess === b.way && "你选了这个方案。"}
                </p>
              )}
            </div>
          ))}
        </div>
        {!shown && (
          <div className="flex gap-2">
            <Button size="sm" disabled={!guess} onClick={() => setShown(true)}>
              交卷，看十次
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setShown(true)}>
              直接看答案
            </Button>
          </div>
        )}
      </div>
      {shown && (
        <div className="flex flex-col gap-2 px-4 py-3">
          <p className="text-small">应付金额是 {amountDue()} 元。下面调「看几次」，估出来的成功率会怎么变。</p>
          <div role="group" aria-label="选方案" className="flex flex-wrap gap-1">
            {BLIND.map((b) => (
              <button key={b.way} type="button" aria-pressed={way === b.way} onClick={() => (setWay(b.way), setOpen(0))} className={chip(way === b.way)}>
                {b.name}：{VARIANTS.find((v) => v.id === b.way)!.label}
              </button>
            ))}
          </div>
          <SliderField label="看几次" min={1} max={all.length} step={1} value={n} onChange={setN} />
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => setSeed(seed + 1)}>
              换一个抽取顺序
            </Button>
            <Button size="sm" variant="ghost" disabled={seed === 0} onClick={() => setSeed(0)}>
              按录制顺序
            </Button>
          </div>
          <div className="flex flex-wrap gap-1" role="group" aria-label="看过的几次">
            {order.map((r, i) => (
              <button key={r.trial} type="button" aria-label={`第 ${r.trial + 1} 次运行`} aria-pressed={t.trial === r.trial} disabled={i >= n} onClick={() => setOpen(r.trial)} className={cn(chip(t.trial === r.trial), "w-16", i >= n && "opacity-40")}>
                {i >= n ? "未看" : r.ok ? "对" : "错"}
              </button>
            ))}
          </div>
          <LabNote>
            这 {n} 次里对了 {k} 次，成功率估计 {pct(k / n)}。按二项分布粗算的 95% 区间是 {pct(lo)} 到 {pct(hi)}。
          </LabNote>
          <div className="rounded-md border p-2.5 text-small">
            <p className="font-medium">
              当前轨迹来自第 {t.trial + 1} 次录制（{t.modelCalls} 次模型调用，上限 {CAPS[way]} 次）
            </p>
            <ol className="flex flex-col gap-1">
              {t.steps.map((s, i) => (
                <li key={i} className="border-t pt-1 [overflow-wrap:anywhere]">
                  {s.calls.map((c, j) => (
                    <p key={j}>
                      调 <code>{c.name}</code>
                      {c.name === "calculate" && calculation(c)}
                    </p>
                  ))}
                  {s.text && <p className="whitespace-pre-wrap">{s.text}</p>}
                </li>
              ))}
            </ol>
            {!t.ok && t.modelCalls >= CAPS[way] && <p className="font-medium">到了调用上限，程序停下了，它还没来得及给出金额。</p>}
          </div>
          <p className="text-small text-muted-foreground">下表把失败的用量也算进去。要换成钱，还得看各类 token 的单价。</p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>十次合计</th>
                  {BLIND.map((b) => (
                    <th key={b.way}>{b.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ["成功率", (s: ReturnType<typeof stats>) => `${s.ok} / ${s.n}`],
                    ["至少对一次", (s: ReturnType<typeof stats>) => (s.anyOk ? "是" : "否")],
                    ["十次全对", (s: ReturnType<typeof stats>) => (s.allOk ? "是" : "否")],
                    ["模型调用次数", (s: ReturnType<typeof stats>) => String(s.calls)],
                    ["token 合计", (s: ReturnType<typeof stats>) => formatCount(s.tokens)],
                    ["全部 token 数 ÷ 成功次数", (s: ReturnType<typeof stats>) => formatCount(s.perSuccess)],
                  ] as const
                ).map(([label, show]) => (
                  <tr key={label}>
                    <td>{label}</td>
                    {BLIND.map((b) => (
                      <td key={b.way} className="tabular">
                        {show(stats(b.way))}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Lab>
  )
}
