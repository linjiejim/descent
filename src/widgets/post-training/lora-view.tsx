/*
 * The picture of post-training/lora: B (32 × r) times A (r × 32) is the change ΔW (32 × 32) added to one frozen
 * matrix. Picking a cell of ΔW shows the row of B and the column of A it is made of.
 */
import * as React from "react"
import { trace } from "@/lab/colors"
import { addLowRank } from "./lora-core.ts"

export type Shown = { B: number[]; A: number[] } | { delta: number[] }

export const SIZE = 32

export function deltaOf(shown: Shown, rank: number): number[] {
  if ("delta" in shown) return shown.delta
  const out = new Float32Array(SIZE * SIZE)
  addLowRank(out, new Float32Array(SIZE * SIZE), shown.B, shown.A, SIZE, SIZE, rank)
  return Array.from(out)
}

const fill = (v: number, max: number) => ({ fill: v >= 0 ? trace.data : trace.loss, fillOpacity: max ? Math.min(1, Math.abs(v) / max) : 0 })

function Heat({ values, rows, cols, cell, label, mark, onPick }: { values: readonly number[]; rows: number; cols: number; cell: number; label: string; mark?: (r: number, c: number) => boolean; onPick?: (r: number, c: number) => void }) {
  const max = values.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
  return (
    <figure className="m-0 flex flex-col items-center gap-1">
      <svg viewBox={`0 0 ${cols * cell} ${rows * cell}`} width={cols * cell} height={rows * cell} role="img" aria-label={label} className="max-w-full rounded border">
        {values.map((v, i) => {
          const r = Math.floor(i / cols)
          const c = i % cols
          return <rect key={i} x={c * cell} y={r * cell} width={cell} height={cell} {...fill(v, max)} onClick={onPick ? () => onPick(r, c) : undefined} stroke={mark?.(r, c) ? "var(--foreground)" : "none"} strokeWidth={0.8} />
        })}
      </svg>
      <figcaption className="text-caption text-muted-foreground">{label}</figcaption>
    </figure>
  )
}

export function Factors({ shown, rank }: { shown: Shown; rank: number }) {
  const [at, setAt] = React.useState<[number, number]>([0, 0])
  const [r, c] = at
  const delta = deltaOf(shown, rank)
  if ("delta" in shown) return <Heat values={delta} rows={SIZE} cols={SIZE} cell={5} label="全量训练改动的 ΔW（32×32）" />
  const terms = Array.from({ length: rank }, (_, q) => [shown.B[r * rank + q], shown.A[q * SIZE + c]] as const)
  const f = (x: number) => x.toFixed(5)
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Heat values={shown.B} rows={SIZE} cols={rank} cell={5} label={`B（32×${rank}）`} mark={(i) => i === r} />
        <span aria-hidden className="text-heading text-muted-foreground">×</span>
        <Heat values={shown.A} rows={rank} cols={SIZE} cell={5} label={`A（${rank}×32）`} mark={(_, j) => j === c} />
        <span aria-hidden className="text-heading text-muted-foreground">=</span>
        <Heat values={delta} rows={SIZE} cols={SIZE} cell={5} label="ΔW（32×32）" mark={(i, j) => i === r && j === c} onPick={(i, j) => setAt([i, j])} />
      </div>
      <div className="flex flex-wrap items-center gap-2 text-small text-muted-foreground">
        {(["行", "列"] as const).map((name, k) => (
          <label key={name} className="flex items-center gap-1">
            {name}
            <input type="range" min={1} max={SIZE} value={at[k] + 1} aria-label={`ΔW 的第几${name}`} onChange={(e) => setAt(k === 0 ? [Number(e.target.value) - 1, c] : [r, Number(e.target.value) - 1])} className="w-24 accent-foreground" />
            <span className="tabular w-6">{at[k] + 1}</span>
          </label>
        ))}
      </div>
      <p className="tabular m-0 text-small break-all text-foreground" data-cell>
        第 {r + 1} 行第 {c + 1} 列：{terms.map(([b, a]) => `(${f(b)})×(${f(a)})`).join(" + ")} ≈ {f(delta[r * SIZE + c])}（用载入的数计算，显示五位小数）
      </p>
    </div>
  )
}
