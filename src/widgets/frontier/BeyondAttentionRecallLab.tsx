import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Source, trace } from "@/lab"
import { CHANCE, DATA, KINDS, NS, accuracies, kept, letter, meanAccuracy, pct, runsOf, type Kind } from "./beyond-attention-core"

/* frontier/beyond-attention: six trained models asked to look one key up among n pairs. */
export function BeyondAttentionRecallLab() {
  const [kind, setKind] = React.useState<Kind>("linear4")
  const [n, setN] = React.useState(NS[0])
  const [at, setAt] = React.useState(0)
  const [seen, setSeen] = React.useState<string[]>([`linear4:${NS[0]}`])
  const see = (k: Kind, m: number) => setSeen((s) => (s.includes(`${k}:${m}`) ? s : [...s, `${k}:${m}`]))
  const test = DATA.tests[String(n)][at]
  const pairs = test.ids.slice(0, -1)
  const asked = test.ids[test.ids.length - 1][0]
  const guess = runsOf(kind)[0].examples[String(n)][at]
  const right = guess === test.answer
  const [a, b] = accuracies(kind, n)
  return (
    <Lab
      title="查一查：这个键配的是哪个值"
      actions={<Source kind="precomputed" detail={`${DATA.runs.length} 次训练（3 种模型 × 2 个种子），脚本 scripts/data/frontier/beyond-attention-train.py，各训 ${DATA.steps} 步，每种对数测 ${DATA.tested} 道训练时没出现过的题`} />}
    >
      <LabStage>
        <p className="text-small text-muted-foreground">
          先给 {n} 对「键 → 值」，再问其中一个键。键有 {DATA.keys} 种，值有 {DATA.values} 种。
        </p>
        <ul className="mt-3 flex flex-wrap gap-1" aria-label={`${n} 对键和值`}>
          {pairs.map(([k, v], i) => (
            <li key={i} className="tabular rounded-md border border-border px-1.5 py-0.5 text-caption" style={k === asked ? { borderColor: trace.data, borderWidth: 2 } : undefined}>
              {k}→{letter(v)}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-body">
          问：<b>{asked}</b> 配的是什么？模型答 <b style={{ color: right ? trace.good : trace.error }}>{letter(guess)}</b>
          （{right ? "答对" : `答错，应是 ${letter(test.answer)}`}）
        </p>
      </LabStage>
      <LabReadouts>
        <Readout label="答对率（两个种子平均）" value={pct(meanAccuracy(kind, n))} sub={`两次分别 ${pct(a)}、${pct(b)}；瞎猜 ${pct(CHANCE)}`} />
        <Readout label="读完后要带着走的数" value={kept(kind, n + 1).toLocaleString("zh-CN")} sub={kind === "soft" ? "每个位置的键和值" : "大小固定的状态"} />
      </LabReadouts>
      <LabControls>
        <div role="group" aria-label="模型" className="flex flex-wrap items-center gap-1.5">
          <span className="text-small">模型</span>
          {KINDS.map((k) => (
            <Button key={k.kind} size="sm" variant={kind === k.kind ? "primary" : "secondary"} aria-pressed={kind === k.kind} onClick={() => { setKind(k.kind); see(k.kind, n) }}>
              {k.name}
            </Button>
          ))}
        </div>
        <div role="group" aria-label="对数" className="flex flex-wrap items-center gap-1.5">
          <span className="text-small">对数</span>
          {NS.map((m) => (
            <Button key={m} size="sm" variant={n === m ? "primary" : "secondary"} aria-pressed={n === m} onClick={() => { setN(m); see(kind, m) }}>
              {m}
            </Button>
          ))}
        </div>
        <Button size="sm" variant="secondary" onClick={() => setAt((i) => (i + 1) % DATA.tests[String(n)].length)}>
          换一题
        </Button>
      </LabControls>
      <LabNote tone={right ? "good" : "warn"}>
        这里的一题只是例子，好坏看上面的答对率。已经看过 {seen.length} 种组合。
      </LabNote>
    </Lab>
  )
}
