import * as React from "react"
import { trace } from "@/lab"
import { PARAMS, f2, f3, type Forward, type Grads, type ParamId } from "./backprop"

/*
 * The lesson's network drawn upright: the input x at the bottom, the loss at the top, so "the partial that comes
 * down from above" is literally from above. Each hidden neuron is two boxes, its weighted sum (Σ) under its ReLU;
 * the output ŷ is one Σ box. A box shows its value and, once the backward pass has reached it, the partial of the
 * loss with respect to it (∂, amber). Each weight is an edge, each bias a short stub on its Σ box; once reached,
 * they carry their partial (pink).
 *
 * Sized to be read at about 320 px wide (the step-through's picture pane): text is 13.5–15 units in a 340-unit
 * box. Used by the step-through (one op of the backward pass at a time) and the nudge experiment (all partials
 * shown, a parameter picked by clicking it). Every element is marked with data-q for the step-through's linking.
 */

export type Part = "yhat" | "out" | "gOut" | "gZ" | "layer2" | "hOut" | "hZ" | "layer1"

/** Which partials are known after each op of the backward pass. */
export const PARTS_AFTER: Record<string, Part[]> = {
  loss: ["yhat"],
  out: ["out", "gOut"],
  relu2: ["gZ"],
  layer2: ["layer2", "hOut"],
  relu1: ["hZ"],
  layer1: ["layer1"],
}
export const ALL_PARTS: Part[] = Object.values(PARTS_AFTER).flat()

const VW = 340
const VH = 446
const LX = 78
const RX = 262
const MX = 170
const BW = 92
const BH = 38
const BH1 = 26
const ROW = { loss: 20, yhat: 84, gRelu: 162, gSum: 208, hRelu: 298, hSum: 344, x: 426 }

type Hidden = "h1" | "h2" | "g1" | "g2"
const COL: Record<Hidden, number> = { h1: LX, h2: RX, g1: LX, g2: RX }
const SUBS: Record<Hidden, string> = { h1: "h₁", h2: "h₂", g1: "g₁", g2: "g₂" }
const BIAS: Record<Hidden | "y", ParamId> = { h1: "c1", h2: "c2", g1: "d1", g2: "d2", y: "e" }

const top = (cy: number, h = BH) => cy - h / 2
const bottom = (cy: number, h = BH) => cy + h / 2

/** Each weight's edge (from the top of the lower box to the bottom of the upper one) and its label. */
const EDGE: Record<string, { x1: number; y1: number; x2: number; y2: number; lx: number; ly: number; anchor: "start" | "end" }> = {
  a1: { x1: MX, y1: top(ROW.x, BH1), x2: LX, y2: bottom(ROW.hSum), lx: 116, ly: 404, anchor: "end" },
  a2: { x1: MX, y1: top(ROW.x, BH1), x2: RX, y2: bottom(ROW.hSum), lx: 224, ly: 404, anchor: "start" },
  v11: { x1: LX, y1: top(ROW.hRelu), x2: LX, y2: bottom(ROW.gSum), lx: LX - 6, ly: 254, anchor: "end" },
  v21: { x1: LX, y1: top(ROW.hRelu), x2: RX, y2: bottom(ROW.gSum), lx: 96, ly: 275, anchor: "start" },
  v12: { x1: RX, y1: top(ROW.hRelu), x2: LX, y2: bottom(ROW.gSum), lx: 244, ly: 245, anchor: "end" },
  v22: { x1: RX, y1: top(ROW.hRelu), x2: RX, y2: bottom(ROW.gSum), lx: RX + 6, ly: 254, anchor: "start" },
  w1: { x1: LX, y1: top(ROW.gRelu), x2: MX, y2: bottom(ROW.yhat), lx: 114, ly: 126, anchor: "end" },
  w2: { x1: RX, y1: top(ROW.gRelu), x2: MX, y2: bottom(ROW.yhat), lx: 226, ly: 126, anchor: "start" },
}

const NAME: Record<ParamId, string> = {
  a1: "a₁",
  a2: "a₂",
  c1: "c₁",
  c2: "c₂",
  v11: "v₁₁",
  v12: "v₁₂",
  v21: "v₂₁",
  v22: "v₂₂",
  d1: "d₁",
  d2: "d₂",
  w1: "w₁",
  w2: "w₂",
  e: "e",
}
/** A parameter's name as text: a₁, v₂₁… */
export const paramName = (id: ParamId) => NAME[id]

/** What a parameter is, in words: 「x → h₁ 的权重」「h₂ 的偏置」. */
export function paramRole(id: ParamId): string {
  const p = PARAMS.find((q) => q.id === id)!
  const to = p.to === "y" ? "ŷ" : SUBS[p.to]
  if (p.kind === "bias") return `${to} 的偏置`
  const from = p.from === "x" ? "x" : SUBS[p.from as Hidden]
  return `${from} → ${to} 的权重`
}

/** The op of the backward pass that gives a parameter its partial. */
export const partOf = (id: ParamId): Part => (id.startsWith("a") || id.startsWith("c") ? "layer1" : id.startsWith("v") || id.startsWith("d") ? "layer2" : "out")

const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const FG = "var(--foreground)"
/** A halo in the background colour behind text that sits on lines. */
const HALO = { stroke: "var(--background)", strokeWidth: 4, paintOrder: "stroke", strokeLinejoin: "round" } as const

function Box({ cx, cy, w = BW, h = BH, q, stroke, dim, label, children }: { cx: number; cy: number; w?: number; h?: number; q: string; stroke?: string; dim?: boolean; label: string; children: React.ReactNode }) {
  return (
    <g opacity={dim ? 0.6 : 1} aria-label={label}>
      <rect data-q={q} x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx={6} fill="var(--background)" stroke={stroke ?? "var(--border)"} strokeWidth={1.25} />
      {children}
    </g>
  )
}

/** A box's two lines: its value, and under it the partial once known. */
function Lines({ cx, cy, name, value, q, partial, strong, extra }: { cx: number; cy: number; name: string; value: string; q: string; partial?: number; strong?: boolean; extra?: string }) {
  return (
    <>
      <text x={cx} y={cy - 3} textAnchor="middle" fontSize={15} fill={FG} className="tabular">
        <tspan fill={MUTED}>{name} </tspan>
        <tspan data-q={q}>{value}</tspan>
        {extra && <tspan fill={MUTED}> {extra}</tspan>}
      </text>
      {partial !== undefined && (
        <text data-q="grad" x={cx} y={cy + 14} textAnchor="middle" fontSize={14} fontWeight={strong ? 600 : 400} fill={trace.fourth} className="tabular">
          ∂ {f3(partial)}
        </text>
      )}
    </>
  )
}

export function BackpropNet({
  fwd,
  grads,
  shown = [],
  current = [],
  selected,
  onSelect,
  label,
}: {
  fwd: Forward
  grads?: Grads
  /** the parts of the backward pass whose partials to draw */
  shown?: Part[]
  /** the parts this step adds, drawn stronger */
  current?: Part[]
  /** a parameter to mark (the nudge experiment) */
  selected?: ParamId
  onSelect?: (id: ParamId) => void
  label: string
}) {
  const has = (p: Part) => !!grads && shown.includes(p)
  const now = (p: Part) => current.includes(p)
  const pg = (id: ParamId) => grads?.params[id] ?? 0
  const off = (n: Hidden) => fwd.z[n] <= 0
  /** Clicking picks the parameter; the edge (or stub) itself is the one button per parameter for the keyboard. */
  const clickOnly = (id: ParamId) => (onSelect ? { onClick: () => onSelect(id), style: { cursor: "pointer" } as React.CSSProperties } : {})
  const pick = (id: ParamId) =>
    onSelect
      ? {
          onClick: () => onSelect(id),
          style: { cursor: "pointer" } as React.CSSProperties,
          role: "button",
          tabIndex: 0,
          "aria-label": `选 ${NAME[id]}（${paramRole(id)}）`,
          "aria-pressed": selected === id,
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault()
              onSelect(id)
            }
          },
        }
      : {}

  /** A parameter's label: its name, and its partial once reached. */
  const paramLabel = (id: ParamId, x: number, y: number, anchor: "start" | "middle" | "end") => {
    const sel = selected === id
    return (
      <text x={x} y={y} textAnchor={anchor} fontSize={13.5} className="tabular" {...HALO}>
        <tspan data-q="params" fill={trace.weights} fontWeight={sel ? 600 : 500}>
          {NAME[id]}
        </tspan>
        {has(partOf(id)) && (
          <tspan data-q="pgrad" fill={trace.third} fontWeight={now(partOf(id)) || sel ? 600 : 400}>
            {" "}∂ {f3(pg(id))}
          </tspan>
        )}
      </text>
    )
  }

  const edge = (id: ParamId) => {
    const e = EDGE[id]
    const sel = selected === id
    return (
      <g key={id} {...pick(id)}>
        {onSelect && <line x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} stroke="transparent" strokeWidth={16} />}
        <line data-q="params" x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} stroke={sel ? trace.third : trace.weights} strokeOpacity={sel ? 1 : 0.5} strokeWidth={sel ? 3.5 : 1.5} />
      </g>
    )
  }
  const edgeLabel = (id: ParamId) => {
    const e = EDGE[id]
    return (
      <g key={id} {...clickOnly(id)}>
        {paramLabel(id, e.lx, e.ly, e.anchor)}
      </g>
    )
  }

  /** A bias: a short stub into its Σ box from the outer side, named; its partial beside it once reached. */
  const bias = (n: Hidden | "y", cx: number, cy: number, w: number) => {
    const id = BIAS[n]
    const left = cx <= MX
    const x0 = left ? cx - w / 2 : cx + w / 2
    const x1 = left ? x0 - 12 : x0 + 12
    const sel = selected === id
    return (
      <g key={id} {...pick(id)}>
        {onSelect && <rect x={Math.min(x0, x1) - 22} y={cy - 14} width={36} height={28} fill="transparent" />}
        <line data-q="params" x1={x0} y1={cy} x2={x1} y2={cy} stroke={sel ? trace.third : trace.weights} strokeWidth={sel ? 3.5 : 1.5} />
        <circle data-q="params" cx={x1} cy={cy} r={2.5} fill={sel ? trace.third : trace.weights} />
        {n === "y" ? (
          paramLabel(id, x1 - 6, cy + 5, "end")
        ) : (
          <text data-q="params" x={x1 + (left ? -4 : 4)} y={cy - 8} textAnchor={left ? "end" : "start"} fontSize={13.5} fill={trace.weights} fontWeight={sel ? 600 : 500} {...HALO}>
            {NAME[id]}
          </text>
        )}
      </g>
    )
  }

  const hidden = (n: Hidden) => {
    const x = COL[n]
    const relu = n.startsWith("h") ? ROW.hRelu : ROW.gRelu
    const sum = n.startsWith("h") ? ROW.hSum : ROW.gSum
    const outPart: Part = n.startsWith("h") ? "hOut" : "gOut"
    const zPart: Part = n.startsWith("h") ? "hZ" : "gZ"
    const b = BIAS[n]
    return (
      <g key={n}>
        <line x1={x} y1={top(sum)} x2={x} y2={bottom(relu)} stroke={FAINT} strokeWidth={1.25} />
        <Box cx={x} cy={relu} q="value" dim={off(n)} label={`${SUBS[n]} 的输出`}>
          <Lines cx={x} cy={relu} name={SUBS[n]} value={f3(fwd.out[n])} q="value" extra={off(n) ? "关" : undefined} partial={has(outPart) ? grads!.out[n] : undefined} strong={now(outPart)} />
        </Box>
        <Box cx={x} cy={sum} q="value" stroke={selected === b ? trace.third : undefined} label={`${SUBS[n]} 的加权求和`}>
          <Lines cx={x} cy={sum} name="Σ" value={f3(fwd.z[n])} q="value" partial={has(zPart) ? grads!.z[n] : undefined} strong={now(zPart)} />
        </Box>
        {bias(n, x, sum, BW)}
      </g>
    )
  }

  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} className="w-full max-w-[26rem] mx-auto block" role="img" aria-label={label}>
      {/* edges first, boxes over them, edge labels on top */}
      {(["a1", "a2", "v11", "v12", "v21", "v22", "w1", "w2"] as ParamId[]).map(edge)}
      <line x1={MX} y1={top(ROW.yhat)} x2={MX} y2={bottom(ROW.loss, BH1)} stroke={FAINT} strokeWidth={1.25} />
      {(["h1", "h2", "g1", "g2"] as Hidden[]).map(hidden)}
      <Box cx={MX} cy={ROW.yhat} q="value" stroke={selected === "e" ? trace.third : undefined} label="输出 ŷ">
        <Lines cx={MX} cy={ROW.yhat} name="ŷ" value={f3(fwd.yhat)} q="value" partial={has("yhat") ? grads!.yhat : undefined} strong={now("yhat")} />
      </Box>
      {bias("y", MX, ROW.yhat, BW)}
      <Box cx={MX} cy={ROW.loss} h={BH1} w={100} q="loss" label="损失">
        <text x={MX} y={ROW.loss + 5} textAnchor="middle" fontSize={15} fill={FG} className="tabular">
          <tspan fill={MUTED}>L </tspan>
          <tspan data-q="loss">{f3(fwd.loss)}</tspan>
        </text>
      </Box>
      <text data-q="data" x={MX + 58} y={ROW.loss + 5} fontSize={14} fill={trace.data} className="tabular">
        y = {plain(fwd.y)}
      </text>
      <Box cx={MX} cy={ROW.x} h={BH1} w={74} q="data" label="输入 x">
        <text x={MX} y={ROW.x + 5} textAnchor="middle" fontSize={15} fill={FG} className="tabular">
          <tspan fill={MUTED}>x </tspan>
          <tspan data-q="data">{plain(fwd.x)}</tspan>
        </text>
      </Box>
      {(["a1", "a2", "v11", "v12", "v21", "v22", "w1", "w2"] as ParamId[]).map(edgeLabel)}
    </svg>
  )
}

/** An input or a target as written: 1, −0.5. */
export const plain = (v: number) => (Number.isInteger(v) ? String(v) : f2(v).replace(/0$/, "")).replace("-", "−")
