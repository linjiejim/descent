import type { PlayModel } from "../start/play-model.ts"
import { idsOf, residuals } from "./interp-activations.ts"
import { makeBank, runProbe } from "./probing-core.ts"
import { LENS_TEXTS, lensTop } from "./probing-lens.ts"

const r3 = (x: number) => Math.round(x * 1000) / 1000

export function probingNumbers(play: PlayModel) {
  const ids = idsOf(play, LENS_TEXTS[0])
  const res = residuals(play, ids)
  const probe = runProbe(makeBank(play), "scenery", 1)
  return {
    /** the 64 numbers at the last position of 春风, at the three layers */
    vectors: res.map((r) => Array.from(r.slice((ids.length - 1) * 64), r3)),
    lens: ([0, 1, 2] as const).map((l) => lensTop(play, LENS_TEXTS[0], l, 3).map((b) => [b.ch, r3(b.p)] as [string, number])),
    scenery: { testN: probe.testN, real: r3(probe.real), byChar: r3(probe.byChar), shuffled: r3(probe.shuffled) },
  }
}
