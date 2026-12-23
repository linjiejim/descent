import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Source, trace } from "@/lab"
import { RUNS, SWAPS, keyOf, stats, verdict, type Swap } from "./modern-llm-data"

/* transformer/modern-llm: swap parts of a tiny GPT and see what the trained combination measured. */

const NOTE = {
  base: "原装：这几处都没换。挑一处换上去。",
  lower: "三个种子里，每一个都比同种子的原装低。这是这个小模型、这份语料上的结果。",
  higher: "三个种子里，每一个都比同种子的原装高。换上新零件，在这个小模型上不一定更好。",
  mixed: "三个种子里，有的比原装低、有的高：这点差别分不出高下。",
}

export function ModernLlmSwapLab() {
  const [on, setOn] = React.useState<Swap[]>([])
  const key = keyOf(on)
  const now = stats(key)
  const base = stats("base")
  const every = Object.keys(RUNS.combos).map(stats)
  const lo = Math.min(...every.map((s) => s.min)) - 0.02
  const hi = Math.max(...every.map((s) => s.max)) + 0.02
  const at = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`
  const rows = [
    { name: "原装", s: base, color: "var(--muted-foreground)" },
    { name: "你搭的", s: now, color: trace.data },
  ]
  return (
    <Lab
      title="换零件台"
      actions={<Source kind="precomputed" detail={`${RUNS.layers} 层、宽 ${RUNS.width} 的字级小 GPT，唐诗五绝，脚本 scripts/data/transformer/modern-llm-train.py，种子 1–3，各训 ${RUNS.steps} 步`} />}
      onReset={() => setOn([])}
    >
      <LabStage>
        <ul className="flex flex-col gap-3">
          {rows.map((r) => (
            <li key={r.name} className="flex items-center gap-3 text-small">
              <span className="w-14 shrink-0">{r.name}</span>
              <span className="relative h-7 flex-1 rounded-sm bg-muted" role="img" aria-label={`${r.name}：三个种子的验证损失 ${r.s.vals.map((v) => v.toFixed(3)).join("、")}`}>
                {r.s.vals.map((v, i) => (
                  <span key={i} className="absolute top-1/2 flex size-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border bg-background text-caption tabular" style={{ left: at(v), borderColor: r.color, color: r.color }}>
                    {i + 1}
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-1 flex justify-between pl-[4.25rem] text-caption text-muted-foreground">
          <span className="tabular">{lo.toFixed(2)}</span>
          <span>验证损失，越靠左越好；号码是种子</span>
          <span className="tabular">{hi.toFixed(2)}</span>
        </div>
      </LabStage>
      <LabReadouts>
        <Readout label="验证损失（3 个种子平均）" value={now.mean.toFixed(3)} sub={`原装 ${base.mean.toFixed(3)}`} />
        <Readout label="参数个数" value={now.params.toLocaleString("en-US")} sub={`原装 ${base.params.toLocaleString("en-US")}`} />
      </LabReadouts>
      <LabControls>
        {SWAPS.map((s) => (
          <div key={s.id} className="flex items-center justify-between gap-3">
            <span className="text-small">
              {s.from} → {s.to}
            </span>
            <Button size="sm" variant={on.includes(s.id) ? "primary" : "secondary"} aria-pressed={on.includes(s.id)} aria-label={`换上 ${s.to}`} onClick={() => setOn((v) => (v.includes(s.id) ? v.filter((x) => x !== s.id) : [...v, s.id]))}>
              {on.includes(s.id) ? "已换上" : "换上"}
            </Button>
          </div>
        ))}
      </LabControls>
      <LabNote>{NOTE[verdict(key)]}</LabNote>
    </Lab>
  )
}
