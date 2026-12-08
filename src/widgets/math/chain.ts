/*
 * The arithmetic of math/chain-rule, in one place: both experiments, the numbers the lesson text quotes and the film
 * call these functions, so a number reads the same everywhere and a test can hold them to one another.
 *
 * One function of two knobs, 甲 and 乙, computed in three layers:
 *
 *   第一层  s = 甲²,  t = 乙²          (each knob squared)
 *   第二层  q = 1 + s + 2t             (added up, 乙's share counted twice, plus one)
 *   第三层  f = √q                     (square root)
 *
 * so f(甲, 乙) = √(1 + 甲² + 2乙²): a bowl with its bottom at (0, 0), f = 1 there, elliptical contours (乙 counts
 * twice, so the bowl is steeper across 乙). At the lesson's point (1, 1) every layer gives a round number:
 * s = t = 1, q = 4, f = 2; the layers' slopes there are 2 (squaring, at 1), 1 and 2 (the weights), 1/4 (the root, at
 * 4), so 甲's partial is 2 × 1 × 0.25 = 0.5 and 乙's is 2 × 2 × 0.25 = 1.
 *
 * Three independent ways to the same slopes, kept apart on purpose so the lesson can show they agree:
 *   - the chain rule (`partials`): each layer's slope at the number it receives, multiplied along each knob's path;
 *   - nudging (`nudge`): move one knob by a little and divide the change in f by it (no slopes at all);
 *   - along any direction (`measuredSlope`): a centred difference of f along a unit vector, against `directional`
 *     (the gradient's dot product with it).
 * The code view of the step-through shows the regions below: they are the lines that ran.
 */

/** The knobs move on this grid in both experiments: −2 … 2 in steps of 0.5. */
export const KNOB_RANGE = 2
export const KNOB_STEP = 0.5

/** Where both experiments, the film and the text stand. */
export const START = { 甲: 1, 乙: 1 } as const

/** The weights of the second layer: q = BIAS + 1·s + W_T·t. */
export const BIAS = 1
export const W_S = 1
export const W_T = 2

/** How far the step-through's last step and the film nudge a knob. */
export const NUDGE = 0.001

export type Knobs = { 甲: number; 乙: number }

// #region chain-layers
export function layers(甲: number, 乙: number) {
  const s = 甲 ** 2 // 第一层：平方
  const t = 乙 ** 2
  const q = 1 + s + 2 * t // 第二层：加起来，乙的那份乘二，再加一
  const f = Math.sqrt(q) // 第三层：开根号
  return { s, t, q, f }
}
// #endregion

/** f(甲, 乙) on its own. */
export const valueAt = (甲: number, 乙: number) => layers(甲, 乙).f

// #region chain-partials
export function partials(甲: number, 乙: number) {
  const { q } = layers(甲, 乙)
  // 每一层的斜率，取在这一层收到的数上
  const 平方甲 = 2 * 甲 // 第一层，收到的是甲
  const 平方乙 = 2 * 乙 // 第一层，收到的是乙
  const 加s = 1 // 第二层：s 的那份原样加进去
  const 加t = 2 // t 的那份乘了二
  const 开根号 = 1 / (2 * Math.sqrt(q)) // 第三层，收到的是 q
  // 每个旋钮沿着自己那条路，把斜率乘起来
  const d甲 = 平方甲 * 加s * 开根号
  const d乙 = 平方乙 * 加t * 开根号
  return { 平方甲, 平方乙, 加s, 加t, 开根号, d甲, d乙 }
}
// #endregion

// #region chain-nudge
export function nudge(甲: number, 乙: number, h = 0.001) {
  const f0 = layers(甲, 乙).f
  const f甲 = layers(甲 + h, 乙).f // 只拧甲
  const f乙 = layers(甲, 乙 + h).f // 只拧乙
  return { f0, f甲, f乙, 量甲: (f甲 - f0) / h, 量乙: (f乙 - f0) / h }
}
// #endregion

export type Partials = ReturnType<typeof partials>

/** The gradient as a vector, its length and its direction in degrees (counter-clockwise from the 甲 axis). */
export function gradient(甲: number, 乙: number) {
  const { d甲, d乙 } = partials(甲, 乙)
  const len = Math.hypot(d甲, d乙)
  return { v: [d甲, d乙] as [number, number], len, deg: len === 0 ? null : (Math.atan2(d乙, d甲) * 180) / Math.PI }
}

/** A unit vector at `deg` degrees from the 甲 axis. */
export const unit = (deg: number): [number, number] => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)]

/** The gradient's dot product with the unit vector at `deg`: the slope along that direction by the formula. */
export function directional(甲: number, 乙: number, deg: number): number {
  const { d甲, d乙 } = partials(甲, 乙)
  const [u, v] = unit(deg)
  return d甲 * u + d乙 * v
}

/** The slope along `deg`, measured: a centred difference of f along the unit vector, no partials involved. */
export function measuredSlope(甲: number, 乙: number, deg: number, h = 1e-5): number {
  const [u, v] = unit(deg)
  return (valueAt(甲 + h * u, 乙 + h * v) - valueAt(甲 - h * u, 乙 - h * v)) / (2 * h)
}

/** f along a line through (甲, 乙) in direction `deg`, `s` units from it: the curve a cut along that direction makes. */
export function sliceAt(甲: number, 乙: number, deg: number, s: number): number {
  const [u, v] = unit(deg)
  return valueAt(甲 + s * u, 乙 + s * v)
}

/**
 * The contour f = level: the ellipse 甲² + 2乙² = level² − 1, as `n` + 1 points (closed). Empty below the bottom.
 */
export function contour(level: number, n = 180): [number, number][] {
  const r2 = level * level - BIAS
  if (r2 <= 0) return []
  const a = Math.sqrt(r2 / W_S)
  const b = Math.sqrt(r2 / W_T)
  return Array.from({ length: n + 1 }, (_, i) => {
    const th = (i / n) * 2 * Math.PI
    return [a * Math.cos(th), b * Math.sin(th)]
  })
}

/** The levels both pictures draw: equally spaced, so where they crowd the bowl is steeper. One goes through (1, 1). */
export const LEVELS = [1.5, 2, 2.5, 3, 3.5, 4]

/** A chain of `n` layers that each have slope `k` at the number they receive: the whole chain's slope. */
export const chainSlope = (k: number, n: number) => k ** n

/** The long chains the film shows: twenty layers of 0.5 and of 2. */
export const LONG = { n: 20, small: 0.5, big: 2 } as const

/** The quiz's chain: ten layers of 0.5. */
export const QUIZ_CHAIN = { n: 10, k: 0.5 } as const

/** The guess before the step-through moves 乙 from 1 to 2 and asks what happens to 甲's partial. */
export const PREDICT_TO = { 甲: 1, 乙: 2 } as const

/** Snap a value to the knobs' grid and range. */
export function snapKnob(v: number): number {
  const s = Math.round(v / KNOB_STEP) * KNOB_STEP
  return Math.max(-KNOB_RANGE, Math.min(KNOB_RANGE, Object.is(s, -0) ? 0 : s))
}

// ── formatting: one set for the experiments, the text and the film ────────────

const minus = (s: string) => s.replace("-", "−")

/** Up to `d` decimals, trailing zeros dropped, real minus: 2, 0.5, 0.25, 0.209, −1.118. Zero reads 0. */
export function num(v: number, d = 3): string {
  const r = Number(v.toFixed(d))
  if (r === 0) return "0"
  return minus(String(r))
}

/** Exactly `d` decimals, real minus. */
export function fixedN(v: number, d = 3): string {
  const s = v.toFixed(d)
  return Number(s) === 0 ? (0).toFixed(d) : minus(s)
}

/** Digits the check step shows for f; the quotient it shows is worked out from those shown numbers, so it can be redone by hand. */
export const F_DIGITS = 10

/** (shown f after the nudge − shown f before) ÷ h, to `d` decimals: what the screen's own numbers give. */
export function shownQuotient(fNew: number, f0: number, h = NUDGE, d = 4): string {
  const r = (v: number) => Number(v.toFixed(F_DIGITS))
  return fixedN((r(fNew) - r(f0)) / h, d)
}

/** In brackets when negative, for a written-out product: 2 × (−1) × 0.25. */
export const term = (v: number, d = 3) => (num(v, d).startsWith("−") ? `(${num(v, d)})` : num(v, d))

/** Whole degrees. */
export const deg = (v: number) => `${Math.round(v)}°`

/** For TeX: an ASCII minus (KaTeX sets it as a minus sign). */
export const tex = (s: string) => s.replace(/−/g, "-")

/**
 * A product of shown factors equal to a shown result: "=" when multiplying the factors as shown gives the result as
 * shown, "≈" when rounding got in between.
 */
export function eqSign(factors: number[], result: number, d = 3): "=" | "≈" {
  const shown = factors.reduce((p, k) => p * Number(num(k, d).replace("−", "-")), 1)
  return num(shown, d) === num(result, d) ? "=" : "≈"
}

/** "=" when the shown number is the exact value (to rounding noise), "≈" when showing it meant rounding. */
export function exactSign(exact: number, shown: string): "=" | "≈" {
  return Math.abs(exact - Number(shown.replace("−", "-"))) < 1e-12 ? "=" : "≈"
}
