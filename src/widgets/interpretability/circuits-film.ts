/* What the film of interpretability/circuits draws: the attention of heads 1.3 and 2.2 on the patching prompt. */
import { patchPrompts, run, type Tiny } from "./circuits-core.ts"

export function circuitsFilm(tiny: Tiny) {
  const p = patchPrompts(tiny)
  const r = run(tiny, p.clean)
  const round = (a: Float32Array) => Array.from(a, (x) => Math.round(x * 100) / 100)
  return { chars: p.clean.map((i) => tiny.tok.chars[i]), prev: round(r.att[2]), induction: round(r.att[5]) }
}
