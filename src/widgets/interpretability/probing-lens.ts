import type { PlayModel } from "../start/play-model.ts"
import type { Bar } from "../inference/sampling-core.ts"
import { idsOf, lens, residuals, type Layer } from "./interp-activations.ts"

export const LENS_TEXTS = ["春风", "床前看月", "白日依山尽，黄"] as const

export function lensTop(play: PlayModel, text: string, layer: Layer, k = 4): Bar[] {
  const ids = idsOf(play, text)
  const x = residuals(play, ids)[layer].slice((ids.length - 1) * play.model.config.nEmbd)
  return lens(play, x)
    .map((p, id) => ({ id, ch: play.tok.chars[id], p }))
    .sort((a, b) => b.p - a.p)
    .slice(0, k)
}
