/*
 * The rounds of fit/loss's two experiments, and every sentence they say. Pure functions of a seed: the data, the
 * two lines of 「两条线，谁错得少」, the hidden data and start of 「蒙着眼，把损失拧低」. All numbers are computed
 * here from the round's own points; tests (loss.test.tsx) check them over hundreds of seeds.
 *
 * Kinds of round: every third seed has no far point (one line is shifted a little, the other is right in the middle
 * and off at both ends; the two judges agree on these). The others have one point moved away from the rest: one
 * line hugs the other eleven, the other gives way to the far point, sometimes by too much.
 */
import { rng, type Rng } from "@/engine"
import { f3, fLoss } from "./format"
import { B_RANGE, METHODS, W_RANGE, bestSquare, errorsAt, lossOf, meanSqError, type Line, type Method } from "./loss"

const round1 = (v: number) => Math.round(v * 10) / 10
const round2 = (v: number) => Math.round(v * 100) / 100
const sum = (a: readonly number[]) => a.reduce((s, v) => s + v, 0)
const mean = (a: readonly number[]) => sum(a) / a.length

export const NAMES = ["甲", "乙"] as const
export type Side = 0 | 1

// ---------- 两条线，谁错得少 ----------

export interface Far {
  /** the point that was moved (0-based) */
  k: number
  /** where it was before, which way it went (+1 up, −1 down) and how far */
  y0: number
  dir: 1 | -1
  offset: number
  /** how far the slider may take it (it stays inside the picture) */
  max: number
  /** which of the two lines was fitted to the other eleven points */
  hug: Side
}

export interface Round {
  seed: number
  kind: "far" | "even"
  xs: number[]
  ys: number[]
  /** 甲 and 乙 */
  lines: [Line, Line]
  far?: Far
}

/** The y range of the picture every round fits in. */
export const ROUND_Y = { lo: 0.1, hi: 5.9 } as const

/** Twelve points around a random line: x spread over 0…3, two decimals. Slopes down 35% of the time. */
function makeData(r: Rng, noise: number) {
  let w = r.uniform(0.5, 1.7)
  if (r.next() < 0.35) w = -w
  const b = 3 - 1.5 * w + r.uniform(-0.4, 0.4)
  const xs: number[] = []
  const ys: number[] = []
  for (let i = 0; i < 12; i++) {
    const x = round2((3 * (i + r.uniform(0.15, 0.85))) / 12)
    xs.push(x)
    ys.push(round2(w * x + b + r.normal(0, noise)))
  }
  return { xs, ys }
}

/** The points with the far one `offset` away from where it was. */
export function ysAt(round: Round, offset: number): number[] {
  const { far } = round
  if (!far) return round.ys
  const ys = round.ys.slice()
  ys[far.k] = round2(far.y0 + far.dir * offset)
  return ys
}

export function lossesOf(method: Method, round: Round, ys: readonly number[] = round.ys): [number, number] {
  const [p, q] = round.lines
  return [lossOf(method, p.w, p.b, ys, round.xs), lossOf(method, q.w, q.b, ys, round.xs)]
}

/** The smaller loss wins. */
export const winnerOf = (v: readonly [number, number]): Side => (v[1] < v[0] ? 1 : 0)

/** The largest distance between the two lines over 0 ≤ x ≤ 3. */
export const separation = (p: Line, q: Line) => Math.max(Math.abs(p.b - q.b), Math.abs(3 * p.w + p.b - 3 * q.w - q.b))

function tryRound(r: Rng, seed: number): Round | null {
  const kind = seed % 3 === 0 ? "even" : "far"
  let xs: number[]
  let ys: number[]
  let p: Line
  let q: Line
  let far: Omit<Far, "hug"> | undefined
  if (kind === "far") {
    ;({ xs, ys } = makeData(r, 0.2))
    const k = r.int(12)
    const offset = round1(r.uniform(1.2, 2.6))
    const y0 = ys[k]
    const dir = y0 > 3 ? -1 : 1
    ys[k] = round2(y0 + dir * offset)
    const max = Math.floor((dir > 0 ? ROUND_Y.hi - y0 : y0 - ROUND_Y.lo) * 10 + 1e-9) / 10
    far = { k, y0, dir, offset, max }
    const hug = bestSquare(ys.filter((_, i) => i !== k), xs.filter((_, i) => i !== k))
    const all = bestSquare(ys, xs)
    // how far the other line gives way towards the far point: sometimes too far
    const t = r.next() < 0.6 ? r.uniform(0.7, 1.5) : r.uniform(2.2, 2.9)
    p = hug
    q = { w: hug.w + t * (all.w - hug.w), b: hug.b + t * (all.b - hug.b) }
  } else {
    ;({ xs, ys } = makeData(r, 0.25))
    const base = bestSquare(ys, xs)
    const shift = r.uniform(0.3, 0.5) * (r.next() < 0.5 ? -1 : 1)
    const rho = r.uniform(1.2, 2.6)
    const dw = ((rho * Math.abs(shift)) / 1.5) * (r.next() < 0.5 ? -1 : 1)
    p = { w: base.w, b: base.b + shift } // the whole line a little off
    q = { w: base.w + dw, b: base.b - dw * mean(xs) } // right in the middle, off at both ends
  }
  const sq = [meanSqError(p.w, p.b, ys, xs), meanSqError(q.w, q.b, ys, xs)]
  const abs = [lossOf("abs", p.w, p.b, ys, xs), lossOf("abs", q.w, q.b, ys, xs)]
  const ratio = (a: number[]) => Math.max(...a) / Math.min(...a)
  if (separation(p, q) < 0.3 || ratio(sq) < 1.12 || ratio(sq) > 1.8 || Math.abs(p.w - q.w) > 0.7 || ratio(abs) < 1.06) return null
  if (!ys.every((y) => y >= ROUND_Y.lo && y <= ROUND_Y.hi)) return null
  const swap = r.next() < 0.5
  return { seed, kind, xs, ys, lines: swap ? [q, p] : [p, q], far: far && { ...far, hug: swap ? 1 : 0 } }
}

export function makeRound(seed: number): Round {
  const r = rng(seed)
  for (let tries = 0; tries < 80; tries++) {
    const round = tryRound(r, seed)
    if (round) return round
  }
  throw new Error(`no round for seed ${seed}`)
}

/**
 * The first three rounds are chosen so the reader meets, in order: the line that gave way wins on squares and loses
 * on absolute values; the line that hugs wins on both; no far point. Later rounds run through the seeds, keeping
 * the pattern of two with a far point and one without.
 */
export const FIRST_SEEDS = [11, 14, 9] as const
export const roundSeed = (n: number) => (n <= FIRST_SEEDS.length ? FIRST_SEEDS[n - 1] : n + 99)

/**
 * The plain mean's third line: through the points' mean (so its errors average zero), sloping clearly the other way
 * from the points (the far one left out, so dragging it cannot turn the line into a good one).
 */
export function thirdLine(round: Round, ys: readonly number[] = round.ys): Line {
  const k = round.far?.k
  const keep = (_: number, i: number) => i !== k
  const slope = bestSquare(ys.filter(keep), round.xs.filter(keep)).w
  const w = slope < 0 ? Math.max(1, -slope) : -Math.max(1, slope)
  return { w, b: mean(ys) - w * mean(round.xs) }
}

/** Two losses as shown: three decimals; when those are the same, two more digits at a time until they differ. */
export function shownPair(v: readonly [number, number]): [string, string] {
  const [a, b] = [f3(v[0]), f3(v[1])]
  if (a !== b) return [a, b]
  let d = 4
  while (d < 12 && v[0].toFixed(d) === v[1].toFixed(d)) d += 2
  return [v[0].toFixed(d), v[1].toFixed(d)]
}

const both = (v: readonly [number, number]) => {
  const [a, b] = shownPair(v)
  return `甲 ${a}，乙 ${b}`
}

const f2 = (v: number) => v.toFixed(2)

/** The verdict on mean squared error; `pick` is null when the reader asked to be shown. */
export function verdictText(round: Round, pick: Side | null): string {
  const v = lossesOf("square", round)
  const win = NAMES[winnerOf(v)]
  if (pick === null) return `均方误差判${win}：${both(v)}。`
  if (pick === winnerOf(v)) return `你押了${win}，和均方误差想的一样：${both(v)}。`
  return `你押了${NAMES[pick]}。均方误差判${win}：${both(v)}。`
}

/** One sentence of why, from the areas of the squares (sums, not means). */
export function whyText(round: Round): string {
  const win = winnerOf(lossesOf("square", round))
  const lose = (1 - win) as Side
  const squares = round.lines.map((l) => errorsAt(l.w, l.b, round.ys, round.xs).map((e) => e * e))
  const [w, l] = [NAMES[win], NAMES[lose]]
  if (round.far) {
    const k = round.far.k
    const at = squares.map((s) => s[k])
    const rest = squares.map((s) => sum(s) - s[k])
    if (at[win] < at[lose])
      return `${w}向远点让了一步：远点那个正方形比${l}的小 ${f2(at[lose] - at[win])}，另外 11 个加起来只大了 ${f2(rest[win] - rest[lose])}，省的比赔的多。`
    return `${l}向远点让过了头：远点那个正方形比${w}的小 ${f2(at[win] - at[lose])}，另外 11 个加起来却大了 ${f2(rest[lose] - rest[win])}，赔的比省的多。`
  }
  // no far point: squaring is not what decides, the loser's absolute errors are larger too (all but a few seeds)
  const abs = lossesOf("abs", round)
  if (winnerOf(abs) === win) {
    const shown = shownPair(abs)
    return `这一局没有离群的点。12 个误差只看大小，${l}平均 ${shown[lose]}，${w}只有 ${shown[win]}：换绝对值来判，也是${w}赢。`
  }
  const worst = round.lines.map((line) => Math.max(...errorsAt(line.w, line.b, round.ys, round.xs).map(Math.abs)))
  if (worst[lose] > worst[win]) return `${l}最大的误差有 ${f2(worst[lose])}，${w}最大的只有 ${f2(worst[win])}。平方以后，大的误差更吃亏。`
  return `${l}没有特别大的误差，可 12 个正方形加起来是 ${f2(sum(squares[lose]))}，比${w}的 ${f2(sum(squares[win]))} 大。`
}

/**
 * The plain mean's verdict: the obviously wrong third line scores zero. When the line that is off at both ends has the
 * larger squared error and still averages to about zero, that is the same thing again, so it is said too.
 */
function signedText(round: Round, ys: readonly number[]): string {
  const c = thirdLine(round, ys)
  const said = `直接平均给丙打 ${f3(lossOf("signed", c.w, c.b, ys, round.xs))}：丙明显不对，可它的误差正负抵消了。丙的均方误差是 ${f3(meanSqError(c.w, c.b, ys, round.xs))}。`
  const lose = (1 - winnerOf(lossesOf("square", round, ys))) as Side
  const size = lossesOf("signed", round, ys).map(Math.abs)
  return size[lose] < 0.0005 && size[1 - lose] > 0.05 ? `${said}${NAMES[lose]}也一样：直接平均是 0.000，均方误差却是两条线里大的那个。` : said
}

/** What a judge says after the reader switches to it. */
export function judgeText(round: Round, method: Method, offset = round.far?.offset ?? 0): string {
  const ys = ysAt(round, offset)
  if (method === "signed") return signedText(round, ys)
  const v = lossesOf(method, round, ys)
  const said = `${METHODS[method].name}判${NAMES[winnerOf(v)]}：${both(v)}。`
  if (method === "square") return said
  return said + (winnerOf(v) === winnerOf(lossesOf("square", round, ys)) ? "换了裁判，赢家没换。" : "换了裁判，赢家换了。")
}

/**
 * On absolute values, moving the far point changes both lines' losses by the same amount as long as it stays on the
 * same side of both lines. The amount (from where the round put it), or null when it is not on the same side.
 */
export function sameGap(round: Round, offset: number): number | null {
  const { far } = round
  if (!far) return null
  const sides = [offset, far.offset].flatMap((o) => round.lines.map((l) => Math.sign(errorsAt(l.w, l.b, ysAt(round, o), round.xs)[far.k])))
  if (!sides.every((s) => s !== 0 && s === sides[0])) return null
  return lossesOf("abs", round, ysAt(round, offset))[0] - lossesOf("abs", round)[0]
}

const moreOrLess = (d: number) => `两条线各${d > 0 ? "多" : "少"}了 ${f3(Math.abs(d))}，差距没变`

/** Where the far point is, counted from where it was before the round moved it away. */
export const shiftText = (round: Round, offset: number) => (offset < 0.05 ? "没挪开" : `往${round.far!.dir > 0 ? "上" : "下"}挪了 ${offset.toFixed(1)}`)

/** What moving the far point does, for the judge in use. */
export function moveText(round: Round, method: Method, offset: number): string {
  const ys = ysAt(round, offset)
  if (method === "signed") return signedText(round, ys)
  const v = lossesOf(method, round, ys)
  const win = winnerOf(v)
  const turned = win !== winnerOf(lossesOf(method, round))
  const head = `远点${shiftText(round, offset)}：${METHODS[method].name}${turned ? "改判" : "还是判"}${NAMES[win]}（${both(v)}）。`
  const d = sameGap(round, offset)
  if (d === null || Math.abs(d) < 5e-4) return head
  return method === "abs" ? `${head}和刚揭晓时比，${moreOrLess(d)}。` : `${head}换成平均绝对误差算，${moreOrLess(d)}。`
}

// ---------- 蒙着眼，把损失拧低 ----------

export interface Blind {
  xs: readonly number[]
  ys: readonly number[]
  start: Line
  best: Line
  /** the lowest mean squared error */
  min: number
}

const blindOf = (xs: readonly number[], ys: readonly number[], start: Line): Blind => {
  const best = bestSquare(ys, xs)
  return { xs, ys, start, best, min: meanSqError(best.w, best.b, ys, xs) }
}

/** The knobs must reach well past the bottom. */
const inside = (v: number, r: { min: number; max: number }) => v >= r.min + 0.5 && v <= r.max - 0.5

/** Every round draws new points (sloping up) and a start. None are the course's own twelve: the film gives their bottom away. */
export function makeBlind(n: number): Blind {
  const r = rng(7001 + n)
  for (let tries = 0; tries < 200; tries++) {
    const w = r.uniform(0.6, 2.2)
    const b = 3 - 1.5 * w + r.uniform(-0.4, 0.4)
    const xs: number[] = []
    const ys: number[] = []
    for (let i = 0; i < 12; i++) {
      const x = round2((3 * (i + r.uniform(0.15, 0.85))) / 12)
      xs.push(x)
      ys.push(round2(w * x + b + r.normal(0, 0.35)))
    }
    const round = blindOf(xs, ys, { w: round2(r.uniform(-1.5, 4.5)), b: round2(r.uniform(-2.5, 3.5)) })
    if (!inside(round.best.w, W_RANGE) || !inside(round.best.b, B_RANGE)) continue
    if (meanSqError(round.start.w, round.start.b, ys, xs) < 20 * round.min) continue
    if (!ys.every((y) => y >= -0.8 && y <= 5.9)) continue
    return round
  }
  throw new Error(`no blind round ${n}`)
}

export const blindLoss = (round: Blind, l: Line) => meanSqError(l.w, l.b, round.ys, round.xs)

/** Within 0.005 of the lowest loss. */
export const atBottom = (round: Blind, l: Line) => blindLoss(round, l) < round.min + 0.005

export const times = (v: number) => (v >= 10 ? String(Math.round(v)) : v.toFixed(1))

/**
 * The verdict and the why, at the reveal. `trail` is every (w, b) the knobs passed through blind, from the start.
 */
export function blindText(round: Blind, trail: readonly Line[]): { verdict: string; why: string } {
  const last = trail[trail.length - 1]
  const knobs: ("w" | "b")[] = []
  for (let i = 1; i < trail.length; i++) {
    const k = trail[i].w !== trail[i - 1].w ? "w" : "b"
    if (knobs[knobs.length - 1] !== k) knobs.push(k)
  }
  const loss = blindLoss(round, last)
  const start = blindLoss(round, round.start)
  if (!knobs.length) return { verdict: `还没拧就揭晓了：起点的损失是 ${fLoss(start)}，谷底是 ${fLoss(round.min)}，差 ${times(start / round.min)} 倍。`, why: "" }
  const did = knobs.length === 1 ? `你只拧了 ${knobs[0]}，` : `你在 w 和 b 之间换了 ${knobs.length - 1} 次，`
  const verdict = atBottom(round, last)
    ? `已经很接近谷底了。${did}把损失从 ${fLoss(start)} 拧到 ${fLoss(loss)}，离最低值 ${fLoss(round.min)} 不到 0.005。`
    : `${did}把损失从 ${fLoss(start)} 拧到 ${fLoss(loss)}。谷底是 ${fLoss(round.min)}，你还在它的 ${times(loss / round.min)} 倍。`
  const why =
    knobs.length === 1
      ? "地形图上你的路是一条直线：另一个旋钮没动过。"
      : "地形图上你的路只有横和竖。山谷是斜的：拧过一个旋钮，另一个最好的位置就跟着变。"
  return { verdict, why }
}

/** After the reveal the knobs still turn, now with the map in view. Nothing to say when the blind try already got there. */
export function mapText(round: Blind, at: Line, moved: boolean): string {
  const loss = fLoss(blindLoss(round, at))
  if (!atBottom(round, at)) return `看着地形图接着拧，把点挪到叉上。现在的损失：${loss}`
  return moved ? `找到谷底了，损失 ${loss}。看得见地形，就知道该往哪边拧。` : ""
}
