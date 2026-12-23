/** transformer/modern-llm: the 16 trained combinations and how two of them compare. */
import raw from "../../../public/data/transformer/modern-llm/runs.json"

export type Swap = "n" | "g" | "r" | "m"
export const SWAPS: { id: Swap; from: string; to: string }[] = [
  { id: "n", from: "LayerNorm", to: "RMSNorm" },
  { id: "g", from: "GELU", to: "SwiGLU" },
  { id: "r", from: "学出来的位置向量", to: "RoPE" },
  { id: "m", from: "一个 MLP", to: "专家混合" },
]
export const RUNS = raw as unknown as {
  vocab: number
  width: number
  layers: number
  steps: number
  experts: number
  valPoems: number
  trainPoems: number
  combos: Record<string, { params: number; val: Record<string, number> }>
}

export const keyOf = (on: Iterable<Swap>) => {
  const set = new Set(on)
  return SWAPS.filter((s) => set.has(s.id)).map((s) => s.id).join("") || "base"
}

export function stats(key: string) {
  const c = RUNS.combos[key]
  const vals = Object.keys(c.val).sort().map((k) => c.val[k])
  return { params: c.params, vals, mean: vals.reduce((a, b) => a + b, 0) / vals.length, min: Math.min(...vals), max: Math.max(...vals) }
}

/** Against the original, seed for seed: did this combination come out lower every time, higher every time, or both? */
export function verdict(key: string): "base" | "lower" | "higher" | "mixed" {
  if (key === "base") return "base"
  const a = stats(key).vals
  const b = stats("base").vals
  if (a.every((v, i) => v < b[i])) return "lower"
  if (a.every((v, i) => v > b[i])) return "higher"
  return "mixed"
}
