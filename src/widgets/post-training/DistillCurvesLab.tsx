import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabReadouts, LabStage, Readout, Source, trace } from "@/lab"
import { loss2, pct } from "../pretraining/train-gpt-core.ts"
import numbers from "./distillation-numbers.json"

/*
 * 「有老师和没老师」: recorded students (scripts/data/post-training/distillation-run.ts), the same couplets with and
 * without the teacher's distributions, three seeds each. The loss is measured against the text, on couplets no
 * student saw.
 */

export const DATA = [30, 100, 300]
export const KINDS = [
  { id: "hard", label: "只看课本", color: trace.loss },
  { id: "soft", label: "看老师的概率", color: trace.data },
] as const

export const rowOf = (n: number, kind: string) => numbers.rows.find((r) => r.n === n && r.kind === kind)!
/** the lowest held-out loss a run reached (the kindest moment to stop it), averaged over the seeds */
export const best = (n: number, kind: string) => rowOf(n, kind).runs.reduce((a, r) => a + Math.min(...r.curve), 0) / 3
export const copied = (n: number, kind: string) => rowOf(n, kind).runs.reduce((a, r) => a + r.copied, 0) / 3

export function DistillCurvesLab() {
  const [n, setN] = React.useState(DATA[0])
  const W = 320
  const H = 180
  const PAD = { l: 26, r: 8, t: 8, b: 22 }
  const top = 10
  const low = 3
  const x = (step: number) => PAD.l + ((W - PAD.l - PAD.r) * step) / numbers.steps
  const y = (v: number) => H - PAD.b - ((H - PAD.t - PAD.b) * (Math.min(v, top) - low)) / (top - low)
  return (
    <Lab
      title="同样几联，有老师和没老师"
      hint="换学生能看的联句数，比两条曲线。"
      onReset={() => setN(DATA[0])}
      actions={<Source kind="precomputed" detail={`scripts/data/post-training/distillation-run.ts：学生是 1 层、宽 24 的小 GPT（${numbers.studentParams} 个参数），老师 ${numbers.teacher.params} 个参数。每种三个种子。`} />}
    >
      <LabControls>
        <ControlField label="学生能看的联句" className="col-span-full">
          {DATA.map((d) => (
            <Button key={d} size="sm" variant={d === n ? "primary" : "secondary"} aria-pressed={d === n} onClick={() => setN(d)}>
              {d} 联
            </Button>
          ))}
        </ControlField>
      </LabControls>
      <LabStage>
        <figure className="m-0 max-w-md">
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="没见过的联句上，学生的损失随训练步数的变化" className="w-full">
            {[4, 6, 8, 10].map((v) => (
              <g key={v}>
                <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="var(--border)" />
                <text x={PAD.l - 4} y={y(v) + 4} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
                  {v}
                </text>
              </g>
            ))}
            <line x1={PAD.l} x2={W - PAD.r} y1={y(numbers.teacher.loss)} y2={y(numbers.teacher.loss)} stroke="var(--muted-foreground)" strokeDasharray="4 3" />
            {KINDS.map((k) =>
              rowOf(n, k.id).runs.map((r) => <path key={`${k.id}-${r.seed}`} d={r.curve.map((v, i) => `${i ? "L" : "M"}${x((i + 1) * numbers.every).toFixed(1)} ${y(v).toFixed(1)}`).join("")} fill="none" stroke={k.color} strokeWidth={1.6} />),
            )}
            {[numbers.every, numbers.steps].map((s) => (
              <text key={s} x={x(s)} y={H - 6} textAnchor={s === numbers.steps ? "end" : "middle"} fontSize={12} fill="var(--muted-foreground)">
                第 {s} 步
              </text>
            ))}
          </svg>
          <figcaption className="flex flex-wrap gap-x-3 text-caption text-muted-foreground">
            {KINDS.map((k) => (
              <span key={k.id} className="flex items-center gap-1">
                <span aria-hidden className="inline-block size-2 rounded-full" style={{ background: k.color }} />
                {k.label}（三条是三个种子）
              </span>
            ))}
            <span>纵轴：没见过的联句上的损失，超过 10 画在顶上；虚线是老师</span>
          </figcaption>
        </figure>
      </LabStage>
      <LabReadouts>
        {KINDS.map((k) => (
          <Readout key={k.id} label={`${k.label}：最低损失`} value={loss2(best(n, k.id))} color={k.color} sub="三个种子平均" />
        ))}
        <Readout label="老师的损失" value={loss2(numbers.teacher.loss)} />
        {KINDS.map((k) => (
          <Readout key={k.id} label={`${k.label}：照抄`} value={pct(copied(n, k.id))} color={k.color} sub={`训到 ${numbers.steps} 步，写出的联句里`} />
        ))}
      </LabReadouts>
    </Lab>
  )
}
