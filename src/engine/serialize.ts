/**
 * Saving and loading a GPT's weights as one binary blob (an ArrayBuffer, transferable to and from the worker,
 * storable in IndexedDB or as a .bin file under public/data/).
 *
 * Format, version 1 (all integers and floats little-endian):
 *   bytes 0–3     ASCII "DSNT"
 *   bytes 4–7     uint32 version = 1
 *   bytes 8–11    uint32 H = byte length of the header
 *   bytes 12…     H bytes of UTF-8 JSON:
 *                   { config: GPTConfig, tokenizer?: { chars: string[] }, meta?: object,
 *                     tensors: [{ name, shape, offset }] }   offset counts float32s from the start of the data
 *   then 0–3 zero bytes so the data starts on a multiple of 4
 *   then every tensor's float32 values, in header order
 */
import { GPT, type GPTConfig } from "./gpt.ts"
import { rng } from "./rng.ts"
import { CharTokenizer } from "./tokenizer.ts"

const MAGIC = "DSNT"
const VERSION = 1

export interface WeightsHeader {
  config: GPTConfig
  tokenizer?: { chars: string[] }
  /** anything else worth keeping with the weights: training step, loss, seed, corpus name */
  meta?: Record<string, unknown>
  tensors: { name: string; shape: number[]; offset: number }[]
}

export function saveWeights(model: GPT, extra: { tokenizer?: CharTokenizer; meta?: Record<string, unknown> } = {}): ArrayBuffer {
  const tensors: WeightsHeader["tensors"] = []
  let offset = 0
  for (const [name, t] of model.params) {
    tensors.push({ name, shape: [...t.shape], offset })
    offset += t.size
  }
  const header: WeightsHeader = { config: model.config, tensors }
  if (extra.tokenizer) header.tokenizer = extra.tokenizer.toJSON()
  if (extra.meta) header.meta = extra.meta
  const json = new TextEncoder().encode(JSON.stringify(header))
  const dataStart = Math.ceil((12 + json.length) / 4) * 4
  const buf = new ArrayBuffer(dataStart + offset * 4)
  const bytes = new Uint8Array(buf)
  for (let i = 0; i < 4; i++) bytes[i] = MAGIC.charCodeAt(i)
  const view = new DataView(buf)
  view.setUint32(4, VERSION, true)
  view.setUint32(8, json.length, true)
  bytes.set(json, 12)
  const data = new Float32Array(buf, dataStart, offset)
  for (const [i, t] of [...model.params.values()].entries()) data.set(t.data, tensors[i].offset)
  return buf
}

export interface LoadedWeights {
  header: WeightsHeader
  state: Record<string, Float32Array>
  model: GPT
  tokenizer: CharTokenizer | null
}

export function loadWeights(buf: ArrayBuffer): LoadedWeights {
  const bytes = new Uint8Array(buf)
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3])
  if (magic !== MAGIC) throw new Error("not a Descent weights file")
  const view = new DataView(buf)
  const version = view.getUint32(4, true)
  if (version !== VERSION) throw new Error(`weights file version ${version}, this engine reads ${VERSION}`)
  const H = view.getUint32(8, true)
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(12, 12 + H))) as WeightsHeader
  const dataStart = Math.ceil((12 + H) / 4) * 4
  const total = (buf.byteLength - dataStart) / 4
  const data = new Float32Array(buf, dataStart, total)
  const state: Record<string, Float32Array> = {}
  for (const t of header.tensors) {
    const n = t.shape.reduce((a, b) => a * b, 1)
    state[t.name] = data.slice(t.offset, t.offset + n)
  }
  const model = new GPT(header.config, rng(0))
  model.loadStateDict(state)
  return { header, state, model, tokenizer: header.tokenizer ? CharTokenizer.fromJSON(header.tokenizer) : null }
}
