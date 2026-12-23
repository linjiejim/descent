import * as React from "react"
import { fixed, trace } from "@/lab"
import { FILM_EXAMPLE, LR, PARAMS, PARAM_COUNT, forkShares, nudgePasses, runBackprop, type ParamId } from "@/widgets/training/backprop"
import { paramName } from "@/widgets/training/BackpropNet"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 反向传播, 3 min 36 s (draft timing, no voice yet), six chapters. One picture carries the whole film: the lesson's
 * own network (backprop.ts, the same 13 parameters as the experiments), drawn upright on the left half, input at
 * the bottom and the loss at the top, so "the partial that comes down from above" is literally from above. The film
 * runs it on its own input, −1.2, where every hidden neuron is open (the experiments use another input, on which
 * one neuron is shut: that is the predict question, so the film never shows a shut neuron). The right half says
 * in words and arithmetic what the network is doing.
 *
 * 1 该怪哪个参数
 *   the network draws itself bottom to top (小网络 / 中间两层 / 一个预测) → −1.2 goes in, a teal wave carries the
 *   values up, ŷ 0.23 lands, 答案 1 beside the loss, 损失 0.59 (the arithmetic on the right) → the eight edges
 *   flash (权重), the five bias stubs grow (偏置): 13 个参数 → a knob on a₁ turns a little (拧大一点点), the loss
 *   ticks: Term 偏导 → 一个一个去拧: the 13 parameters flash one after another, each with a wave up the network,
 *   the counter on the right runs to 14 遍 → 100 万个参数: 1,000,001 遍.
 * 2 从损失往回推            carried by the network, which stays; the counter gives way to the Term
 *   Term 反向传播 → a teal wave up again (前向, values pulse: 记下) → an amber arrow appears beside the teal one and a
 *   wave runs down (往回推) → the exit: ŷ and the loss ring, 2 × (0.23 − 1) ≈ −1.54 lands beside ŷ → one step back:
 *   the edge g₂ → ŷ lights, −1.54 × 0.39 ≈ −0.60 lands beside g₂ (上面传下来的偏导 × 这一步自己的斜率) → Term 链式法则;
 *   g₁'s 1.20 lands too.
 * 3 偏导怎么分下去          carried by g₂: its pill grows out of the network into a close-up on the right
 *   ReLU box over Σ box, a small ReLU graph with the dot on the slope-1 side (斜率是一), −0.60 passes through →
 *   the Σ box sends three ways: the two weights into it (−0.60 × 0.17, −0.60 × 1.06), its bias (−0.60), and down
 *   to h₁, h₂ (−0.60 × 0.86, −0.60 × 1.40); the same edges light on the network as each row lands.
 * 4 分叉相加，一遍算完      carried by the network; the close-up shrinks back into g₂
 *   h₁ rings, its two edges up light (连着上面两个), a wiggle goes up both → two amber dots come down them carrying
 *   0.36 and −0.52, they meet at h₁: 0.36 + (−0.52) = −0.16 → a wave down fills every partial (接着用) → two rows on
 *   the right: one by one, 14 forward passes; backprop, one forward and one backward → the 13 partials as a list
 *   (全有了) → 理论分析: 一般 2–3 倍.
 * 5 算偏导和改参数          carried by the network; the list gives way to the rule
 *   参数 ← 参数 − 学习率 × 偏导 → the edges flash green (走一步), a teal wave up, the loss goes 0.59 → 0.0076 → the
 *   network dims; the word 反向传播 with its two scopes, the 1986 paper → a vertical timeline grows down from 1986's
 *   card: 1970, 1974, 1985 → 谁算发明者：说法不一.
 * 6 接下来动手做什么        fade (chapter change): the closing card names the two experiments by their page titles
 *   and what to watch; Term 梯度检验.
 *
 * Every number on screen comes from runBackprop(FILM_EXAMPLE) (src/widgets/training/backprop.ts); film.test.ts checks
 * the ones the narration says, and that the film's example has no shut neuron. Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the experiments' ───────────────────────────────────────────────
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const FG = "var(--foreground)"
const BORDER = "var(--border)"
const BG = "var(--background)"
const DATA = trace.data
const VALUE = trace.second
const LOSS = trace.loss
const GRAD = trace.fourth // a partial at a number
const PGRAD = trace.third // a parameter's partial
const PARAM = trace.weights
const NEXT = trace.good

// ── the model: everything below is computed, nothing typed in ───────────────
const RUN = runBackprop(FILM_EXAMPLE)
const F = RUN.forward
const G = RUN.grads
const P = RUN.params
const AFTER = RUN.after
const FORK1 = forkShares(RUN, 1)
const FORK2 = forkShares(RUN, 2)
/** Two decimals with a real minus: what the film shows. */
const n2 = (v: number) => fixed(v, 2)
const plain = (v: number) => (Number.isInteger(v) ? String(v) : String(v)).replace("-", "−")

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  x: plain(F.x),
  y: plain(F.y),
  yhat: n2(F.yhat),
  loss: n2(F.loss),
  lossCheck: n2((Number(n2(F.yhat)) - F.y) ** 2),
  params: PARAM_COUNT,
  passes: nudgePasses(PARAM_COUNT),
  million: nudgePasses(1_000_000).toLocaleString("en-US"),
  exit: n2(G.yhat),
  w2: n2(P.w2),
  w1: n2(P.w1),
  g2: n2(G.out.g2),
  g1: n2(G.out.g1),
  closeUp: {
    z: n2(G.z.g2),
    zg2: n2(F.z.g2),
    h1: n2(F.out.h1),
    h2: n2(F.out.h2),
    v21: n2(G.params.v21),
    v22: n2(G.params.v22),
    d2: n2(G.params.d2),
    toH1: n2(FORK1.fromG2),
    toH2: n2(FORK2.fromG2),
    pv21: n2(P.v21),
    pv22: n2(P.v22),
  },
  fork: { fromG1: n2(FORK1.fromG1), fromG2: n2(FORK1.fromG2), sum: n2(FORK1.sum), v11: n2(P.v11) },
  partials: PARAMS.map((p) => ({ id: p.id, v: n2(G.params[p.id]) })),
  lr: String(LR),
  lossAfter: fixed(AFTER.loss, 4),
  zR: Object.fromEntries((["h1", "h2", "g1", "g2"] as const).map((n) => [n, F.z[n]])) as Record<"h1" | "h2" | "g1" | "g2", number>,
}

// ── the network on the stage ─────────────────────────────────────────────────
type Node = "L" | "y" | "g1" | "g2" | "h1" | "h2" | "x"
const NODE: Record<Node, [number, number]> = { L: [30, 8.2], y: [30, 16.5], g1: [12, 28], g2: [48, 28], h1: [12, 39.5], h2: [48, 39.5], x: [30, 50.2] }
/** Neuron pills carry two lines (the value, and the partial once known); the loss and the input one. */
const PW = 14
const PH = 7.4
const PH1 = 4.6
const ph = (n: Node) => (n === "L" || n === "x" ? PH1 : PH)
const SUB: Record<Node, string> = { L: "L", y: "ŷ", g1: "g₁", g2: "g₂", h1: "h₁", h2: "h₂", x: "x" }
const EDGES: { from: Node; to: Node; id?: ParamId }[] = [
  { from: "x", to: "h1", id: "a1" },
  { from: "x", to: "h2", id: "a2" },
  { from: "h1", to: "g1", id: "v11" },
  { from: "h1", to: "g2", id: "v21" },
  { from: "h2", to: "g1", id: "v12" },
  { from: "h2", to: "g2", id: "v22" },
  { from: "g1", to: "y", id: "w1" },
  { from: "g2", to: "y", id: "w2" },
  { from: "y", to: "L" },
]
const BIAS_OF: Partial<Record<Node, ParamId>> = { h1: "c1", h2: "c2", g1: "d1", g2: "d2", y: "e" }
/** Where a parameter sits on the stage: the middle of its edge, or the end of its bias stub. */
function paramAt(id: ParamId): [number, number] {
  const e = EDGES.find((q) => q.id === id)
  if (e) {
    const [x1, y1] = edgeEnds(e)[0]
    const [x2, y2] = edgeEnds(e)[1]
    return [(x1 + x2) / 2, (y1 + y2) / 2]
  }
  const node = (Object.keys(BIAS_OF) as Node[]).find((n) => BIAS_OF[n] === id)!
  return stubEnd(node)
}
function edgeEnds(e: { from: Node; to: Node }): [[number, number], [number, number]] {
  const [x1, y1] = NODE[e.from]
  const [x2, y2] = NODE[e.to]
  return [
    [x1, y1 - ph(e.from) / 2],
    [x2, y2 + ph(e.to) / 2],
  ]
}
const leftSide = (n: Node) => NODE[n][0] < 30
/** A bias stub leaves its pill at the lower outer corner. */
function stubEnd(n: Node): [number, number] {
  const [x, y] = NODE[n]
  const s = leftSide(n) || n === "y" ? -1 : 1
  return [x + s * (PW / 2 + 1.4), y + PH / 2 + 1.2]
}
function stubStart(n: Node): [number, number] {
  const [x, y] = NODE[n]
  const s = leftSide(n) || n === "y" ? -1 : 1
  return [x + s * (PW / 2 - 0.6), y + PH / 2]
}

const LAYER: Record<Node, number> = { x: 0, h1: 1, h2: 1, g1: 2, g2: 2, y: 3, L: 4 }

// ── time helpers ─────────────────────────────────────────────────────────────
type Beats = StageProps["b"]
/** Shown from `a` until `z`, fading in and out. */
const during = (t: number, a: number, z: number, fin = 0.4, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
/** 0 → 1 over `dur` from `at`, eased; a cut in reduced motion. */
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
/** A wave running up (dir 1) or down (dir −1) the network: how far it has got, in layers 0…4. */
const wave = (t: number, at: number, dur: number, dir: 1 | -1) => {
  const p = clamp01((t - at) / dur) * 4
  return dir === 1 ? p : 4 - p
}

/** The first time the forward values are on (they come up with the first wave). */
function valueOn(t: number, b: Beats, n: Node) {
  if (n === "x") return enter(t, b.inX, 0.4)
  if (n === "L") return enter(t, b.lossIs, 0.4)
  if (n === "y") return enter(t, b.got - 0.1, 0.4)
  return enter(t, b.inX + 0.5 + LAYER[n] * 0.9, 0.4)
}
/** After the step, a teal wave carries the new values up. */
const afterAt = (b: Beats, n: Node) => (n === "L" ? b.under01 - 0.3 : b.again2 + LAYER[n] * 0.35)
const valueText = (t: number, b: Beats, n: Node) => {
  const after = t >= afterAt(b, n)
  const fw = after ? AFTER : F
  if (n === "x") return plain(fw.x)
  // between the step and the new forward pass reaching the loss, the old 0.59 would sit next to the new ŷ: leave it empty
  if (n === "L") return after ? fixed(fw.loss, 4) : t >= b.again2 ? "—" : n2(fw.loss)
  if (n === "y") return n2(fw.yhat)
  return n2(fw.out[n])
}

/** The partial written beside a number, and from when to when. */
const PARTIALS: { n: Node; v: number; at: (b: Beats) => number }[] = [
  { n: "y", v: G.yhat, at: (b) => b.m154 },
  { n: "g2", v: G.out.g2, at: (b) => b.below },
  { n: "g1", v: G.out.g1, at: (b) => b.chainW + 0.6 },
  { n: "h1", v: G.out.h1, at: (b) => b.m16 },
  { n: "h2", v: G.out.h2, at: (b) => b.done + 0.5 },
]

// ── the stage ────────────────────────────────────────────────────────────────
function Stage({ t, b, still }: StageProps) {
  return (
    <>
      <Network t={t} b={b} still={still} />
      <ChapterOne t={t} b={b} still={still} />
      <ChapterTwo t={t} b={b} still={still} />
      <ChapterThree t={t} b={b} still={still} />
      <ChapterFour t={t} b={b} still={still} />
      <ChapterFive t={t} b={b} still={still} />
      <ChapterSix t={t} b={b} still={still} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

/** How strongly an edge is lit, and in what colour, at t. */
function edgeLight(t: number, b: Beats, id: ParamId | undefined, from: Node, to: Node): { o: number; color: string; w: number } {
  let o = 0
  let color = PARAM
  let w = 0.25
  if (!id) return { o, color, w }
  // 1: every weight flashes when named; a₁ is the knob; then one by one
  o = Math.max(o, pulse(t, b.wts + 0.1 + EDGES.findIndex((e) => e.id === id) * 0.12, 1.1))
  if (id === "a1") o = Math.max(o, during(t, b.nudge - 0.4, b.naive))
  const i = PARAMS.findIndex((p) => p.id === id)
  o = Math.max(o, pulse(t, oneByOneAt(b, i), 0.8))
  // 2: the step from g₂ to ŷ
  if (id === "w2") {
    const s = during(t, b.upstream, b.relu)
    if (s > o) {
      o = s
      color = GRAD
      w = 0.4
    }
  }
  // 3: g₂'s two weights in, and its two ways down
  if (id === "v21" || id === "v22") {
    const s = during(t, b.wGets, b.fork + 0.3)
    if (s > o) {
      o = s
      color = PGRAD
      w = 0.45
    }
  }
  // 4: h₁'s two edges up
  if (from === "h1" && (to === "g1" || to === "g2")) {
    const s = during(t, b.forkW, b.reuse)
    if (s > o) {
      o = s
      color = GRAD
      w = 0.45
    }
  }
  if (id === "a1" || id === "a2") {
    const s = during(t, b.reuseW, b.cost + 0.5)
    if (s > o) {
      o = s
      color = PGRAD
      w = 0.45
    }
  }
  // 5: one step: every parameter moves
  const st = pulse(t, b.stepOnce, 1.2)
  if (st > o) {
    o = st
    color = NEXT
    w = 0.45
  }
  return { o, color, w }
}
/** When parameter i flashes in 「一个一个去拧」. */
const oneByOneAt = (b: Beats, i: number) => b.oneByOne + 0.2 + i * ((b.fourteen - 0.9 - b.oneByOne) / 12)

function Network({ t, b }: StageProps) {
  const shown = enter(t, b.tiny, 0.6)
  // 6: the network goes before the closing card; 5: it dims while the history is told
  const out = 1 - enter(t, b.todo1, 0.6)
  const dim = 1 - 0.75 * enter(t, b.wide + 0.3, 0.8)
  const o = shown * out * dim
  if (o <= 0.002) return null
  // the network draws itself from the bottom up: x, the two hidden layers, the output, the loss
  const grow = (n: Node) => (n === "x" ? enter(t, b.input - 0.4, 0.5) : n === "L" || n === "y" ? enter(t, b.out - 0.3, 0.5) : enter(t, b.mid - 0.2 + (n.startsWith("h") ? 0 : 0.6), 0.5))
  const edgeIn = (e: { from: Node; to: Node }) => Math.min(grow(e.from), grow(e.to))
  const ring = (n: Node) => {
    let r = 0
    if (n === "y") r = Math.max(during(t, b.out, b.out + 1.6), during(t, b.exit, b.local))
    if (n === "L") r = during(t, b.exit, b.twoErr + 0.3)
    if (n === "g2") r = Math.max(during(t, b.below - 0.3, b.chainW), during(t, b.relu - 0.2, b.fork))
    if (n === "h1") r = during(t, b.fork + 0.2, b.reuse)
    if (n === "x") r = during(t, b.input, b.input + 1.4)
    if (n === "h1" || n === "h2" || n === "g1" || n === "g2") r = Math.max(r, during(t, b.mid, b.mid + 2))
    return r
  }
  // waves: up = forward (teal), down = backward (amber)
  const ups = [
    { at: b.inX + 0.3, dur: b.got - b.inX - 0.3 },
    { at: b.fwdRun, dur: 1.6 },
    { at: b.again2, dur: 1.4 },
    ...PARAMS.map((_, i) => ({ at: oneByOneAt(b, i) + 0.05, dur: 0.5 })),
    { at: b.both, dur: 0.9 },
  ]
  const downs = [
    { at: b.layerBack - 0.2, dur: 1.6 },
    { at: b.done - 0.2, dur: 1.4 },
  ]
  const dots: React.ReactNode[] = []
  EDGES.forEach((e, k) => {
    const [[x1, y1], [x2, y2]] = edgeEnds(e)
    for (const u of ups) {
      if (t < u.at || t > u.at + u.dur + 0.2) continue
      // only h₁'s two edges carry the wiggle in chapter 4
      if (u.at === b.both && !(e.from === "h1" && (e.to === "g1" || e.to === "g2"))) continue
      const p = wave(t, u.at, u.dur, 1) - LAYER[e.from]
      if (p > 0 && p < 1) dots.push(<circle key={`u${k}${u.at}`} cx={lerp(x1, x2, p)} cy={lerp(y1, y2, p)} r={0.55} fill={VALUE} />)
    }
    for (const d of downs) {
      if (t < d.at || t > d.at + d.dur + 0.2) continue
      const p = LAYER[e.to] - wave(t, d.at, d.dur, -1)
      if (p > 0 && p < 1) dots.push(<circle key={`d${k}${d.at}`} cx={lerp(x2, x1, p)} cy={lerp(y2, y1, p)} r={0.6} fill={GRAD} />)
    }
  })
  // the values pulse as the forward pass writes them (记下)
  const kept = (n: Node) => pulse(t, b.fwdRun + LAYER[n] * 0.4, 0.7)
  const biasO = enter(t, b.bias, 0.5)
  return (
    <>
      <Svg>
        <g opacity={o}>
          {EDGES.map((e, k) => {
            const [[x1, y1], [x2, y2]] = edgeEnds(e)
            const L = edgeLight(t, b, e.id, e.from, e.to)
            const p = edgeIn(e)
            return (
              <g key={k}>
                <path d={`M${x1} ${y1}L${lerp(x1, x2, p)} ${lerp(y1, y2, p)}`} stroke={e.id ? PARAM : FAINT} strokeOpacity={e.id ? 0.45 : 1} strokeWidth={0.22} />
                {L.o > 0.002 && <path d={`M${x1} ${y1}L${x2} ${y2}`} stroke={L.color} strokeWidth={L.w} opacity={L.o} />}
              </g>
            )
          })}
          {/* bias stubs */}
          {(Object.keys(BIAS_OF) as Node[]).map((n) => {
            const [sx, sy] = stubStart(n)
            const [ex, ey] = stubEnd(n)
            const id = BIAS_OF[n]!
            const i = PARAMS.findIndex((p) => p.id === id)
            const lit = Math.max(pulse(t, oneByOneAt(b, i), 0.8), pulse(t, b.stepOnce, 1.2), n === "g2" ? during(t, b.biasGets, b.fork + 0.3) : 0)
            const color = t > b.stepOnce - 0.2 && t < b.stepOnce + 1.4 ? NEXT : n === "g2" && t > b.biasGets - 0.2 && t < b.fork + 0.8 ? PGRAD : PARAM
            return (
              <g key={n} opacity={biasO}>
                <path d={`M${sx} ${sy}L${ex} ${ey}`} stroke={lit > 0.05 ? color : PARAM} strokeWidth={0.22 + 0.25 * lit} />
                <circle cx={ex} cy={ey} r={0.45 + 0.35 * lit} fill={lit > 0.05 ? color : PARAM} />
              </g>
            )
          })}
          {(Object.keys(NODE) as Node[]).map((n) => {
            const [x, y] = NODE[n]
            const g = grow(n)
            const r = ring(n)
            return (
              <g key={n} opacity={g}>
                <rect x={x - PW / 2} y={y - ph(n) / 2} width={PW} height={ph(n)} rx={1.2} fill={BG} stroke={n === "L" ? LOSS : n === "x" ? DATA : BORDER} strokeWidth={0.22} />
                {r > 0.01 && <rect x={x - PW / 2 - 0.6} y={y - ph(n) / 2 - 0.6} width={PW + 1.2} height={ph(n) + 1.2} rx={1.6} fill="none" stroke={n === "L" ? LOSS : GRAD} strokeWidth={0.35} opacity={r} />}
                {kept(n) > 0.02 && n !== "x" && <rect x={x - PW / 2} y={y - ph(n) / 2} width={PW} height={ph(n)} rx={1.2} fill={VALUE} opacity={0.18 * kept(n)} />}
              </g>
            )
          })}
          {dots}
        </g>
      </Svg>
      {(Object.keys(NODE) as Node[]).map((n) => {
        const [x, y] = NODE[n]
        const vo = valueOn(t, b, n)
        const swap = pulse(t, afterAt(b, n), 0.8)
        const color = n === "L" ? LOSS : n === "x" ? DATA : VALUE
        return (
          <T key={n} x={x} y={ph(n) === PH ? y - 1.5 : y + 0.1} size={2.5} o={o * grow(n)} className="tabular" scale={1 + 0.15 * swap}>
            <span style={{ color: MUTED }}>{SUB[n]}</span>
            <span style={{ color, opacity: vo }}> {valueText(t, b, n)}</span>
          </T>
        )
      })}
      {/* the answer beside the loss */}
      <T x={NODE.L[0] + PW / 2 + 1} y={NODE.L[1]} size={2.5} anchor="start" color={DATA} o={o * enter(t, b.answer, 0.4)}>
        答案 y = {plain(F.y)}
      </T>
      {/* partials under the values, until the step makes them stale */}
      {PARTIALS.map((q) => {
        const at = q.at(b)
        const [x, y] = NODE[q.n]
        const po = enter(t, at, 0.4) * (1 - enter(t, b.stepOnce, 0.5))
        return (
          <T key={q.n} x={x} y={y + 1.9} size={2.4} weight={600} color={GRAD} o={o * po} className="tabular" scale={lerp(1.25, 1, spring(t, at))}>
            ∂ {n2(q.v)}
          </T>
        )
      })}
    </>
  )
}

// ── 1 该怪哪个参数 ───────────────────────────────────────────────────────────
const RX = 78 // the right half's centre; it runs from 58.5 to 98
function ChapterOne({ t, b, still }: StageProps) {
  if (t > b.flip + 1) return null
  // the knob on a₁
  const [kx, ky] = paramAt("a1")
  const turn = move(t, b.nudge, 0.9, still)
  const knobO = during(t, b.nudge - 0.4, b.naive)
  // 一个一个去拧: the counter
  let count = 0
  PARAMS.forEach((_, i) => {
    if (t >= oneByOneAt(b, i)) count = i + 1
  })
  const passes = t < b.oneByOne ? 1 : 1 + count
  const lit = PARAMS.findIndex((_, i) => t >= oneByOneAt(b, i) && t < oneByOneAt(b, i) + 0.5)
  const naiveO = during(t, b.oneByOne - 0.2, b.flip)
  const milO = enter(t, b.mil, 0.4)
  return (
    <>
      <Svg>
        <g opacity={knobO}>
          <path d={`M${kx} ${ky}L${kx - 2.4} ${ky + 2}`} stroke={PARAM} strokeWidth={0.2} strokeDasharray="0.5 0.4" />
          <circle cx={kx - 3.4} cy={ky + 2.8} r={1.5} fill={BG} stroke={PARAM} strokeWidth={0.3} />
          <path d={`M${kx - 3.4} ${ky + 2.8}L${kx - 3.4 + 1.3 * Math.cos(-2.1 + 0.9 * turn)} ${ky + 2.8 + 1.3 * Math.sin(-2.1 + 0.9 * turn)}`} stroke={PARAM} strokeWidth={0.35} />
        </g>
      </Svg>
      <T x={kx - 5.5} y={ky + 2.8} size={2.5} anchor="end" color={PARAM} o={knobO}>
        a₁
      </T>
      {/* the wrong answer, in words and arithmetic */}
      <T x={RX} y={16} size={3} o={during(t, b.got, b.knobs)} className="tabular">
        预测 <span style={{ color: VALUE }}>{FILM_NUMBERS.yhat}</span>，答案 <span style={{ color: DATA }}>{FILM_NUMBERS.y}</span>
      </T>
      <T x={RX} y={23} size={2.8} o={during(t, b.lossIs, b.knobs)} className="tabular">
        损失 = ({FILM_NUMBERS.yhat} − {FILM_NUMBERS.y})² ≈ <span style={{ color: LOSS, fontWeight: 600 }}>{FILM_NUMBERS.loss}</span>
      </T>
      <T x={RX} y={29} size={2.5} color={MUTED} o={during(t, b.lossIs + 0.6, b.knobs)}>
        平方误差
      </T>
      {/* 13 parameters */}
      <T x={RX} y={14} size={4.4} weight={600} o={during(t, b.thirteen, b.ask)} scale={lerp(1.2, 1, spring(t, b.thirteen))}>
        {PARAM_COUNT} 个参数
      </T>
      <T x={RX} y={22} size={2.8} color={PARAM} o={during(t, b.wts, b.ask)}>
        8 条连线，各一个权重
      </T>
      <T x={RX} y={27.5} size={2.8} color={PARAM} o={during(t, b.bias, b.ask)}>
        5 个神经元，各一个偏置
      </T>
      <T x={RX} y={36} size={3} weight={600} o={during(t, b.which, b.ask)}>
        该改哪个？改多少？
      </T>
      {/* the partial */}
      <T x={RX} y={14} size={2.6} o={during(t, b.nudge, b.naive)}>
        别的不动，只把 <span style={{ color: PARAM }}>a₁</span> 拧大一点点
      </T>
      <T x={RX} y={21} size={2.8} o={during(t, b.rate, b.naive)}>
        损失变多快？往哪边变？
      </T>
      <Term x={RX} y={33} word="偏导" gloss="只拧它一点点，损失变多快" o={during(t, b.partialW, b.naive)} scale={lerp(1.15, 1, spring(t, b.partialW))} />
      {/* one by one */}
      <T x={RX} y={13} size={2.8} o={naiveO * (1 - milO)}>
        每拧一个，从头算一遍
      </T>
      <T x={RX} y={22} size={4.4} weight={600} o={naiveO * (1 - milO)} className="tabular">
        算损失 {passes} 遍
      </T>
      <T x={RX} y={28.5} size={2.5} color={lit >= 0 ? PARAM : MUTED} o={naiveO * (1 - milO) * (lit >= 0 ? 1 : 0)}>
        拧 {lit >= 0 ? paramName(PARAMS[lit].id) : ""}
      </T>
      <T x={RX} y={31.4} size={2.2} color={MUTED} o={naiveO * (1 - milO)}>
        （图上是没拧之前的读数）
      </T>
      <T x={RX} y={34.6} size={2.6} color={MUTED} o={during(t, b.fourteen - 1.2, b.mil)} className="tabular">
        {PARAM_COUNT} 个参数 + 原来那 1 遍 = {FILM_NUMBERS.passes} 遍
      </T>
      <T x={RX} y={22} size={3} o={during(t, b.mil, b.flip - 0.6)}>
        100 万个参数
      </T>
      <T x={RX} y={29} size={4.4} weight={600} color={trace.error} o={during(t, b.milPasses, b.flip - 0.6)} className="tabular" scale={lerp(1.25, 1, spring(t, b.milPasses))}>
        {FILM_NUMBERS.million} 遍
      </T>
      <T x={RX} y={36} size={2.6} color={MUTED} o={during(t, b.milPasses + 0.6, b.flip - 0.6)}>
        给全部参数估一次偏导
      </T>
    </>
  )
}

// ── 2 从损失往回推 ───────────────────────────────────────────────────────────
function ChapterTwo({ t, b }: StageProps) {
  if (t < b.flip - 0.5 || t > b.relu + 1) return null
  const lg = during(t, b.fwdWord, b.start)
  return (
    <>
      <Term x={RX} y={12} word="反向传播" gloss="从损失出发，一层层往回算偏导" o={during(t, b.bpWord, b.start)} scale={lerp(1.15, 1, spring(t, b.bpWord))} />
      {/* forward up, backward down */}
      <Svg>
        <g opacity={lg}>
          <path d="M60 33 V26" stroke={VALUE} strokeWidth={0.45} />
          <path d="M58.8 27.6 L60 26 L61.2 27.6" stroke={VALUE} strokeWidth={0.45} fill="none" />
        </g>
        <g opacity={during(t, b.fromLoss, b.start)}>
          <path d="M60 35 V42" stroke={GRAD} strokeWidth={0.45} />
          <path d="M58.8 40.4 L60 42 L61.2 40.4" stroke={GRAD} strokeWidth={0.45} fill="none" />
        </g>
      </Svg>
      <T x={62.5} y={29.5} size={2.6} anchor="start" o={lg}>
        <span style={{ color: VALUE, fontWeight: 600 }}>前向</span>：从输入算到损失
      </T>
      <T x={62.5} y={38.5} size={2.6} anchor="start" o={during(t, b.fromLoss, b.start)}>
        <span style={{ color: GRAD, fontWeight: 600 }}>反向</span>：从损失往回推
      </T>
      <T x={RX} y={45} size={2.5} color={MUTED} o={during(t, b.keep, b.start)}>
        前向时，把反向要用的数留下
      </T>
      {/* the exit */}
      <T x={RX} y={11} size={3} weight={600} o={during(t, b.exit, b.local)}>
        出口
      </T>
      <T x={RX} y={16} size={2.6} o={during(t, b.exit, b.local)}>
        预测大一点点，损失变多快？
      </T>
      <T x={RX} y={22.5} size={2.6} o={during(t, b.twoErr, b.local)} className="tabular">
        斜率 = 2 × (预测 − 答案)
      </T>
      <T x={RX} y={29} size={3.2} o={during(t, b.m154, b.local)} className="tabular">
        = 2 × ({FILM_NUMBERS.yhat} − {FILM_NUMBERS.y}) ≈ <span style={{ color: GRAD, fontWeight: 600 }}>{FILM_NUMBERS.exit}</span>
      </T>
      <T x={RX} y={36} size={2.6} o={during(t, b.neg, b.local)}>
        负的：
      </T>
      <T x={RX} y={40.5} size={2.6} o={during(t, b.neg, b.local)}>
        <span style={{ color: VALUE }}>预测再大一点</span>，<span style={{ color: LOSS }}>损失会变小</span>
      </T>
      {/* one step back: the chain rule */}
      <T x={RX} y={12} size={2.6} color={MUTED} o={during(t, b.two, b.relu)}>
        往回一步：ŷ → g₂
      </T>
      <T x={RX} y={18.5} size={2.8} o={during(t, b.upstream, b.relu)} className="tabular">
        上面传下来的偏导 <span style={{ color: GRAD, fontWeight: 600 }}>{FILM_NUMBERS.exit}</span>
      </T>
      <T x={RX} y={24.5} size={2.6} o={during(t, b.own, b.relu)} className="tabular">
        × 这一步自己的斜率 <span style={{ color: PARAM }}>w₂ = {FILM_NUMBERS.w2}</span>
      </T>
      <T x={RX} y={31.5} size={3.2} o={during(t, b.times, b.relu)} className="tabular">
        {FILM_NUMBERS.exit} × {FILM_NUMBERS.w2} ≈ <span style={{ color: GRAD, fontWeight: 600 }}>{FILM_NUMBERS.g2}</span>
      </T>
      <T x={RX} y={37} size={2.5} color={MUTED} o={during(t, b.below, b.relu)}>
        传到 g₂ 的偏导
      </T>
      <Term x={RX} y={45} word="链式法则" gloss="一步一步，把斜率乘下去" size={3.6} o={during(t, b.chainW, b.relu)} scale={lerp(1.15, 1, spring(t, b.chainW))} />
    </>
  )
}

// ── 3 偏导怎么分下去 ─────────────────────────────────────────────────────────
/** The close-up of g₂ on the right half: its ReLU box over its Σ box, a ReLU graph beside them, three ways below. */
const CU = { x: 71, relu: 10, sum: 20, w: 24, h: 6 }
function ChapterThree({ t, b, still }: StageProps) {
  if (t < b.relu - 0.5 || t > b.fork + 1.2) return null
  // the close-up grows out of g₂'s pill (which stays in the network) and shrinks back into it at the next chapter
  const outP = move(t, b.relu, 0.9, still)
  const backP = move(t, b.fork - 0.2, 0.9, still)
  const k = outP * (1 - backP)
  if (k <= 0.002) return null
  const [gx, gy] = NODE.g2
  const box = (cy: number, from: number) => ({ x: lerp(gx, CU.x, k), y: lerp(from, cy, k), w: lerp(PW, CU.w, k), h: lerp(PH / 2, CU.h, k) })
  const top = box(CU.relu, gy - PH / 4)
  const bot = box(CU.sum, gy + PH / 4)
  const textO = enter(t, b.relu + 0.7, 0.4) * (1 - enter(t, b.fork - 0.3, 0.3))
  // the ReLU graph
  const gr = { x0: 86, x1: 97, y0: 15, y1: 6 }
  const zmax = 2
  const gxOf = (z: number) => lerp(gr.x0, gr.x1, (z + zmax) / (2 * zmax))
  const gyOf = (v: number) => lerp(gr.y0, gr.y1, v / zmax)
  const graphO = during(t, b.slope, b.three + 0.5)
  const C = FILM_NUMBERS.closeUp
  const dotZ = Number(C.zg2)
  // the partial coming down: from above the ReLU box to above the Σ box
  const passX = CU.x - CU.w / 2 - 1.6
  const passY = lerp(CU.relu - 4, CU.sum - 3.6, move(t, b.pass, 1, still))
  const rows: { at: number; y: number; label?: string; name?: string; color?: string; a?: string; aColor?: string; b?: string; r?: string; note?: string }[] = [
    { at: b.wGets, y: 27.5, label: "每条权重：× 从它那条线进来的数" },
    { at: b.wGets + 0.2, y: 31, name: "v₂₁", color: PGRAD, a: C.z, b: C.h1, aColor: VALUE, r: C.v21 },
    { at: b.wGets + 0.9, y: 34.5, name: "v₂₂", color: PGRAD, a: C.z, b: C.h2, aColor: VALUE, r: C.v22 },
    { at: b.biasGets, y: 38.5, name: "偏置 d₂", color: PGRAD, r: C.d2, note: "就是它本身" },
    { at: b.downGets, y: 42.5, label: "往下一层：× 中间那条权重" },
    { at: b.downGets + 0.6, y: 46, name: "给 h₁", color: GRAD, a: C.z, b: C.pv21, aColor: PARAM, r: C.toH1 },
    { at: b.timesW, y: 49.5, name: "给 h₂", color: GRAD, a: C.z, b: C.pv22, aColor: PARAM, r: C.toH2 },
  ]
  const rowsO = 1 - enter(t, b.fork - 0.3, 0.3)
  return (
    <>
      <Svg>
        {/* a leader from g₂ in the network to its close-up */}
        <path d={`M${gx + PW / 2} ${gy}L${top.x - top.w / 2} ${(top.y + bot.y) / 2}`} stroke={GRAD} strokeWidth={0.2} strokeDasharray="0.6 0.5" opacity={k * 0.8} />
        <path d={`M${top.x} ${top.y + top.h / 2}V${bot.y - bot.h / 2}`} stroke={FAINT} strokeWidth={0.22} opacity={k} />
        <rect x={top.x - top.w / 2} y={top.y - top.h / 2} width={top.w} height={top.h} rx={1.2} fill={BG} stroke={during(t, b.act, b.three) > 0.5 ? GRAD : BORDER} strokeWidth={0.28} />
        <rect x={bot.x - bot.w / 2} y={bot.y - bot.h / 2} width={bot.w} height={bot.h} rx={1.2} fill={BG} stroke={during(t, b.sumStep, b.fork) > 0.5 ? GRAD : BORDER} strokeWidth={0.28} />
        <g opacity={graphO}>
          <path d={`M${gr.x0} ${gr.y0}H${gr.x1}M${gxOf(0)} ${gr.y0 + 0.5}V${gr.y1}`} stroke={FAINT} strokeWidth={0.18} />
          <path d={`M${gxOf(-zmax)} ${gyOf(0)}L${gxOf(0)} ${gyOf(0)}L${gxOf(zmax)} ${gyOf(zmax)}`} stroke={VALUE} strokeWidth={0.35} fill="none" />
          <circle cx={gxOf(dotZ)} cy={gyOf(dotZ)} r={0.7} fill={GRAD} />
          <path d={`M${gxOf(dotZ - 0.8)} ${gyOf(dotZ - 0.8)}L${gxOf(Math.min(zmax, dotZ + 0.6))} ${gyOf(Math.min(zmax, dotZ + 0.6))}`} stroke={GRAD} strokeWidth={0.45} opacity={enter(t, b.one, 0.4)} />
        </g>
        <path d={`M${passX} ${CU.relu - 4}V${passY}`} stroke={GRAD} strokeWidth={0.35} opacity={during(t, b.pass, b.three + 0.4)} />
        <path d={`M${passX - 0.9} ${passY - 1.1}L${passX} ${passY}L${passX + 0.9} ${passY - 1.1}`} stroke={GRAD} strokeWidth={0.35} fill="none" opacity={during(t, b.pass, b.three + 0.4)} />
        {/* three ways out of the Σ box */}
        <g opacity={during(t, b.threeWays, b.fork - 0.3)}>
          <path d={`M${CU.x - 5} ${CU.sum + CU.h / 2}L${CU.x - 8} ${25}M${CU.x} ${CU.sum + CU.h / 2}V${25}M${CU.x + 5} ${CU.sum + CU.h / 2}L${CU.x + 8} ${25}`} stroke={GRAD} strokeWidth={0.3} />
        </g>
      </Svg>
      <T x={top.x} y={top.y} size={2.8} o={textO} className="tabular">
        <span style={{ color: MUTED }}>ReLU</span> → <span style={{ color: VALUE }}>{n2(F.out.g2)}</span>
      </T>
      <T x={bot.x} y={bot.y} size={2.8} o={textO} className="tabular">
        <span style={{ color: MUTED }}>Σ 加权求和</span> <span style={{ color: VALUE }}>{C.zg2}</span>
      </T>
      <T x={CU.x - CU.w / 2} y={CU.relu - 5} size={2.5} anchor="start" color={GRAD} o={textO} className="tabular">
        g₂ 从上面收到 {FILM_NUMBERS.g2}
      </T>
      <T x={88} y={7.2} size={2.4} anchor="start" color={MUTED} o={graphO} className="film-halo">
        ReLU
      </T>
      <T x={CU.x + 1.4} y={(CU.relu + CU.sum) / 2} size={2.4} anchor="start" color={GRAD} o={during(t, b.pass + 0.6, b.fork - 0.3)} className="tabular">
        × 1 = {C.z}
      </T>
      <T x={86} y={17.6} size={2.2} anchor="start" color={MUTED} o={graphO}>
        加权和为正
      </T>
      <T x={CU.x + CU.w / 2 + 1.4} y={CU.sum} size={2.5} anchor="start" weight={600} o={during(t, b.sumStep, b.fork - 0.3)}>
        三种用法
      </T>
      {rows.map((r, i) =>
        r.label ? (
          <T key={i} x={59} y={r.y} size={2.4} anchor="start" color={MUTED} o={enter(t, r.at, 0.4) * rowsO}>
            {r.label}
          </T>
        ) : (
          <T key={i} x={59} y={r.y} size={2.6} anchor="start" o={enter(t, r.at, 0.4) * rowsO} className="tabular">
            <span style={{ color: r.color, fontWeight: 600 }}>{r.name}</span>
            {r.a ? (
              <>
                {"  "}
                <span style={{ color: GRAD }}>{r.a}</span> × <span style={{ color: r.aColor }}>{r.b}</span> ≈ <span style={{ color: r.color, fontWeight: 600 }}>{r.r}</span>
              </>
            ) : (
              <>
                <span style={{ color: r.color, fontWeight: 600 }}>{"  "}{r.r}</span>
                <span style={{ color: MUTED }}>{"  "}{r.note}</span>
              </>
            )}
          </T>
        ),
      )}
    </>
  )
}

// ── 4 分叉相加，一遍算完 ──────────────────────────────────────────────────────
function ChapterFour({ t, b, still }: StageProps) {
  if (t < b.fork - 0.5 || t > b.only + 1) return null
  // two shares come down h₁'s two edges and meet at h₁
  const come = move(t, b.each, 1.3, still)
  const [hx, hy] = NODE.h1
  const shares = [
    { from: NODE.g1 },
    { from: NODE.g2 },
  ]
  const meet = move(t, b.add + 0.8, 0.9, still)
  const sharesO = during(t, b.each, b.m16 + 0.6)
  const costO = during(t, b.once, b.theory)
  const costEnd = b.only - 0.4
  const listO = during(t, b.all13, costEnd)
  return (
    <>
      <Svg>
        {shares.map((s, i) => {
          const x0 = s.from[0]
          const y0 = s.from[1] + PH / 2
          const x1 = hx
          const y1 = hy - PH / 2
          const p = come * (1 - 0.15 * meet)
          return <circle key={i} cx={lerp(x0, x1, p)} cy={lerp(y0, y1, p)} r={0.7} fill={GRAD} opacity={sharesO} />
        })}
      </Svg>
      <T x={RX} y={12} size={2.8} o={during(t, b.forkW, b.reuse)}>
        <span style={{ color: VALUE }}>h₁</span> 连着上面两个神经元
      </T>
      <T x={RX} y={18} size={2.6} color={MUTED} o={during(t, b.both, b.reuse)}>
        输出变一点，两条路同时变
      </T>
      <T x={RX} y={26} size={2.6} o={during(t, b.each, b.reuse)} className="tabular">
        经 g₁ 传回：{n2(G.z.g1)} × {FILM_NUMBERS.fork.v11} ≈ <span style={{ color: GRAD }}>{FILM_NUMBERS.fork.fromG1}</span>
      </T>
      <T x={RX} y={31} size={2.6} o={during(t, b.each + 0.6, b.reuse)} className="tabular">
        经 g₂ 传回：<span style={{ color: GRAD }}>{FILM_NUMBERS.fork.fromG2}</span>
      </T>
      <T x={RX} y={39.5} size={3.2} o={during(t, b.p36, b.reuse)} className="tabular">
        <span style={{ color: GRAD }}>{FILM_NUMBERS.fork.fromG1}</span>
        <span style={{ opacity: enter(t, b.m52, 0.3) }}> + ({FILM_NUMBERS.fork.fromG2})</span>
        <span style={{ opacity: enter(t, b.m16, 0.3), fontWeight: 600 }}> = {FILM_NUMBERS.fork.sum}</span>
      </T>
      <T x={RX} y={45} size={2.5} color={MUTED} o={during(t, b.m16 + 0.3, b.reuse)}>
        加起来，才是 h₁ 的偏导
      </T>
      {/* reuse */}
      <T x={RX} y={16} size={3} weight={600} o={during(t, b.done, b.cost)}>
        一层的偏导算好
      </T>
      <T x={RX} y={22} size={3} o={during(t, b.reuseW, b.cost)}>
        下面的参数都接着用
      </T>
      <T x={RX} y={28} size={2.6} color={MUTED} o={during(t, b.reuseW + 0.5, b.cost)}>
        不用再从损失算起
      </T>
      {/* the cost */}
      <Svg>
        <g opacity={costO}>
          {Array.from({ length: FILM_NUMBERS.passes }, (_, i) => (
            <rect key={i} x={58.5 + i * 2.2} y={13.4} width={1.6} height={2.6} rx={0.3} fill={VALUE} opacity={0.75} />
          ))}
          <rect x={58.5} y={22.4} width={1.6} height={2.6} rx={0.3} fill={VALUE} opacity={enter(t, b.once, 0.3) * 0.75} />
          <rect x={60.7} y={22.4} width={1.6} height={2.6} rx={0.3} fill={GRAD} opacity={enter(t, b.backOnce, 0.3)} />
        </g>
      </Svg>
      <T x={58.5} y={10.8} size={2.5} anchor="start" color={MUTED} o={costO}>
        一个一个拧：算损失 {FILM_NUMBERS.passes} 遍
      </T>
      <T x={58.5} y={19.8} size={2.5} anchor="start" color={MUTED} o={costO}>
        反向传播：前向 1 遍 + 反向 1 遍
      </T>
      <T x={RX} y={30} size={2.8} weight={600} o={listO}>
        {PARAM_COUNT} 个偏导全有了
      </T>
      {FILM_NUMBERS.partials.map((p, i) => (
        <T key={p.id} x={59 + (i % 3) * 13} y={34.5 + Math.floor(i / 3) * 3.4} size={2.4} anchor="start" o={listO * enter(t, b.all13 + 0.1 + i * 0.06, 0.25)} className="tabular">
          <span style={{ color: PARAM }}>{paramName(p.id as ParamId)}</span> <span style={{ color: PGRAD }}>{p.v}</span>
        </T>
      ))}
      <T x={RX} y={10.5} size={2.6} color={MUTED} o={during(t, b.theory, costEnd)}>
        理论上的运算计数：算全部偏导
      </T>
      <T x={RX} y={16} size={3} weight={600} o={during(t, b.twoThree, costEnd)}>
        有上限：算一遍损失的几倍
      </T>
      <T x={RX} y={21.5} size={2.6} color={MUTED} o={during(t, b.notGrow, costEnd)}>
        这个倍数不随参数个数涨
      </T>
    </>
  )
}

// ── 5 算偏导和改参数 ─────────────────────────────────────────────────────────────
function ChapterFive({ t, b }: StageProps) {
  if (t < b.only - 0.5 || t > b.todo1 + 1) return null
  const ruleO = during(t, b.onlyCalc, b.wide)
  return (
    <>
      <T x={RX} y={9.5} size={2.6} color={MUTED} o={during(t, b.only, b.wide)}>
        这节课说的反向传播
      </T>
      <T x={RX} y={14} size={3} weight={600} o={during(t, b.onlyCalc, b.wide)}>
        只算偏导，不改参数
      </T>
      <T x={RX} y={20.5} size={2.8} o={during(t, b.opt, b.wide)}>
        用偏导改参数的是<span style={{ fontWeight: 600 }}>优化器</span>
      </T>
      <T x={RX} y={28.6} size={3} o={during(t, b.rule, b.wide) * ruleO} className="tabular">
        <span style={{ color: PARAM }}>参数</span> ← 参数 − 学习率 × <span style={{ color: PGRAD }}>偏导</span>
      </T>
      <T x={RX} y={24.2} size={2.2} color={MUTED} o={during(t, b.gdW, b.wide)}>
        最朴素的一种：梯度下降
      </T>
      <T x={RX} y={34} size={2.6} color={MUTED} o={during(t, b.lr01, b.wide)} className="tabular">
        学习率 {FILM_NUMBERS.lr}，走一步，再前向一遍
      </T>
      <T x={RX} y={41} size={3.4} o={during(t, b.l59, b.wide)} className="tabular">
        损失 <span style={{ color: LOSS }}>{FILM_NUMBERS.loss}</span>
        <span style={{ opacity: enter(t, b.under01, 0.4) }}>
          {" → "}
          <span style={{ color: LOSS, fontWeight: 600 }}>{FILM_NUMBERS.lossAfter}</span>
        </span>
      </T>
      <T x={RX} y={46.5} size={2.5} color={MUTED} o={during(t, b.under01 + 0.3, b.wide)}>
        在这个例子上，降到 0.01 以下
      </T>
      {/* the word, two ways */}
      <T x={RX} y={10} size={3.2} weight={600} o={during(t, b.wide, b.earlierW)}>
        「反向传播」这个词
      </T>
      <T x={62} y={16} size={2.6} anchor="start" o={during(t, b.wide + 0.4, b.earlierW)}>
        这节课：<span style={{ color: GRAD }}>算偏导</span>
      </T>
      <T x={62} y={21} size={2.6} anchor="start" o={during(t, b.wider, b.earlierW)}>
        也有人：<span style={{ color: GRAD }}>算偏导</span> + <span style={{ color: NEXT }}>改参数</span>
      </T>
      {/* the timeline: 1986 first, then what came before */}
      <Timeline t={t} b={b} />
    </>
  )
}

/** The timeline, oldest at the top; 1986's card comes first (with 「那篇论文」), the earlier ones fill in above it. */
const YEARS: { year: string; lines: string[]; at: (b: Beats) => number; y: number }[] = [
  { year: "1970", lines: ["Linnainmaa 硕士论文", "倒着求导的算法，为算舍入误差"], at: (b) => b.earlierW + 0.3, y: 19 },
  { year: "1974", lines: ["Werbos 博士论文", "更一般的反向传播（他的说法）"], at: (b) => b.otherUse + 0.4, y: 26.5 },
  { year: "1985", lines: ["Parker、Le Cun", "报告和论文，各自独立的变体"], at: (b) => b.otherUse + 0.9, y: 34 },
  { year: "1986", lines: ["《自然》上的论文", "Rumelhart、Hinton、Williams", "让它在神经网络里流行开"], at: (b) => b.y1986, y: 41.5 },
]
function Timeline({ t, b }: { t: number; b: Beats }) {
  const out = 1 - enter(t, b.todo1, 0.5)
  const lineO = enter(t, b.earlierW, 0.5) * out
  // 1986's card sits under the word diagram first, then moves down to its place on the line
  const settle = clamp01((t - b.earlierW) / 0.9)
  const yOf = (y: (typeof YEARS)[number]) => (y.year === "1986" ? lerp(30, y.y, easeInOut(settle)) : y.y)
  return (
    <>
      <Svg>
        <path d={`M60 ${YEARS[0].y}V${YEARS[3].y}`} stroke={FAINT} strokeWidth={0.25} opacity={lineO} />
        {YEARS.map((y) => (
          <circle key={y.year} cx={60} cy={yOf(y)} r={0.7} fill={y.year === "1986" ? FG : MUTED} opacity={enter(t, y.at(b), 0.4) * out * (y.year === "1986" ? 1 : lineO > 0 ? 1 : 0)} />
        ))}
      </Svg>
      {YEARS.map((y) => (
        <React.Fragment key={y.year}>
          {y.lines.map((l, i) => (
            <T key={i} x={62} y={yOf(y) + i * 3.4} size={i === 0 ? 2.5 : 2.4} anchor="start" color={i === 0 ? FG : MUTED} o={enter(t, y.at(b) + i * 0.3, 0.4) * out}>
              {i === 0 && (
                <span className="tabular" style={{ fontWeight: 600 }}>
                  {y.year}{" "}
                </span>
              )}
              {l}
            </T>
          ))}
        </React.Fragment>
      ))}
      <T x={RX} y={11} size={3} weight={600} o={enter(t, b.who, 0.4) * out}>
        该算谁发明的
        <span style={{ opacity: enter(t, b.disputed - 0.2, 0.4) }}>：说法不一</span>
      </T>
    </>
  )
}

// ── 6 接下来动手做什么 ────────────────────────────────────────────────────────
function ChapterSix({ t, b }: StageProps) {
  if (t < b.todo1 - 0.3) return null
  const card = enter(t, b.todo1 + 0.3, 0.6)
  return (
    <>
      <T x={50} y={9} size={3} weight={600} o={card * enter(t, b.labs, 0.4)}>
        下面两个实验
      </T>
      <T x={14} y={16} size={3.2} anchor="start" weight={600} o={card * enter(t, b.labs + 0.6, 0.4)}>
        1 一层一层往回推
      </T>
      <T x={18} y={21.5} size={2.6} anchor="start" color={MUTED} o={card * enter(t, b.stepBack, 0.4)}>
        换一个输入，一步一步往回推
      </T>
      <T x={18} y={26.5} size={2.6} anchor="start" o={card * enter(t, b.watchFork - 0.2, 0.4)}>
        盯住：<span style={{ color: GRAD }}>分叉的地方怎么相加</span>
        <span style={{ opacity: enter(t, b.watchMul - 0.2, 0.4) }}>
          ，<span style={{ color: PGRAD }}>每条权重的偏导是哪两个数乘出来的</span>
        </span>
      </T>
      <T x={14} y={34.5} size={3.2} anchor="start" weight={600} o={card * enter(t, b.pick - 0.3, 0.4)}>
        2 拧一下，对一对
      </T>
      <T x={18} y={40} size={2.6} anchor="start" color={MUTED} o={card * enter(t, b.pick, 0.4)}>
        挑一个参数拧一下
      </T>
      <T x={18} y={45} size={2.6} anchor="start" o={card * enter(t, b.real - 0.2, 0.4)}>
        盯住：<span style={{ color: LOSS }}>损失真的变了多少</span>
        <span style={{ opacity: enter(t, b.match - 0.2, 0.4) }}>
          ，和 <span style={{ color: PGRAD }}>偏导 × 拧的量</span> 对不对得上
        </span>
      </T>
      <Term x={76} y={34.5} word="梯度检验" gloss="查反向传播写错没有" size={3.4} o={card * enter(t, b.gcW, 0.4)} scale={lerp(1.15, 1, spring(t, b.gcW))} />
    </>
  )
}

export const film: LessonFilmDef = {
  title: "反向传播",
  audio,
  timing,
  // the fork: two shares meet at h₁, the sum written on the right
  poster: timing.beats.m16 + 1,
  Stage,
  chapters: CHAPTERS,
}

export default function BackpropFilm() {
  return <LessonFilm film={film} />
}
