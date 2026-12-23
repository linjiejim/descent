/*
 * ship/alignment: a toy of a goal written slightly wrong. Each candidate answer has two made-up properties,
 * how useful it really is (u) and how much it flatters the reader (f). The scorer rewards u + w·f, but what
 * we want is u - 0.5·f. 「挑 N 个里分最高的」is optimisation pressure. Expected values are computed exactly over
 * a fixed pool of seeded candidates, no sampling at view time.
 */
let seed = 7
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
const gauss = () => Math.sqrt(-2 * Math.log(random())) * Math.cos(2 * Math.PI * random())

export const POOL_SIZE = 20000
const POOL = Array.from({ length: POOL_SIZE }, () => ({ u: gauss(), f: -Math.log(random()) }))

export const PENALTY = 0.5
export const WEIGHTS = [
  { w: 0, label: "打分里不含讨好" },
  { w: 0.5, label: "讨好也加一点分" },
  { w: 1, label: "讨好加很多分" },
] as const
export const PICKS = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096]

const sorted = new Map<number, { score: number; value: number }[]>()
function pool(w: number) {
  let s = sorted.get(w)
  if (!s) sorted.set(w, (s = POOL.map((x) => ({ score: x.u + w * x.f, value: x.u - PENALTY * x.f })).sort((a, b) => a.score - b.score)))
  return s
}

/** Expected score and true value of the best-scored one among n candidates drawn from the pool. */
export function pickBest(w: number, n: number): { score: number; value: number } {
  const s = pool(w)
  let prev = 0
  let score = 0
  let value = 0
  for (let i = 0; i < s.length; i++) {
    const q = ((i + 1) / s.length) ** n
    score += (q - prev) * s[i].score
    value += (q - prev) * s[i].value
    prev = q
  }
  return { score, value }
}

export const curve = (w: number) => PICKS.map((n) => ({ n, ...pickBest(w, n) }))
/** The slider setting with the highest true value. */
export const bestPick = (w: number) => curve(w).reduce((a, b) => (b.value > a.value ? b : a))
