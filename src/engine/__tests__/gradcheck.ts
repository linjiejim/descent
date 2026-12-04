/**
 * Finite-difference gradient check.
 *
 * The checked function returns any tensor `out`; the scalar being differentiated is L = Σ out·R for a fixed
 * random R, summed in double precision. That way float32 rounding of a single loss number does not swamp the
 * differences, and every output element's backward path is exercised.
 */
import type { Rng } from "../rng.ts"
import type { Tensor } from "../tensor.ts"

export interface GradCheckResult {
  /** ‖analytic − numeric‖ / max(‖analytic‖, ‖numeric‖) over all checked entries */
  relErr: number
  /** largest |analytic − numeric| over checked entries */
  maxAbsErr: number
  checked: number
}

export function gradCheck(
  f: () => Tensor,
  inputs: Tensor[],
  random: Rng,
  opts: { eps?: number; maxPerInput?: number } = {},
): GradCheckResult {
  const eps = opts.eps ?? 1e-2
  const maxPer = opts.maxPerInput ?? 40
  const out0 = f()
  const R = Float64Array.from({ length: out0.size }, () => random.normal())
  const lossOf = (o: Tensor) => {
    let s = 0
    for (let i = 0; i < o.size; i++) s += o.data[i] * R[i]
    return s
  }
  for (const t of inputs) t.zeroGrad()
  out0.backward(Float32Array.from(R))
  const analytic = inputs.map((t) => Float32Array.from(t.grad ?? new Float32Array(t.size)))

  let diff2 = 0
  let a2 = 0
  let n2 = 0
  let maxAbs = 0
  let checked = 0
  inputs.forEach((t, ti) => {
    const idx = t.size <= maxPer ? Array.from({ length: t.size }, (_, i) => i) : random.sample(t.size, maxPer)
    for (const i of idx) {
      const orig = t.data[i]
      t.data[i] = orig + eps
      const plus = lossOf(f())
      t.data[i] = orig - eps
      const minus = lossOf(f())
      t.data[i] = orig
      // the perturbed value is rounded to float32, so divide by the step actually taken
      const step = Math.fround(orig + eps) - Math.fround(orig - eps)
      const numeric = (plus - minus) / step
      const a = analytic[ti][i]
      diff2 += (a - numeric) ** 2
      a2 += a * a
      n2 += numeric * numeric
      maxAbs = Math.max(maxAbs, Math.abs(a - numeric))
      checked++
    }
  })
  const denom = Math.sqrt(Math.max(a2, n2))
  return { relErr: denom === 0 ? 0 : Math.sqrt(diff2) / denom, maxAbsErr: maxAbs, checked }
}
