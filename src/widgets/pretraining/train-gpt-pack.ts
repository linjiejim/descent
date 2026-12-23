/*
 * The reader's model, small enough to keep in localStorage: each tensor as 8-bit integers with its own scale
 * (about 48 KB of text for the 3.6 万 numbers, instead of about 190 KB for 32-bit floats).
 */
import { GPT, type GPTConfig } from "../../engine/gpt.ts"
import { rng } from "../../engine/rng.ts"

export interface PackedGPT {
  config: GPTConfig
  chars: string
  /** per tensor, in the model's parameter order: the scale and the int8 values as base64 */
  tensors: { scale: number; data: string }[]
}

export function packModel(model: GPT, chars: readonly string[]): PackedGPT {
  const tensors = model.parameters().map((p) => {
    let max = 0
    for (const v of p.data) max = Math.max(max, Math.abs(v))
    const scale = max / 127 || 1
    let bin = ""
    for (const v of p.data) bin += String.fromCharCode(Math.round(v / scale) & 255)
    return { scale, data: btoa(bin) }
  })
  return { config: model.config, chars: chars.join(""), tensors }
}

export function unpackModel(packed: PackedGPT): GPT {
  const model = new GPT(packed.config, rng(0))
  model.parameters().forEach((p, i) => {
    const bin = atob(packed.tensors[i].data)
    if (bin.length !== p.size) throw new Error("saved model does not fit this shape")
    for (let j = 0; j < p.size; j++) p.data[j] = ((bin.charCodeAt(j) << 24) >> 24) * packed.tensors[i].scale
  })
  return model
}
