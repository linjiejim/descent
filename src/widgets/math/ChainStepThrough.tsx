import * as React from "react"
import { cn } from "jim-learn/kit/lib"
import { CodeExcerpt, Lab, LabControls, MarkedTex, Q, SliderField, Source, StepThrough, type CodeMark, type Quantities, type Step } from "@/lab"
import chainSource from "./chain.ts?raw"
import { F_DIGITS, KNOB_RANGE, KNOB_STEP, NUDGE, START, eqSign, exactSign, fixedN, shownQuotient, layers, nudge, num, partials, snapKnob, tex, valueAt, type Partials } from "./chain"
import { Arrow, Contours, F_C, GRAD_C, JIA_C, NUDGE_C, SLOPE_C, YI_C, curvePath, graphScales, tangentPath } from "./chain-draw"
import { Grid, planeOf, type PlaneFrame } from "./plane"

/*
 * 「一层一层乘出偏导」, the lesson's main experiment: the bowl f(甲, 乙) = √(1 + 甲² + 2乙²) computed in three layers,
 * its two partials worked out by the chain rule, six steps, four views. Every number in every view comes from one
 * call each of layers / partials / nudge (chain.ts); the code view shows those very lines. The reader can move 甲 and
 * 乙 at any step; numbers that changed with the last move are set in bold.
 */

export const LAB_TITLE = "一层一层乘出偏导"

export const QUANTITIES: Quantities = {
  ja: { label: "旋钮甲", color: "blue" },
  yi: { label: "旋钮乙", color: "teal" },
  mid: { label: "中间的数 s、t、q" },
  f: { label: "函数值 f", color: "orange" },
  slope: { label: "每一层的斜率", color: "purple" },
  dja: { label: "甲的偏导", color: "amber" },
  dyi: { label: "乙的偏导", color: "amber" },
  nudge: { label: "拧一点点", color: "green" },
}

export const STEPS: Step[] = [
  { title: "正着算一遍", note: "从两个旋钮开始，一层一层往下算：各自平方；加起来，乙的那份乘二，再加一；最后开根号。", focus: ["ja", "yi", "mid", "f"] },
  { title: "每一层的斜率", note: "每一层的斜率都取在这一层收到的数上。平方层收到甲和乙，加法层收到它们的平方 s 和 t，开根号收到加法的结果 q。", focus: ["slope"] },
  { title: "甲那条路：斜率相乘", note: "乙不动。甲要经过平方、加起来、开根号三层，三个斜率乘起来，就是甲的偏导。", focus: ["dja"] },
  { title: "乙那条路：斜率相乘", note: "甲不动。乙走另一条路：平方，乘二再加起来，开根号。后两层和甲那条路共用。", focus: ["dyi"] },
  { title: "排成梯度", note: "两个偏导排在一起就是梯度。画在等高线图上，它和脚下这一点所在的那一圈等高线垂直（站在谷底时梯度是零向量，没有这一圈）。", focus: ["dja", "dyi"] },
  { title: "拧一点点，核对", note: `不用斜率：把一个旋钮拧大 ${NUDGE}，看函数值变了多少，再除以 ${NUDGE}。得数和乘出来的偏导差得很少。`, focus: ["nudge"] },
]

/** Lines of each region the step is about (1-based within the excerpt). */
const CODE: { region: string; highlight: number[]; marks: CodeMark[] }[] = [
  { region: "chain-layers", highlight: [2, 3, 4, 5], marks: [{ q: "mid", text: "s" }, { q: "mid", text: "t" }, { q: "mid", text: "q" }, { q: "f", text: "f" }] },
  { region: "chain-partials", highlight: [4, 5, 6, 7, 8], marks: SLOPE_MARKS() },
  { region: "chain-partials", highlight: [10], marks: [...SLOPE_MARKS(), { q: "dja", text: "d甲" }] },
  { region: "chain-partials", highlight: [11], marks: [...SLOPE_MARKS(), { q: "dyi", text: "d乙" }] },
  { region: "chain-partials", highlight: [10, 11, 12], marks: [{ q: "dja", text: "d甲" }, { q: "dyi", text: "d乙" }] },
  { region: "chain-nudge", highlight: [3, 4, 5], marks: [{ q: "nudge", text: "h" }, { q: "f", text: "f0" }] },
]

function SLOPE_MARKS(): CodeMark[] {
  return ["平方甲", "平方乙", "加s", "加t", "开根号"].map((text) => ({ q: "slope", text }))
}

export interface Shown {
  甲: number
  乙: number
  L: ReturnType<typeof layers>
  P: Partials
  N: ReturnType<typeof nudge>
}

export function compute(甲: number, 乙: number): Shown {
  return { 甲, 乙, L: layers(甲, 乙), P: partials(甲, 乙), N: nudge(甲, 乙, NUDGE) }
}

/** The texts the step-through shows, one formatter for all four views. Exported for the tests. */
export function texts(s: Shown) {
  const { L, P, N } = s
  const sq = Math.sqrt(L.q)
  return {
    ja: num(s.甲),
    yi: num(s.乙),
    s: num(L.s),
    t: num(L.t),
    q: num(L.q),
    f: num(L.f),
    sqrtQ: num(sq),
    k甲: num(P.平方甲),
    k乙: num(P.平方乙),
    kS: num(P.加s),
    kT: num(P.加t),
    kRoot: num(P.开根号),
    d甲: num(P.d甲),
    d乙: num(P.d乙),
    eq甲: eqSign([P.平方甲, P.加s, P.开根号], P.d甲),
    eq乙: eqSign([P.平方乙, P.加t, P.开根号], P.d乙),
    // the length of the gradient as shown: worked out from the two shown partials, so the reader can redo it
    gradLen: num(Math.hypot(Number(num(P.d甲).replace("−", "-")), Number(num(P.d乙).replace("−", "-")))),
    eqGrad: exactSign(P.d甲, num(P.d甲)) === "=" && exactSign(P.d乙, num(P.d乙)) === "=" ? "=" : "≈",
    f甲: fixedN(N.f甲, F_DIGITS),
    f乙: fixedN(N.f乙, F_DIGITS),
    f0: fixedN(N.f0, F_DIGITS),
    eqF: exactSign(L.f, num(L.f)),
    eqF0: exactSign(N.f0, fixedN(N.f0, F_DIGITS)),
    eqRoot: exactSign(P.开根号, num(P.开根号)),
    量甲: shownQuotient(N.f甲, N.f0),
    量乙: shownQuotient(N.f乙, N.f0),
    ja2: num(s.甲 + NUDGE, 4),
    yi2: num(s.乙 + NUDGE, 4),
  }
}

type Texts = ReturnType<typeof texts>

/** A number squared as written: 1², (−1.5)². */
const sq = (v: string) => (v.startsWith("−") ? `(${v})²` : `${v}²`)
/** The same for TeX. */
const sqTex = (v: string) => (v.startsWith("−") ? `(${tex(v)})^2` : `${tex(v)}^2`)

/** A number that is bold when it differs from what the last move showed. */
function N({ q, text, was, className }: { q?: string; text: string; was?: string; className?: string }) {
  const changed = was !== undefined && was !== text
  const body = <span className={cn("tabular", changed && "font-semibold text-foreground", className)}>{text}</span>
  return q ? <Q q={q}>{body}</Q> : body
}

// ---------- the picture ----------

const PW = 300

/** Steps 0–3: the three layers, each a curve with the point it receives and (from step 1) its tangent. */
function LayersPicture({ step, s, x }: { step: number; s: Shown; x: Texts }) {
  const { L, P } = s
  const showSlopes = step >= 1
  const jaOn = step !== 3
  const yiOn = step !== 2
  // layer 1: y = u², once for each knob, side by side
  const H1 = 140
  const HALF = PW / 2
  const g1 = graphScales(HALF, H1, [24, 6, 22, 20], [-2.3, 2.3], [0, 4.9])
  // layer 3: y = √q, q from 0 to 14
  const H3 = 128
  const g3 = graphScales(PW, H3, [30, 8, 22, 18], [0, 14], [0, 4])
  const Y2 = H1 + 6
  const H2 = 62
  const Y3 = Y2 + H2
  const H = Y3 + H3 + (step === 2 || step === 3 ? 28 : 4)
  const dimJa = jaOn ? 1 : 0.25
  const dimYi = yiOn ? 1 : 0.25
  const square = (which: "ja" | "yi") => {
    const u = which === "ja" ? s.甲 : s.乙
    const v = which === "ja" ? L.s : L.t
    const k = which === "ja" ? P.平方甲 : P.平方乙
    const color = which === "ja" ? JIA_C : YI_C
    const dim = which === "ja" ? dimJa : dimYi
    const px = g1.sx(u)
    const py = g1.sy(v)
    // the label on the side with room: toward the middle across, above the point when it sits low
    const right = px < HALF * 0.55
    const up = py > (g1.box.top + g1.box.bottom) / 2
    const lx = px + (right ? 8 : -8)
    const ly = py + (up ? -10 : 18)
    return (
      <g key={which} transform={`translate(${which === "ja" ? 0 : HALF} 0)`} opacity={dim}>
        <text x={g1.box.left} y={13} fontSize={12} fontWeight={600} fill={color}>
          第一层：{which === "ja" ? "甲" : "乙"}的平方
        </text>
        <rect x={g1.box.left} y={g1.box.top} width={g1.box.right - g1.box.left} height={g1.box.bottom - g1.box.top} fill="none" stroke="var(--border)" />
        <line x1={g1.sx(0)} x2={g1.sx(0)} y1={g1.box.top} y2={g1.box.bottom} stroke="var(--border)" />
        {[-2, 0, 2].map((t) => (
          <text key={t} x={g1.sx(t)} y={g1.box.bottom + 14} textAnchor="middle" fontSize={12} fill="var(--faint-foreground)" className="tabular">
            {num(t)}
          </text>
        ))}
        <path d={curvePath((w) => w * w, -2.3, 2.3, g1.sx, g1.sy, g1.box)} fill="none" stroke="var(--muted-foreground)" strokeWidth={1.5} />
        {showSlopes && <path data-q="slope" d={tangentPath(g1.sx, g1.sy, g1.box, u, v, k, 0.9)} stroke={SLOPE_C} strokeWidth={2} />}
        <circle data-q={which} cx={px} cy={py} r={5} fill={color} />
        <text data-q={showSlopes ? "slope" : "mid"} x={lx} y={ly} textAnchor={right ? "start" : "end"} fontSize={12} fill={showSlopes ? SLOPE_C : color} className="tabular">
          {showSlopes ? `斜率 ${which === "ja" ? x.k甲 : x.k乙}` : `${which === "ja" ? "s" : "t"} = ${which === "ja" ? x.s : x.t}`}
        </text>
      </g>
    )
  }
  return (
    <svg viewBox={`0 0 ${PW} ${H}`} className="block h-auto w-full max-w-md" role="img" aria-label={pictureLabel(step, x)}>
      {/* ── layer 1 ── */}
      {square("ja")}
      {square("yi")}

      {/* ── layer 2 ── */}
      <text x={4} y={Y2 + 13} fontSize={12} fontWeight={600} fill="var(--foreground)">
        第二层：加起来
      </text>
      <text data-q="mid" x={PW / 2} y={Y2 + 36} textAnchor="middle" fontSize={13} fill="var(--foreground)" className="tabular">
        q = 1 + <tspan fill={JIA_C}>{x.s}</tspan> + 2 × <tspan fill={YI_C}>{x.t}</tspan> = {x.q}
      </text>
      {showSlopes && (
        <text data-q="slope" x={PW / 2} y={Y2 + 54} textAnchor="middle" fontSize={12} fill={SLOPE_C} className="tabular">
          <tspan opacity={dimJa}>对 s 的斜率 {x.kS}</tspan>
          <tspan dx={14} opacity={dimYi}>
            对 t 的斜率 {x.kT}
          </tspan>
        </text>
      )}

      {/* ── layer 3 ── */}
      <g transform={`translate(0 ${Y3})`}>
        <text x={4} y={13} fontSize={12} fontWeight={600} fill="var(--foreground)">
          第三层：开根号
        </text>
        <rect x={g3.box.left} y={g3.box.top} width={g3.box.right - g3.box.left} height={g3.box.bottom - g3.box.top} fill="none" stroke="var(--border)" />
        {[0, 4, 8, 12].map((v) => (
          <text key={v} x={g3.sx(v)} y={g3.box.bottom + 13} textAnchor="middle" fontSize={12} fill="var(--faint-foreground)" className="tabular">
            {v}
          </text>
        ))}
        <path d={curvePath((q) => Math.sqrt(Math.max(0, q)), 0, 14, g3.sx, g3.sy, g3.box, 160)} fill="none" stroke="var(--muted-foreground)" strokeWidth={1.5} />
        {showSlopes && <path data-q="slope" d={tangentPath(g3.sx, g3.sy, g3.box, L.q, L.f, P.开根号, 4)} stroke={SLOPE_C} strokeWidth={2} />}
        <circle data-q="f" cx={g3.sx(L.q)} cy={g3.sy(L.f)} r={5} fill={F_C} />
        <text data-q={showSlopes ? "slope" : "f"} x={g3.sx(L.q) + (L.q > 9 ? -10 : 10)} y={g3.sy(L.f) + 18} textAnchor={L.q > 9 ? "end" : "start"} fontSize={12} fill={showSlopes ? SLOPE_C : F_C} className="tabular">
          {showSlopes ? `收到 ${x.q}，斜率 ${x.kRoot}` : `√${x.q} ${x.eqF} ${x.f}`}
        </text>
      </g>
      {(step === 2 || step === 3) && (
        <text data-q={step === 2 ? "dja" : "dyi"} x={PW / 2} y={H - 8} textAnchor="middle" fontSize={13} fontWeight={600} fill={GRAD_C} className="tabular">
          {step === 2 ? `甲的偏导 = ${x.k甲} × ${x.kS} × ${x.kRoot} ${x.eq甲} ${x.d甲}` : `乙的偏导 = ${x.k乙} × ${x.kT} × ${x.kRoot} ${x.eq乙} ${x.d乙}`}
        </text>
      )}
    </svg>
  )
}

const MAP: PlaneFrame = { x: [-3.6, 3.6], y: [-3.6, 3.6], unit: 39, pad: 6 }

/** Step 4: the gradient on the contour map, its two partials as the legs. */
function GradientPicture({ s, x }: { s: Shown; x: Texts }) {
  const p = planeOf(MAP)
  const { P } = s
  const X = p.sx(s.甲)
  const Y = p.sy(s.乙)
  // the frame reaches far enough that the true gradient (never longer than √2 here) always fits: no cut, no change of direction
  const tx = p.sx(s.甲 + P.d甲)
  const ty = p.sy(s.乙 + P.d乙)
  return (
    <svg viewBox={`0 0 ${p.W} ${p.H}`} className="block h-auto w-full max-w-md" role="img" aria-label={`等高线图上，(${x.ja}, ${x.yi}) 处的梯度 (${x.d甲}, ${x.d乙})`}>
      <Grid f={MAP} p={p} />
      <Contours f={MAP} p={p} strong={valueAt(s.甲, s.乙)} />
      {/* the legs: 甲's partial across, 乙's partial up */}
      <line data-q="dja" x1={X} y1={Y} x2={tx} y2={Y} stroke={JIA_C} strokeWidth={2} strokeDasharray="4 3" />
      <line data-q="dyi" x1={tx} y1={Y} x2={tx} y2={ty} stroke={YI_C} strokeWidth={2} strokeDasharray="4 3" />
      <Arrow x1={X} y1={Y} x2={tx} y2={ty} color={GRAD_C} width={3} head={12} />
      <circle cx={X} cy={Y} r={4.5} fill="var(--foreground)" />
      <text data-q="dja" x={(X + tx) / 2} y={Y + (ty <= Y ? 16 : -8)} textAnchor="middle" fontSize={12} fill={JIA_C} className="tabular">
        {x.d甲}
      </text>
      <text data-q="dyi" x={tx + (tx >= X ? 6 : -6)} y={(Y + ty) / 2 + 4} textAnchor={tx >= X ? "start" : "end"} fontSize={12} fill={YI_C} className="tabular">
        {x.d乙}
      </text>
      <text x={p.sx(0) + 6} y={p.sy(0) + 16} fontSize={12} fill="var(--muted-foreground)">
        谷底
      </text>
      <path d={`M${p.sx(0) - 4} ${p.sy(0) - 4}L${p.sx(0) + 4} ${p.sy(0) + 4}M${p.sx(0) - 4} ${p.sy(0) + 4}L${p.sx(0) + 4} ${p.sy(0) - 4}`} stroke="var(--foreground)" strokeWidth={1.25} />
    </svg>
  )
}

/** Step 5: the two cuts (only 甲 moves, only 乙 moves) with their tangents. */
function NudgePicture({ s, x }: { s: Shown; x: Texts }) {
  const W = 146
  const H = 170
  const half = 1.5
  const cut = (which: "ja" | "yi") => {
    const at = which === "ja" ? s.甲 : s.乙
    const f0 = s.L.f
    const g = graphScales(W, H, [26, 6, 22, 30], [at - half, at + half], [f0 - half, f0 + half])
    const fn = (v: number) => (which === "ja" ? valueAt(v, s.乙) : valueAt(s.甲, v))
    const k = which === "ja" ? s.P.d甲 : s.P.d乙
    const color = which === "ja" ? JIA_C : YI_C
    return (
      <svg key={which} viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`${which === "ja" ? "只拧甲" : "只拧乙"}切出来的曲线，在这一点的斜率 ${which === "ja" ? x.d甲 : x.d乙}`}>
        <text x={2} y={13} fontSize={12} fontWeight={600} fill={color}>
          {which === "ja" ? "只拧甲" : "只拧乙"}
        </text>
        <rect x={g.box.left} y={g.box.top} width={g.box.right - g.box.left} height={g.box.bottom - g.box.top} fill="none" stroke="var(--border)" />
        <path d={curvePath(fn, at - half, at + half, g.sx, g.sy, g.box)} fill="none" stroke={F_C} strokeWidth={1.75} />
        <path data-q={which === "ja" ? "dja" : "dyi"} d={tangentPath(g.sx, g.sy, g.box, at, f0, k, 1)} stroke={GRAD_C} strokeWidth={2} />
        <circle data-q="nudge" cx={g.sx(at)} cy={g.sy(f0)} r={4} fill={NUDGE_C} />
        <text x={g.sx(at)} y={g.box.bottom + 13} textAnchor="middle" fontSize={12} fill="var(--faint-foreground)" className="tabular">
          {which === "ja" ? `甲 = ${x.ja}` : `乙 = ${x.yi}`}
        </text>
        <text data-q="nudge" x={W / 2} y={H - 2} textAnchor="middle" fontSize={12} fill={NUDGE_C} className="tabular">
          测出来 {which === "ja" ? x.量甲 : x.量乙}
        </text>
      </svg>
    )
  }
  return <div className="grid max-w-md grid-cols-2 gap-2">{[cut("ja"), cut("yi")]}</div>
}

function Picture({ step, s }: { step: number; s: Shown }) {
  const x = texts(s)
  if (step <= 3) return <LayersPicture step={step} s={s} x={x} />
  if (step === 4) return <GradientPicture s={s} x={x} />
  return <NudgePicture s={s} x={x} />
}

function pictureLabel(step: number, x: Texts): string {
  const base = `三层：甲 ${x.ja}、乙 ${x.yi} 平方得 ${x.s}、${x.t}；加起来 q = ${x.q}；开根号 f = ${x.f}`
  if (step === 0) return base
  const slopes = `；斜率：甲那里 ${x.k甲}，乙那里 ${x.k乙}，加起来 ${x.kS} 和 ${x.kT}，开根号 ${x.kRoot}`
  if (step === 2) return `${base}${slopes}；甲的偏导 ${x.d甲}`
  if (step === 3) return `${base}${slopes}；乙的偏导 ${x.d乙}`
  return `${base}${slopes}`
}

// ---------- the numbers ----------

function Numbers({ step, s, was }: { step: number; s: Shown; was: Shown | null }) {
  const x = texts(s)
  const w = was ? texts(was) : null
  const th = (cols: string[]) => (
    <thead className="text-caption text-faint-foreground">
      <tr>
        {cols.map((c, i) => (
          <th key={c} className={cn("py-1 font-normal", i === 0 ? "text-left" : "text-right")}>
            {c}
          </th>
        ))}
      </tr>
    </thead>
  )
  const knobs = (
    <p className="m-0">
      旋钮甲 = <N q="ja" text={x.ja} was={w?.ja} />，旋钮乙 = <N q="yi" text={x.yi} was={w?.yi} />
    </p>
  )
  return (
    <div className="flex flex-col gap-2 text-small">
      {knobs}
      {step === 0 && (
        <table className="tabular w-full text-right">
          {th(["层", "算式", "得数"])}
          <tbody>
            <tr className="border-t">
              <td className="py-1 text-left text-muted-foreground">平方</td>
              <td>
                s = 甲² = <N q="ja" text={sq(x.ja)} was={w ? sq(w.ja) : undefined} />
              </td>
              <td>
                <N q="mid" text={x.s} was={w?.s} />
              </td>
            </tr>
            <tr className="border-t">
              <td className="py-1 text-left text-muted-foreground">平方</td>
              <td>
                t = 乙² = <N q="yi" text={sq(x.yi)} was={w ? sq(w.yi) : undefined} />
              </td>
              <td>
                <N q="mid" text={x.t} was={w?.t} />
              </td>
            </tr>
            <tr className="border-t">
              <td className="py-1 text-left text-muted-foreground">加起来</td>
              <td>
                q = 1 + <N text={x.s} was={w?.s} /> + 2 × <N text={x.t} was={w?.t} />
              </td>
              <td>
                <N q="mid" text={x.q} was={w?.q} />
              </td>
            </tr>
            <tr className="border-t">
              <td className="py-1 text-left text-muted-foreground">开根号</td>
              <td>
                f = √<N text={x.q} was={w?.q} />
              </td>
              <td>
                <N q="f" text={x.f} was={w?.f} />
              </td>
            </tr>
          </tbody>
        </table>
      )}
      {step === 1 && (
        <table className="tabular w-full text-right">
          {th(["层", "收到的数", "斜率"])}
          <tbody>
            <tr className="border-t">
              <td className="py-1 text-left text-muted-foreground">平方</td>
              <td>
                甲 = <N q="ja" text={x.ja} was={w?.ja} />
              </td>
              <td>
                2 × {x.ja} = <N q="slope" text={x.k甲} was={w?.k甲} />
              </td>
            </tr>
            <tr className="border-t">
              <td className="py-1 text-left text-muted-foreground">平方</td>
              <td>
                乙 = <N q="yi" text={x.yi} was={w?.yi} />
              </td>
              <td>
                2 × {x.yi} = <N q="slope" text={x.k乙} was={w?.k乙} />
              </td>
            </tr>
            <tr className="border-t">
              <td className="py-1 text-left text-muted-foreground">加起来</td>
              <td>s 和 t</td>
              <td>
                对 s：<N q="slope" text={x.kS} />，对 t：<N q="slope" text={x.kT} />
              </td>
            </tr>
            <tr className="border-t">
              <td className="py-1 text-left text-muted-foreground">开根号</td>
              <td>
                q = <N q="mid" text={x.q} was={w?.q} />
              </td>
              <td>
                1 ÷ (2 × √{x.q}) {x.eqRoot} <N q="slope" text={x.kRoot} was={w?.kRoot} />
              </td>
            </tr>
          </tbody>
        </table>
      )}
      {step === 2 && (
        <p className="m-0">
          甲的偏导 = <N q="slope" text={x.k甲} was={w?.k甲} /> × <N q="slope" text={x.kS} /> × <N q="slope" text={x.kRoot} was={w?.kRoot} /> {x.eq甲} <N q="dja" text={x.d甲} was={w?.d甲} className="font-medium" />
        </p>
      )}
      {step === 3 && (
        <p className="m-0">
          乙的偏导 = <N q="slope" text={x.k乙} was={w?.k乙} /> × <N q="slope" text={x.kT} /> × <N q="slope" text={x.kRoot} was={w?.kRoot} /> {x.eq乙} <N q="dyi" text={x.d乙} was={w?.d乙} className="font-medium" />
        </p>
      )}
      {step === 4 && (
        <>
          <p className="m-0">
            梯度 {x.eqGrad} (<N q="dja" text={x.d甲} was={w?.d甲} />, <N q="dyi" text={x.d乙} was={w?.d乙} />)
          </p>
          <p className="m-0">
            梯度的长度 = √({sq(x.d甲)} + {sq(x.d乙)}) ≈ <N text={x.gradLen} was={w?.gradLen} />
          </p>
          {s.P.d甲 === 0 && s.P.d乙 === 0 && <p className="m-0 text-caption text-muted-foreground">站在谷底：两个偏导都是 0，梯度是零向量。</p>}
        </>
      )}
      {step === 5 && (
        <table className="tabular w-full text-right">
          {th(["拧哪个", "拧之后的 f", `变了 ÷ ${NUDGE}`, "乘出来的"])}
          <tbody>
            <tr className="border-t">
              <td className="py-1 text-left text-muted-foreground">甲 → {x.ja2}</td>
              <td>
                <N q="f" text={x.f甲} was={w?.f甲} />
              </td>
              <td>
                <N q="nudge" text={x.量甲} was={w?.量甲} />
              </td>
              <td>
                <N q="dja" text={x.d甲} was={w?.d甲} />
              </td>
            </tr>
            <tr className="border-t">
              <td className="py-1 text-left text-muted-foreground">乙 → {x.yi2}</td>
              <td>
                <N q="f" text={x.f乙} was={w?.f乙} />
              </td>
              <td>
                <N q="nudge" text={x.量乙} was={w?.量乙} />
              </td>
              <td>
                <N q="dyi" text={x.d乙} was={w?.d乙} />
              </td>
            </tr>
          </tbody>
        </table>
      )}
      {step === 5 && (
        <p className="m-0 text-caption text-muted-foreground">
          拧之前 f {x.eqF0} {x.f0}（显示十位，是约数；变了 ÷ {NUDGE} 就是照屏幕上的数算的）。从 {NUDGE} 往下适当减小，测出来的会更接近乘出来的；太小，会被舍入误差盖过去。每测一次只得到一个偏导。
        </p>
      )}
    </div>
  )
}

// ---------- the formula ----------

const J = String.raw`\text{甲}`
const Yi = String.raw`\text{乙}`

export function formula(step: number, s: Shown): string {
  const x = texts(s)
  const T = (v: string) => tex(v)
  switch (step) {
    case 0:
      return String.raw`\begin{aligned} \q{mid}{s} &= \q{ja}{${J}}^2 = ${sqTex(x.ja)} = ${T(x.s)},\quad \q{mid}{t} = \q{yi}{${Yi}}^2 = ${sqTex(x.yi)} = ${T(x.t)} \\ \q{mid}{q} &= 1 + s + 2t = ${T(x.q)} \\ \q{f}{f} &= \sqrt{q} ${x.eqF === "=" ? "=" : String.raw`\approx`} ${T(x.f)} \end{aligned}`
    case 1:
      return String.raw`\begin{aligned} \frac{ds}{d${J}} &= 2\,${J} = \q{slope}{${T(x.k甲)}},\qquad \frac{dt}{d${Yi}} = 2\,${Yi} = \q{slope}{${T(x.k乙)}} \\ \frac{\partial q}{\partial s} &= \q{slope}{1},\qquad \frac{\partial q}{\partial t} = \q{slope}{2} \\ \frac{df}{dq} &= \frac{1}{2\sqrt{q}} = \frac{1}{2\sqrt{${T(x.q)}}} ${x.eqRoot === "=" ? "=" : String.raw`\approx`} \q{slope}{${T(x.kRoot)}} \end{aligned}`
    case 2:
      return String.raw`\begin{aligned} \q{dja}{\frac{\partial f}{\partial ${J}}} &= \frac{ds}{d${J}}\cdot\frac{\partial q}{\partial s}\cdot\frac{df}{dq} \\ &= \q{slope}{${T(x.k甲)}} \times \q{slope}{${T(x.kS)}} \times \q{slope}{${T(x.kRoot)}} ${x.eq甲 === "=" ? "=" : String.raw`\approx`} \q{dja}{${T(x.d甲)}} \end{aligned}`
    case 3:
      return String.raw`\begin{aligned} \q{dyi}{\frac{\partial f}{\partial ${Yi}}} &= \frac{dt}{d${Yi}}\cdot\frac{\partial q}{\partial t}\cdot\frac{df}{dq} \\ &= \q{slope}{${T(x.k乙)}} \times \q{slope}{${T(x.kT)}} \times \q{slope}{${T(x.kRoot)}} ${x.eq乙 === "=" ? "=" : String.raw`\approx`} \q{dyi}{${T(x.d乙)}} \end{aligned}`
    case 4:
      return String.raw`\begin{aligned} \nabla f &= \Big(\q{dja}{\frac{\partial f}{\partial ${J}}},\ \q{dyi}{\frac{\partial f}{\partial ${Yi}}}\Big) ${x.eqGrad === "=" ? "=" : String.raw`\approx`} (\q{dja}{${T(x.d甲)}},\ \q{dyi}{${T(x.d乙)}}) \\ \lVert \nabla f \rVert &= \sqrt{${sqTex(x.d甲)} + ${sqTex(x.d乙)}} \approx ${T(x.gradLen)} \end{aligned}`
    default:
      return String.raw`\begin{aligned} \frac{f(${J} + \q{nudge}{h},\ ${Yi}) - f(${J},\ ${Yi})}{\q{nudge}{h}} &\approx \frac{${T(x.f甲)} - ${T(x.f0)}}{${NUDGE}} \approx \q{nudge}{${T(x.量甲)}} \\ \frac{f(${J},\ ${Yi} + \q{nudge}{h}) - f(${J},\ ${Yi})}{\q{nudge}{h}} &\approx \frac{${T(x.f乙)} - ${T(x.f0)}}{${NUDGE}} \approx \q{nudge}{${T(x.量乙)}} \end{aligned}`
  }
}

// ---------- the frame ----------

export function ChainStepThrough() {
  const [k, setK] = React.useState<{ 甲: number; 乙: number }>({ ...START })
  const shown = React.useMemo(() => compute(k.甲, k.乙), [k.甲, k.乙])
  // what the last move showed, to set the numbers that changed in bold
  const [hist, setHist] = React.useState<{ cur: Shown; prev: Shown | null }>({ cur: shown, prev: null })
  if (hist.cur !== shown) setHist({ cur: shown, prev: hist.cur })
  const was = hist.prev

  return (
    <Lab
      title={LAB_TITLE}
      hint="一步步按。任何一步都可以拖甲、乙；在「数字」栏里，加粗的数是刚才那一下变了的。"
      onReset={() => {
        setK({ ...START })
        setHist({ cur: compute(START.甲, START.乙), prev: null })
      }}
      actions={
        <Source
          kind="live"
          detail="函数 f(甲, 乙) = √(1 + 甲² + 2乙²) 是为这节课选的。四栏的数字都出自同一次计算（chain.ts 的 layers、partials、nudge），代码栏就是它跑的那几行。显示到三位小数（核对那一步多几位），计算用的是完整精度；四舍五入以后乘不准时用「≈」。"
        />
      }
    >
      <LabControls columns={2}>
        <SliderField label="旋钮甲" value={k.甲} onChange={(v) => setK((c) => ({ ...c, 甲: snapKnob(v) }))} min={-KNOB_RANGE} max={KNOB_RANGE} step={KNOB_STEP} format={(v) => num(v)} color={JIA_C} />
        <SliderField label="旋钮乙" value={k.乙} onChange={(v) => setK((c) => ({ ...c, 乙: snapKnob(v) }))} min={-KNOB_RANGE} max={KNOB_RANGE} step={KNOB_STEP} format={(v) => num(v)} color={YI_C} />
      </LabControls>
      <StepThrough
        steps={STEPS}
        quantities={QUANTITIES}
        label="一层一层乘出偏导的单步推演"
        views={{
          picture: (step) => <Picture step={step} s={shown} />,
          numbers: (step) => <Numbers step={step} s={shown} was={was} />,
          formula: (step) => <MarkedTex block>{formula(step, shown)}</MarkedTex>,
          code: (step) => <CodeExcerpt source={chainSource} region={CODE[step].region} file="src/widgets/math/chain.ts" highlight={CODE[step].highlight} marks={CODE[step].marks} />,
        }}
      />
    </Lab>
  )
}
