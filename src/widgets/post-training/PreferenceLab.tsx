import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Source, trace } from "@/lab"
import { pct } from "../pretraining/train-gpt-core.ts"
import { loadCorpus, useLoaded } from "../pretraining/train-gpt-store.ts"
import { BETA, DPO_LR, DPO_STEPS, HAND_PAIRS, QUESTIONS, obedientCount, preferenceCounts, TASTES, countOf, labelByRule, type Choice, type DpoResult, type Pair, type Taste } from "./preference-core.ts"
import numbers from "./preference-numbers.json"
import { loadSftModel } from "./sft-store.ts"
import type { DpoStart } from "./preference.worker.ts"

/*
 * 「你来当标注员」(扮): ten pairs of answers of the fine-tuned small GPT; the reader marks the better one of each,
 * then one DPO run on those ten in a worker. Beside it, recorded runs labelled by a rule with every pair of the pool
 * (scripts/data/post-training/preference-run.ts).
 */

const TASTE_IDS = Object.keys(TASTES) as Taste[]
/** which answer of each pair the reader picked: "a", "b" or not yet */
type Picks = ("a" | "b" | undefined)[]

const chosen = (pairs: readonly Pair[], picks: Picks): Choice[] =>
  pairs.map((p, i) => (picks[i] === "b" ? { ch: p.ch, w: p.b, l: p.a } : { ch: p.ch, w: p.a, l: p.b }))

export function PreferenceLab() {
  const corpus = useLoaded(loadCorpus)
  const sft = useLoaded(loadSftModel)
  const [set, setSet] = React.useState(0)
  const [picks, setPicks] = React.useState<Picks>([])
  const [at, setAt] = React.useState(0)
  const [result, setResult] = React.useState<DpoResult | null>(null)
  const [running, setRunning] = React.useState(false)
  const [failed, setFailed] = React.useState<string | null>(null)
  const [view, setView] = React.useState<Taste>("scene")
  const worker = React.useRef<Worker | null>(null)
  React.useEffect(() => () => worker.current?.terminate(), [])

  const pairs = numbers.sets[set] as Pair[]
  const done = picks.filter(Boolean).length
  const full = done === pairs.length
  const pair = pairs[at]

  const clear = () => {
    worker.current?.terminate()
    setPicks([])
    setAt(0)
    setResult(null)
    setRunning(false)
    setFailed(null)
  }
  const pick = (which: "a" | "b") => {
    const next = [...picks]
    next[at] = which
    setPicks(next)
    setResult(null)
    if (at < pairs.length - 1) setAt(at + 1)
  }
  const byRule = (taste: Taste) => {
    // a tie goes to the first answer, so that there are always ten
    setPicks(pairs.map((p) => (labelByRule([p], taste)[0]?.w === p.b ? "b" : "a")))
    setAt(pairs.length - 1)
    setView(taste)
    setResult(null)
  }
  const train = () => {
    if (!sft.data || !corpus.data) return
    if (typeof Worker === "undefined") return setFailed("这个环境开不了后台线程，没法训练。可以看下面的记录。")
    worker.current?.terminate()
    setRunning(true)
    setFailed(null)
    const w = new Worker(new URL("./preference.worker.ts", import.meta.url), { type: "module" })
    worker.current = w
    w.onmessage = (e: MessageEvent<DpoResult>) => {
      setResult(e.data)
      setRunning(false)
      w.terminate()
    }
    w.onerror = (e) => {
      setFailed(`训练出错了：${e.message}`)
      setRunning(false)
    }
    w.postMessage({ model: sft.data.model, corpus: corpus.data, choices: chosen(pairs, picks) } satisfies DpoStart)
  }

  const mean = (taste: Taste, key: "w" | "l") => chosen(pairs, picks).reduce((s, c) => s + countOf(taste, c[key]), 0) / pairs.length
  const { won, increased } = preferenceCounts(result?.margins ?? [])
  const span = result ? Math.max(1, ...result.margins.flatMap((m) => [Math.abs(m.before), Math.abs(m.after)])) : 1

  return (
    <Lab
      title="你来当标注员"
      hint="同一个要求，两个回答，选你觉得好的。选满 10 对，再用它们训练。"
      onReset={() => {
        clear()
        setSet(0)
      }}
      actions={<Source kind="live" detail={`回答来自「指令微调」一课用全部 913 联做全量微调的内置小 GPT。上节选的 LoRA 秩不影响这里。训练在你的浏览器后台线程里做 DPO：${DPO_STEPS} 步，学习率 ${DPO_LR}，β = ${BETA}。下面的记录由 scripts/data/post-training/preference-run.ts 生成。`} />}
    >
      <LabControls>
        <ControlField label="自动选择（平局选第一条）" className="col-span-full">
          {TASTE_IDS.map((t) => (
            <Button key={t} size="sm" variant="secondary" disabled={running} onClick={() => byRule(t)}>
              按「{TASTES[t].label}」替我选
            </Button>
          ))}
          <Button
            size="sm"
            variant="secondary"
            disabled={running}
            onClick={() => {
              setSet((set + 1) % numbers.sets.length)
              clear()
            }}
          >
            换一组题
          </Button>
        </ControlField>
      </LabControls>
      <LabStage>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2 text-small text-muted-foreground">
            <span className="tabular">
              第 {at + 1} / {pairs.length} 对，要求：开头是「{pair.ch}」
            </span>
            <span className="flex gap-1">
              {pairs.map((_, i) => (
                <button key={i} type="button" aria-label={`看第 ${i + 1} 对`} aria-current={i === at} onClick={() => setAt(i)} className="size-3 rounded-full border" style={{ background: picks[i] ? trace.good : "transparent", borderColor: i === at ? "var(--foreground)" : undefined }} />
              ))}
            </span>
          </div>
          <div className="@container">
            <div className="grid gap-2 @[30rem]:grid-cols-2">
              {(["a", "b"] as const).map((k) => (
                <button key={k} type="button" disabled={running} aria-pressed={picks[at] === k} onClick={() => pick(k)} className="rounded-md border px-3 py-3 text-left text-heading text-foreground hover:bg-muted aria-pressed:border-foreground aria-pressed:bg-muted">
                  {pair[k]}
                </button>
              ))}
            </div>
          </div>
          {full && (
            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm" variant="primary" disabled={running || !sft.data || !corpus.data} onClick={train}>
                {running ? "训练中…" : `用这 ${HAND_PAIRS} 对训练`}
              </Button>
              <span className="tabular text-small text-muted-foreground">
                每联不计开头字。你挑中的平均：景物字 {mean("scene", "w").toFixed(1)}、人事字 {mean("people", "w").toFixed(1)}；落选的：{mean("scene", "l").toFixed(1)}、{mean("people", "l").toFixed(1)}
              </span>
            </div>
          )}
          {result && (
            <figure className="m-0">
              <svg viewBox="0 0 320 110" role="img" aria-label="十对回答里，挑中的比落选的高出多少，训练前后" className="w-full max-w-md">
                <line x1="0" x2="320" y1="55" y2="55" stroke="var(--border)" />
                {result.margins.map((m, i) => (
                  <g key={i}>
                    {[m.before, m.after].map((v, j) => {
                      const h = (48 * Math.abs(v)) / span
                      return <rect key={j} x={8 + i * 31 + j * 11} y={v >= 0 ? 55 - h : 55} width="10" height={h} fill={j ? trace.good : "var(--faint-foreground)"} />
                    })}
                  </g>
                ))}
              </svg>
              <figcaption className="text-caption text-muted-foreground">每一对：挑中的回答比落选的「更可能」多少（对数概率之差）。灰条训练前，绿条训练后；线以上表示偏向你挑中的那个。</figcaption>
            </figure>
          )}
          <RuleChart taste={view} onTaste={setView} />
        </div>
      </LabStage>
      <LabReadouts>
        <Readout label="已选" value={`${done} / ${HAND_PAIRS}`} />
        <Readout label="挑中的回答胜出" value={result ? `${won} / ${pairs.length}` : "—"} color={trace.good} sub="训练后" />
        <Readout label="比训练前更偏向你的选择" value={result ? `${increased} / ${pairs.length}` : "—"} sub="绿条的端点比灰条高" />
        {TASTE_IDS.map((t) => (
          <Readout key={t} label={t === "scene" ? "新回答里的景物字" : "新回答里的人事字"} value={result?.after.follow ? result.after[t].toFixed(2) : "—"} sub={`每个听话回答平均，不计开头字${result ? `，训练前 ${result.before[t].toFixed(2)}` : ""}`} />
        ))}
        <Readout label="听话率" value={result ? pct(result.after.follow) : "—"} sub={result ? `${QUESTIONS} 问，训练前 ${obedientCount(result.before.follow)} 个听话，训练后 ${obedientCount(result.after.follow)} 个` : "训练后"} />
      </LabReadouts>
      {failed && <LabNote tone="bad">{failed}</LabNote>}
      {result && (
        <LabNote>
          训练后有 {won} 对是你挑的回答概率更高。和训练前比，有 {increased} 对更偏向你的选择。
        </LabNote>
      )}
    </Lab>
  )
}

/** Recorded: liked characters per fresh answer, ten pairs against every pair the rule could label. */
function RuleChart({ taste, onTaste }: { taste: Taste; onTaste: (t: Taste) => void }) {
  const rule = numbers.rule.find((r) => r.taste === taste)!
  const before = numbers.before[taste]
  const max = 3
  const x = (v: number) => 74 + (230 * v) / max
  return (
    <figure className="m-0 flex flex-col gap-2 border-t pt-3">
      <div className="flex flex-wrap items-center gap-2 text-small text-muted-foreground">
        另一批题的记录（平局跳过）
        {TASTE_IDS.map((t) => (
          <Button key={t} size="sm" variant={t === taste ? "primary" : "secondary"} aria-pressed={t === taste} onClick={() => onTaste(t)}>
            {TASTES[t].label}
          </Button>
        ))}
      </div>
      <svg viewBox="0 0 320 76" role="img" aria-label={`规则「${TASTES[taste].label}」标注时，10 对和全部对数训练后的对比`} className="w-full max-w-md">
        <line x1={x(before)} x2={x(before)} y1="4" y2="60" stroke="var(--foreground)" strokeDasharray="4 3" />
        {rule.sizes.map((s, i) => (
          <g key={s.n}>
            <text x="68" y={22 + i * 28} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
              {s.n} 对
            </text>
            {s.runs.map((r, j) => (
              <circle key={j} cx={x(r.liked)} cy={18 + i * 28} r={4} fill={trace.data} fillOpacity={0.7} />
            ))}
          </g>
        ))}
        {[0, 1, 2, 3].map((v) => (
          <text key={v} x={x(v)} y="73" textAnchor="middle" fontSize={12} fill="var(--muted-foreground)">
            {v}
          </text>
        ))}
      </svg>
      <figcaption className="text-caption text-muted-foreground">
        横轴：每个听话的新回答平均有几个{taste === "scene" ? "景物字" : "人事字"}，不计开头字。虚线是训练前（{before.toFixed(2)}），每个点是一次训练。这批旧记录筛题时把模板标记也算作汉字，判分也沿用当时的规则。
      </figcaption>
    </figure>
  )
}
