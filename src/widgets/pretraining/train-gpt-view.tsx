/*
 * The pictures of pretraining/train-gpt, drawn from probes: the writing at one stop, the two charts over training.
 */
import { trace } from "@/lab/colors"
import { pct, type Probe } from "./train-gpt-core.ts"

/** The four things measured, in the order the model picks them up. */
export const SKILLS = [
  { id: "common", label: "常见字", color: trace.second, read: (p: Probe) => p.common, hint: "写出的字里，属于训练中最常用的 50 个字的比例" },
  { id: "mark", label: "标点在位", color: trace.weights, read: (p: Probe) => (p.comma + p.stop) / 2, hint: "试写 50 次，第 6 位是「，」、第 12 位是「。」，在 100 个位置里对了多少" },
  { id: "ok", label: "合格联句", color: trace.good, read: (p: Probe) => p.ok, hint: "试写里恰好是五个字、「，」、五个字、「。」，然后换行的比例" },
  { id: "pair", label: "搭配见过", color: trace.data, read: (p: Probe) => p.pair, hint: "半句里相邻的两个字，在训练联句里出现过的比例" },
] as const

/** Lines of the writing: broken after each comma and full stop, so the shape of a couplet (or its lack) shows. */
export function Writing({ text, opening }: { text: string; opening: string }) {
  const rest = text.slice(opening.length)
  const lines = text.match(/[^，。]*[，。]?/g)?.filter(Boolean) ?? []
  return (
    <p className="m-0 flex flex-col gap-1 text-heading leading-relaxed" aria-label={`续写：${text}`} data-writing={rest}>
      {lines.map((l, i) => (
        <span key={i} className="break-all">
          {i === 0 ? (
            <>
              <span className="font-semibold text-foreground">{l.slice(0, opening.length)}</span>
              {l.slice(opening.length)}
            </>
          ) : (
            l
          )}
        </span>
      ))}
    </p>
  )
}

const W = 320
const H = 170
const PAD = { l: 34, r: 8, t: 8, b: 26 }

/** The four shares against the stops of the time line (evenly spaced, so the early steps get room). */
export function SkillChart({ probes, selected, real }: { probes: readonly Probe[]; selected: number; real?: { pair: number; common: number } }) {
  const n = Math.max(probes.length - 1, 1)
  const x = (i: number) => PAD.l + ((W - PAD.l - PAD.r) * i) / n
  const y = (v: number) => H - PAD.b - (H - PAD.t - PAD.b) * v
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="四项读数随训练步数的变化" className="w-full">
      {[0, 0.5, 1].map((v) => (
        <g key={v}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="var(--border)" />
          <text x={PAD.l - 4} y={y(v) + 4} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
            {pct(v)}
          </text>
        </g>
      ))}
      {real && <line x1={PAD.l} x2={W - PAD.r} y1={y(real.pair)} y2={y(real.pair)} stroke={trace.data} strokeDasharray="4 3" />}
      {probes[selected] && <line x1={x(selected)} x2={x(selected)} y1={PAD.t} y2={H - PAD.b} stroke="var(--foreground)" strokeOpacity={0.35} />}
      {SKILLS.map((s) => (
        <g key={s.id}>
          <path d={probes.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(s.read(p)).toFixed(1)}`).join("")} fill="none" stroke={s.color} strokeWidth={2} />
          {probes.map((p, i) => (
            <circle key={p.step} cx={x(i)} cy={y(s.read(p))} r={2.2} fill={s.color} />
          ))}
        </g>
      ))}
      {probes.map((p, i) =>
        i === 0 || i === probes.length - 1 || (i === selected && i > 1 && i < probes.length - 2) ? (
          <text key={p.step} x={x(i)} y={H - PAD.b + 14} textAnchor={i === 0 ? "start" : i === probes.length - 1 ? "end" : "middle"} fontSize={12} fill="var(--muted-foreground)">
            {p.step}
          </text>
        ) : null,
      )}
      <text x={(PAD.l + W - PAD.r) / 2} y={H - 1} textAnchor="middle" fontSize={12} fill="var(--muted-foreground)">
        训练步数（停靠点等距排开）
      </text>
    </svg>
  )
}

/** Means of consecutive blocks of losses, placed at each block's last step. */
export function smooth(losses: readonly number[], block: number): { step: number; loss: number }[] {
  const out: { step: number; loss: number }[] = []
  for (let i = 0; i < losses.length; i += block) {
    const part = losses.slice(i, i + block)
    out.push({ step: i + part.length, loss: part.reduce((a, b) => a + b, 0) / part.length })
  }
  return out
}

/** Training loss (mean of every 25 steps) and the held-out loss at each stop, against the step. */
export function LossCurves({ losses, probes, maxStep, chance, selected }: { losses: readonly number[]; probes: readonly Probe[]; maxStep: number; chance: number; selected: number }) {
  const top = 6
  const low = 2.5
  const x = (s: number) => PAD.l + ((W - PAD.l - PAD.r) * Math.min(s, maxStep)) / maxStep
  const y = (v: number) => H - PAD.b - ((H - PAD.t - PAD.b) * (Math.min(top, Math.max(low, v)) - low)) / (top - low)
  const train = smooth(losses, 25)
  const at = probes[selected]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="训练损失和验证损失" className="w-full">
      {[3, 4, 5, 6].map((v) => (
        <g key={v}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="var(--border)" />
          <text x={PAD.l - 4} y={y(v) + 4} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
            {v}
          </text>
        </g>
      ))}
      <line x1={PAD.l} x2={W - PAD.r} y1={y(chance)} y2={y(chance)} stroke={trace.theory} strokeDasharray="5 4" />
      {at && <line x1={x(at.step)} x2={x(at.step)} y1={PAD.t} y2={H - PAD.b} stroke="var(--foreground)" strokeOpacity={0.35} />}
      <path d={train.map((p, i) => `${i ? "L" : "M"}${x(p.step).toFixed(1)} ${y(p.loss).toFixed(1)}`).join("")} fill="none" stroke={trace.loss} strokeWidth={2} />
      <path d={probes.map((p, i) => `${i ? "L" : "M"}${x(p.step).toFixed(1)} ${y(p.valLoss).toFixed(1)}`).join("")} fill="none" stroke={trace.second} strokeWidth={2} strokeDasharray="4 3" />
      {probes.map((p) => (
        <circle key={p.step} cx={x(p.step)} cy={y(p.valLoss)} r={2.2} fill={trace.second} />
      ))}
      <text x={PAD.l} y={H - PAD.b + 14} fontSize={12} fill="var(--muted-foreground)">
        0
      </text>
      <text x={W - PAD.r} y={H - PAD.b + 14} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
        {maxStep} 步
      </text>
    </svg>
  )
}
