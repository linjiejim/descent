import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, trace, useWidth } from "@/lab"
import { CORPUS, HIT, MING_N, best, factor, hits, knob, log10Likelihood, observed, sci, sup } from "./probability"

/*
 * 「拧旋钮，找最大似然」: a model with one knob, the probability it gives 「月」 after 「明」 (and 1 − the knob to any
 * other character). The data are the first n 「明」 of the corpus, in its order, and what followed each. The likelihood
 * is every observation's probability under the model, multiplied: knob^k × (1 − knob)^(n − k). The reader turns the
 * knob and lets in more data, and watches where the curve peaks (at the counted share k/n) and how high (lower and
 * lower as n grows). Worked out from logs, so 195 observations never underflow.
 */

export const LAB_TITLE = "拧旋钮，找最大似然"
export const HIT_C = trace.data
export const KNOB_C = trace.weights
export const LIK_C = trace.loss

export const DEFAULT = { q: 0.5, n: 20 }

/** Where the curve really peaks, k ÷ n, to four decimals with the zeros trimmed (0.3, 0.2872). */
export const peakAt = (v: number) => Number(v.toFixed(4)).toString()

/** The plain-words state. Exported for the tests. */
export function note(q: number, n: number): { tone: "neutral" | "good" | "bad"; text: string } {
  const b = best(n)
  const miss = b.n - b.k
  if (q === 0 && b.k > 0) return { tone: "bad", text: `旋钮在 0：模型说「明」后面不可能是「月」，可这 ${b.n} 处里有 ${b.k} 处是「月」。有一个数是 0，乘出来的似然就是 0。` }
  if (q === 1 && miss > 0) return { tone: "bad", text: `旋钮在 1：模型说「明」后面一定是「月」，可这 ${b.n} 处里有 ${miss} 处不是。这 ${miss} 处每处都乘 1 − 1 = 0，似然是 0。` }
  if (b.k === b.n && q === 1) return { tone: "good", text: `这 ${b.n} 处全是「月」：旋钮拧到 1，每一处都乘 1，似然是 1，最高。` }
  if (Math.abs(q - b.q) < 1e-9)
    return { tone: "good", text: `这就是最高点：统计出来的比例是 ${b.k} ÷ ${b.n} = ${peakAt(b.q)}，似然最高是 ${sci(b.log10)}。旋钮往哪边拧，似然都会变小。` }
  if (Math.abs(q - b.q) < 0.005) {
    const share = 10 ** (log10Likelihood(q, n) - b.log10)
    return {
      tone: "good",
      text: `滑条上离最高点最近的一档。曲线真正的最高点在 ${b.k} ÷ ${b.n} ≈ ${peakAt(b.q)}，高 ${sci(b.log10)}；这一档的似然是 ${sci(log10Likelihood(q, n))}，是它的 ${(share * 100).toFixed(1)}%。再挪一档，似然会变小。`,
    }
  }
  const r = log10Likelihood(q, n) - b.log10
  return {
    tone: "neutral",
    text: `旋钮在 ${knob(q)}，比统计出来的比例 ${knob(b.q)} ${q > b.q ? "大" : "小"}：似然是 ${sci(log10Likelihood(q, n))}，只有最高点的 ${sci(r)}。`,
  }
}

/** The formula with the numbers in: 似然 = 0.50⁶ × 0.50¹⁴ ≈ 9.5 × 10⁻⁷. Exported for the tests. */
export function working(q: number, n: number): string {
  const b = best(n)
  const miss = b.n - b.k
  const parts = [b.k > 0 ? `${knob(q)}${sup(b.k)}` : "", miss > 0 ? `${knob(1 - q)}${sup(miss)}` : ""].filter(Boolean)
  const L = log10Likelihood(q, n)
  return `${parts.join(" × ")} ${L === -Infinity || L === 0 ? "=" : "≈"} ${sci(L)}`
}

// both pictures are drawn in CSS pixels (the viewBox follows their real width), so text stays 12–13 px on a phone
const PH = 190
const P = { left: 22, right: 22, top: 26, bottom: 30 }
const fx = (v: number) => v.toFixed(2)

function Curve({ q, n, width }: { q: number; n: number; width: number }) {
  const PW = Math.max(280, Math.round(width))
  const qx = (q: number) => P.left + q * (PW - P.left - P.right)
  const ly = (r: number) => PH - P.bottom - r * (PH - P.top - P.bottom)
  const b = best(n)
  const pts = Array.from({ length: 401 }, (_, i) => {
    const x = i / 400
    const l = log10Likelihood(x, n)
    const r = l === -Infinity ? 0 : 10 ** (l - b.log10)
    return `${i ? "L" : "M"}${fx(qx(x))} ${fx(ly(r))}`
  }).join("")
  const lq = log10Likelihood(q, n)
  const rq = lq === -Infinity ? 0 : 10 ** (lq - b.log10)
  const peakLeft = b.q > 0.5
  return (
    <svg viewBox={`0 0 ${PW} ${PH}`} width={PW} height={PH} className="block h-auto max-w-full" role="img" aria-label={`似然随旋钮变化的曲线：最高点在 ${peakAt(b.q)}，高 ${sci(b.log10)}；现在旋钮在 ${knob(q)}，似然 ${sci(lq)}`}>
      <line x1={qx(0)} x2={qx(1)} y1={ly(0)} y2={ly(0)} stroke="var(--border)" strokeWidth={1.25} />
      {[0, 0.25, 0.5, 0.75, 1].map((v) => (
        <g key={v}>
          <line x1={qx(v)} x2={qx(v)} y1={ly(0)} y2={ly(0) + 4} stroke="var(--border)" strokeWidth={1} />
          <text x={qx(v)} y={ly(0) + 17} textAnchor="middle" fontSize={12} fill="var(--muted-foreground)" className="tabular">
            {String(v)}
          </text>
        </g>
      ))}
      <path d={pts} fill="none" stroke={LIK_C} strokeWidth={2} />
      {/* the peak */}
      <line x1={qx(b.q)} x2={qx(b.q)} y1={ly(1)} y2={ly(0)} stroke={LIK_C} strokeWidth={1} strokeDasharray="3 3" opacity={0.7} />
      <text x={qx(b.q) + (peakLeft ? -6 : 6)} y={ly(1) - 8} textAnchor={peakLeft ? "end" : "start"} fontSize={12} fill={LIK_C} className="tabular">
        最高点 {peakAt(b.q)}：{sci(b.log10)}
      </text>
      {/* the knob */}
      <line x1={qx(q)} x2={qx(q)} y1={ly(0)} y2={ly(Math.max(rq, 0))} stroke={KNOB_C} strokeWidth={2} />
      <circle cx={qx(q)} cy={ly(rq)} r={5} fill={KNOB_C} />
    </svg>
  )
}

const CELL = 22

function Cells({ n, q, width }: { n: number; q: number; width: number }) {
  const obs = observed(n)
  const COLS = Math.max(10, Math.min(30, Math.floor(Math.max(280, width) / CELL)))
  const GW = COLS * CELL
  const rowsN = Math.ceil(obs.length / COLS)
  return (
    <svg viewBox={`0 0 ${GW} ${rowsN * CELL + 2}`} width={GW} height={rowsN * CELL + 2} className="block h-auto max-w-full" role="img" aria-label={`前 ${obs.length} 处「明」后面的字：${obs.join("")}`}>
      {obs.map((c, i) => {
        const x = (i % COLS) * CELL + 1
        const y = Math.floor(i / COLS) * CELL + 1
        const hit = c === HIT
        const f = factor(q, c)
        return (
          <g key={i}>
            <rect x={x} y={y} width={CELL - 3} height={CELL - 3} rx={3} fill={hit ? HIT_C : "none"} fillOpacity={hit ? 0.85 : 0} stroke={hit ? HIT_C : "var(--border)"} strokeWidth={1} opacity={f === 0 ? 0.35 : 1} />
            <text x={x + (CELL - 3) / 2} y={y + (CELL - 3) / 2 + 4.5} textAnchor="middle" fontSize={13} fontWeight={hit ? 600 : 400} fill={hit ? "var(--background)" : "var(--muted-foreground)"}>
              {c}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export function MaxLikelihoodLab() {
  const [q, setQ] = React.useState(DEFAULT.q)
  const [n, setN] = React.useState(DEFAULT.n)
  const b = best(n)
  const k = hits(n)
  const nt = note(q, n)
  const [box, width] = useWidth<HTMLDivElement>(480)
  return (
    <Lab
      title={LAB_TITLE}
      hint="拧旋钮，找让似然最高的位置；再拖「看前几处「明」」，多看些数据。盯住两样：最高点在哪，最高点有多高。"
      onReset={() => {
        setQ(DEFAULT.q)
        setN(DEFAULT.n)
      }}
      actions={
        <Source
          kind="live"
          detail={`数据是《全唐诗》${CORPUS.poems} 首五言绝句里，按诗集的顺序，每一处「明」后面接的字（同一句里，共 ${MING_N} 处），由 scripts/data/math/probability-corpus.ts 离线数出。模型只有一个旋钮：给「月」的概率；不是「月」就是 1 减去它。似然在你的浏览器里当场算（用对数计算，用科学记数法显示，所以 ${MING_N} 个数相乘也不会小到算不出）。`}
        />
      }
    >
      <LabStage>
        <div ref={box} className="flex flex-col gap-3">
          <figure className="m-0 min-w-0">
            <Curve q={q} n={n} width={width} />
            <figcaption className="mt-1 text-caption text-muted-foreground">横轴是旋钮（模型给「月」的概率），竖线和圆点是现在的位置。似然的大小差得太多，纵轴以这一批数据的最高点为 1；要读实际数值，看下面的「现在的似然」和「最高点的似然」。滑条只有两位小数，最近的一档有时不正好是最高点，图上标的是真正的位置</figcaption>
          </figure>
          <figure className="m-0 min-w-0">
            <Cells n={n} q={q} width={width} />
            <figcaption className="mt-1 text-caption text-muted-foreground">
              前 {b.n} 处「明」后面的字：蓝色是「月」，每处乘旋钮；别的字每处乘 1 − 旋钮
            </figcaption>
          </figure>
          <p className="tabular m-0 text-small">
            似然 = {working(q, n)}
          </p>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="旋钮：给「月」的概率" value={q} onChange={(v) => setQ(Math.round(v * 100) / 100)} min={0} max={1} step={0.01} format={knob} color={KNOB_C} />
        <SliderField label="看前几处「明」" value={n} onChange={(v) => setN(Math.round(v))} min={1} max={MING_N} step={1} format={(v) => `${Math.round(v)} 处`} color={HIT_C} />
      </LabControls>
      <LabReadouts>
        <Readout label="其中是「月」的" value={`${k} 处`} color={HIT_C} sub={`共 ${b.n} 处`} />
        <Readout label="统计出来的比例" value={peakAt(b.q)} sub={`${k} ÷ ${b.n}`} />
        <Readout label="现在的似然" value={sci(log10Likelihood(q, n))} color={KNOB_C} />
        <Readout label="最高点的似然" value={sci(b.log10)} color={LIK_C} sub={`旋钮在 ${peakAt(b.q)}`} />
      </LabReadouts>
      <LabNote tone={nt.tone}>{nt.text}</LabNote>
    </Lab>
  )
}
