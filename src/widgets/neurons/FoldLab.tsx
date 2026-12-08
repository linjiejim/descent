import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, trace } from "@/lab"
import { FOLDS, foldNet, pieces, sample, wideNet } from "./fold"
import type { Piece1 } from "./regions"

/*
 * 「对折纸条」: one input x in [0, 1]. The same 2k ReLUs spent two ways (fold.ts): k layers of 2, each folding the
 * strip in half (Telgarsky's mirror map), against one layer of 2k. Both graphs are the engine's forward pass of
 * those networks; their straight pieces are cut exactly. Under each graph the strip, with a tick at every kink.
 */

export const LAB_TITLE = "对折纸条：加深和加宽"

export const DEEP_C = trace.fourth
export const WIDE_C = trace.weights

/** Exported for the tests: what each side shows for k layers. */
export function fold(k: number) {
  const deep = foldNet(k)
  const wide = wideNet(2 * k)
  return { neurons: 2 * k, deep: { net: deep, pieces: pieces(deep) }, wide: { net: wide, pieces: pieces(wide) } }
}

export function note(k: number): { tone: "neutral" | "good" | "warn"; text: string } {
  const f = fold(k)
  const d = f.deep.pieces.length
  const w = f.wide.pieces.length
  const head = `${k} 层，每层 2 个，共 ${f.neurons} 个神经元：这组权重下对折 ${k} 次，${d} 段。同样 ${f.neurons} 个放在一层，${w} 段。`
  if (d < w) return { tone: "neutral", text: `${head}层数少的时候，加宽反而多一段：一层里每个神经元添一段，对折一次只翻一倍。` }
  if (k >= FOLDS.max) return { tone: "good", text: `${head}每加一层翻一倍，加宽每两个神经元只多两段，差距越拉越大。` }
  return { tone: "neutral", text: `${head}再加一层，加深这边翻一倍，加宽这边只多两段。` }
}

const W = 300
const H = 120
const PAD = { l: 8, r: 8, t: 10, b: 28 }

function Graph({ net, ps, color, label }: { net: ReturnType<typeof foldNet>; ps: Piece1[]; color: string; label: string }) {
  const pts = React.useMemo(() => sample(net, 1025), [net])
  const sx = (x: number) => PAD.l + x * (W - PAD.l - PAD.r)
  const sy = (y: number) => PAD.t + (1 - y) * (H - PAD.t - PAD.b - 10)
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`).join("")
  const strip = H - PAD.b + 8
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={label}>
      <line x1={sx(0)} y1={sy(0)} x2={sx(1)} y2={sy(0)} stroke="var(--border)" />
      <path d={d} fill="none" stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
      {/* the strip, with a crease at every kink */}
      <rect x={sx(0)} y={strip - 4} width={sx(1) - sx(0)} height={8} fill={color} fillOpacity={0.12} stroke={color} strokeOpacity={0.5} />
      {ps.slice(1).map((p, i) => (
        <line key={i} x1={sx(p.x0)} y1={strip - 6} x2={sx(p.x0)} y2={strip + 6} stroke={color} strokeWidth={1} />
      ))}
    </svg>
  )
}

export function FoldLab() {
  const [k, setK] = React.useState<number>(FOLDS.initial)
  const f = React.useMemo(() => fold(k), [k])
  const n = note(k)
  return (
    <Lab
      title={LAB_TITLE}
      hint="拖动层数。加深这边每层 2 个神经元，这组权重下合起来对折一次；加宽这边把同样多的神经元并排放进一层。数一数纸条上的段：两条相邻刻线之间是一段，所以段数比内部的刻线多 1。"
      onReset={() => setK(FOLDS.initial)}
      actions={
        <Source
          kind="live"
          detail="两个网络都是课程引擎的 MLP，输入是 0 到 1 之间的一个数。权重按构造直接设好，不是训练出来的：加深这边每层算 relu(t) 和 relu(t − 0.5)，下一层读 2·relu(t) − 4·relu(t − 0.5)，合起来正好把 0 到 1 对折一次（Telgarsky 2015 的构造）；加宽这边一层里每个神经元在 0 到 1 之间放一个拐点。曲线用引擎前向算出的 1025 个等距点连成，段数由逐个神经元的几何切分当场数出（斜率相同的相邻段按容差合并）。"
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid gap-3 @[34rem]:grid-cols-2">
            <figure className="m-0 min-w-0">
              <Graph net={f.deep.net} ps={f.deep.pieces} color={DEEP_C} label={`加深：${k} 层，每层 2 个，${f.deep.pieces.length} 段`} />
              <figcaption className="mt-1 text-caption text-muted-foreground">
                加深：{k} 层 × 2 个，<span className="tabular">{f.deep.pieces.length}</span> 段
              </figcaption>
            </figure>
            <figure className="m-0 min-w-0">
              <Graph net={f.wide.net} ps={f.wide.pieces} color={WIDE_C} label={`加宽：一层 ${f.neurons} 个，${f.wide.pieces.length} 段`} />
              <figcaption className="mt-1 text-caption text-muted-foreground">
                加宽：1 层 × {f.neurons} 个，<span className="tabular">{f.wide.pieces.length}</span> 段
              </figcaption>
            </figure>
          </div>
        </div>
      </LabStage>
      <LabControls columns={1}>
        <SliderField label="层数（加深这边）" value={k} onChange={(v) => setK(Math.round(v))} min={FOLDS.min} max={FOLDS.max} step={1} format={(v) => `${Math.round(v)} 层`} color={DEEP_C} />
      </LabControls>
      <LabReadouts>
        <Readout label="神经元" value={f.neurons} sub="两边一样多" />
        <Readout label="加深的段数" value={f.deep.pieces.length} color={DEEP_C} />
        <Readout label="加宽的段数" value={f.wide.pieces.length} color={WIDE_C} />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}
