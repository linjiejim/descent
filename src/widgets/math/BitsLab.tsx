import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, trace, useWidth } from "@/lab"
import { P1_START, P2_START, P_RANGE, both, bits, fBits, fP, rulerSpan, snapHalving } from "./entropy"

/*
 * 「两件事都发生」: two things that have nothing to do with each other, 甲 and 乙, each with a probability the reader
 * sets (log sliders from 1/1024 to 1). The picture is a ruler marked in bits along the bottom and in probabilities
 * along the top: every halving of the probability is one more bit, the same distance each time. 甲's bits are laid
 * down from 0, 乙's are joined on where 甲's end, and the bar for both happening (p₁ × p₂) ends at exactly the same
 * place: the probabilities multiply, the bits add.
 */

export const LAB_TITLE = "两件事都发生"

export const P1_C = trace.data
export const P2_C = trace.second
export const BOTH_C = trace.third

/** The plain-words state. Exported for the tests. */
export function note(p1: number, p2: number): { tone: "neutral" | "good"; text: string } {
  const b = both(p1, p2)
  const halves = (v: number) => `${Number.isInteger(Math.round(v * 1e6) / 1e6) ? Math.round(v) : fBits(v)} 次`
  if (p1 >= 1 && p2 >= 1) return { tone: "neutral", text: "两件事都一定发生：一次也不用折半，信息量都是 0，都发生也是 0 比特。" }
  if (p1 >= 1 || p2 >= 1) {
    const [who, p] = p1 >= 1 ? ["甲", p2] : ["乙", p1]
    return { tone: "neutral", text: `${who}一定发生，信息量是 0 比特。都发生的概率就是另一件的 ${fP(p)}，比特数也不多不少。` }
  }
  return {
    tone: "neutral",
    text: `甲 ${fP(p1)}，从 1 折半 ${halves(bits(p1))}；乙 ${fP(p2)}，折半 ${halves(bits(p2))}。两件互不相干，都发生的概率相乘，是 ${fP(b.p)}，折半 ${halves(b.bits)}：${addition(p1, p2)} 比特。`,
  }
}

/** 甲's bits + 乙's bits = both, as shown: "=" when the three-decimal figures add up exactly, "≈" when rounding shows. */
export function addition(p1: number, p2: number): string {
  const [a, c, s] = [fBits(bits(p1)), fBits(bits(p2)), fBits(both(p1, p2).bits)]
  const exact = Math.round((Number(a) + Number(c)) * 1000) === Math.round(Number(s) * 1000)
  return `${a} + ${c} ${exact ? "=" : "≈"} ${s}`
}

// the ruler, drawn 1 unit = 1 CSS px (its 12 px text stays 12 px on a phone)
const L = 24
const R = 24
const Y_AXIS = 186
const ROWS = { p1: 70, p2: 114, both: 160 }
const BAR = 18

/** 1/2^k written out: 1, 1/2, 1/4 … 1/1048576. */
const fraction = (k: number) => (k === 0 ? "1" : `1/${2 ** k}`)

function Ruler({ p1, p2 }: { p1: number; p2: number }) {
  const [ref, width] = useWidth<HTMLDivElement>(600)
  const W = Math.max(300, Math.round(width))
  const b1 = bits(p1)
  const b2 = bits(p2)
  const bb = both(p1, p2).bits
  const fit = rulerSpan(bb)
  const span = fit.span
  // a probability on every mark needs about 44 px a mark ("1/1024"); a narrow ruler writes every other one
  const every = (W - L - R) / (span / fit.every) < 44 ? fit.every * 2 : fit.every
  const X = (b: number) => L + (b / span) * (W - L - R)
  const marks = Array.from({ length: span / every + 1 }, (_, i) => i * every)
  /** A bar's name and bits just above it, from its start; from its end when it starts too far right to fit. */
  const label = (from: number, to: number, y: number, color: string, text: string) => {
    const end = X(from) > W - R - 120
    return (
      <text x={end ? X(to) : X(from)} y={y - BAR / 2 - 6} textAnchor={end ? "end" : "start"} fontSize={13} fontWeight={500} fill={color} className="tabular">
        {text}
      </text>
    )
  }
  return (
    <div ref={ref}>
    <svg viewBox={`0 0 ${W} 228`} className="block h-auto w-full" role="img" aria-label={`甲 ${fBits(b1)} 比特，乙 ${fBits(b2)} 比特，都发生 ${fBits(bb)} 比特`}>
      {/* probabilities along the top, bits along the bottom: one bit per halving */}
      <text x={L} y={14} fontSize={12} fill="var(--muted-foreground)">
        概率
      </text>
      {marks.map((k) => (
        <g key={k}>
          <line x1={X(k)} x2={X(k)} y1={40} y2={Y_AXIS} stroke="var(--border)" strokeWidth={0.75} />
          <text x={X(k)} y={32} textAnchor={k === 0 ? "start" : k === span ? "end" : "middle"} fontSize={12} fill="var(--muted-foreground)" className="tabular">
            {fraction(k)}
          </text>
        </g>
      ))}
      <line x1={X(0)} x2={X(span)} y1={Y_AXIS} y2={Y_AXIS} stroke="var(--muted-foreground)" strokeWidth={1} />
      {Array.from({ length: span + 1 }, (_, k) => (
        <line key={k} x1={X(k)} x2={X(k)} y1={Y_AXIS} y2={Y_AXIS + (k % every === 0 ? 7 : 4)} stroke="var(--muted-foreground)" strokeWidth={1} />
      ))}
      {marks.map((k) => (
        <text key={k} x={X(k)} y={Y_AXIS + 21} textAnchor={k === 0 ? "start" : k === span ? "end" : "middle"} fontSize={12} fill="var(--muted-foreground)" className="tabular">
          {k}
        </text>
      ))}
      <text x={X(span)} y={Y_AXIS + 38} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
        信息量（比特）：从 1 折半几次
      </text>
      {/* 甲 from 0; 乙 joined on where 甲 ends; both happening, from 0 */}
      <rect x={X(0)} y={ROWS.p1 - BAR / 2} width={Math.max(0, X(b1) - X(0))} height={BAR} rx={2} fill={P1_C} />
      <rect x={X(b1)} y={ROWS.p2 - BAR / 2} width={Math.max(0, X(b1 + b2) - X(b1))} height={BAR} rx={2} fill={P2_C} />
      <line x1={X(b1)} x2={X(b1)} y1={ROWS.p1} y2={ROWS.p2} stroke={P2_C} strokeWidth={1} strokeDasharray="3 3" />
      <rect x={X(0)} y={ROWS.both - BAR / 2} width={Math.max(0, X(bb) - X(0))} height={BAR} rx={2} fill={BOTH_C} />
      <line x1={X(bb)} x2={X(bb)} y1={ROWS.p2} y2={ROWS.both + BAR / 2} stroke={BOTH_C} strokeWidth={1} strokeDasharray="3 3" />
      {label(0, b1, ROWS.p1, P1_C, `甲 ${fBits(b1)} 比特`)}
      {label(b1, b1 + b2, ROWS.p2, P2_C, `接上乙 ${fBits(b2)} 比特`)}
      {label(0, bb, ROWS.both, BOTH_C, `都发生 ${fBits(bb)} 比特`)}
    </svg>
    </div>
  )
}

export function BitsLab() {
  const [p1, setP1] = React.useState(P1_START)
  const [p2, setP2] = React.useState(P2_START)
  const b = both(p1, p2)
  const n = note(p1, p2)
  return (
    <Lab
      title={LAB_TITLE}
      hint="拖两个概率（甲、乙互相独立）。盯住最下面那一条：它的长度是不是总等于上面两段接起来。"
      onReset={() => {
        setP1(P1_START)
        setP2(P2_START)
      }}
      actions={<Source kind="live" detail="甲、乙的概率由你来定（1/1024 到 1）；两件事互不相干，都发生的概率是两者相乘。每个信息量都在你的浏览器里当场算：概率倒过来，取以 2 为底的对数。" />}
    >
      <LabStage>
        <figure className="m-0 min-w-0">
          <Ruler p1={p1} p2={p2} />
          <figcaption className="mt-1 text-caption text-muted-foreground">上面写的是概率，下面是信息量：概率每减半，往右一格，多 1 比特。刻度跟着最下面那一条伸缩。甲、乙互相独立：谁发生都不改变另一件的概率</figcaption>
        </figure>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="甲的概率" value={p1} onChange={(v) => setP1(snapHalving(v))} min={P_RANGE.min} max={P_RANGE.max} log format={fP} color={P1_C} />
        <SliderField label="乙的概率" value={p2} onChange={(v) => setP2(snapHalving(v))} min={P_RANGE.min} max={P_RANGE.max} log format={fP} color={P2_C} />
      </LabControls>
      <LabReadouts>
        <Readout label="甲的信息量" value={`${fBits(bits(p1))} 比特`} color={P1_C} />
        <Readout label="乙的信息量" value={`${fBits(bits(p2))} 比特`} color={P2_C} />
        <Readout label="都发生的概率" value={fP(b.p)} sub="甲 × 乙" />
        <Readout label="都发生的信息量" value={`${fBits(b.bits)} 比特`} color={BOTH_C} sub="甲 + 乙" />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}
