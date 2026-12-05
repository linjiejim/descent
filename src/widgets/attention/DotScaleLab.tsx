import * as React from "react"
import { cn } from "jim-learn/kit/lib"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, SwitchField, trace } from "@/lab"
import { rng, softmaxVec } from "@/engine"
import { fmt } from "./qkv-shared"

/*
 * Why divide by √d_k, without the small model: random queries and keys whose numbers are independent with mean 0
 * and variance 1 (the paper's assumption; here each number is uniform over 256 evenly spaced levels, scaled to
 * variance 1, which meets it and is cheap to draw). Their dot products have variance d_k; unscaled, softmax over a
 * handful of keys piles nearly all the weight on one as d_k grows.
 *
 * One seeded pool of vectors at the largest dimension, drawn once (four numbers per random draw, one byte each); a
 * smaller d_k uses the first d_k numbers of each. 3000 independent pairs for the variance (at d_k = 1 its estimate is
 * within a few percent; 500 pairs could miss by more than a tenth), 100 queries with 8 keys each for the softmax.
 * Pool: 6900 vectors × 512 bytes = 3.5 MB; a slider move at 512 is about 2 million multiply-adds.
 */

const PAIRS = 3000
const TRIALS = 100
const KEYS = 8
export const MAX_D = 512
const VECTORS = 2 * PAIRS + TRIALS * (1 + KEYS)

/** Bytes 0…255 centred and divided by their standard deviation √((256² − 1) / 12): mean 0, variance 1. */
const LEVEL_VAR = (256 * 256 - 1) / 12

let pool: Uint8Array | null = null
function levels(): Uint8Array {
  if (pool) return pool
  const r = rng(1706)
  pool = new Uint8Array(VECTORS * MAX_D)
  for (let i = 0; i < pool.length; i += 4) {
    const bits = Math.floor(r.next() * 4294967296)
    for (let b = 0; b < 4 && i + b < pool.length; b++) pool[i + b] = (bits >>> (8 * b)) & 255
  }
  return pool
}

/** The dot product of vectors a and b, first d numbers, each number (level − 127.5) / √LEVEL_VAR. */
function dotPrefix(P: Uint8Array, a: number, b: number, d: number): number {
  let s = 0
  for (let i = 0; i < d; i++) s += (P[a * MAX_D + i] - 127.5) * (P[b * MAX_D + i] - 127.5)
  return s / LEVEL_VAR
}

export function measure(d: number) {
  const P = levels()
  let sum = 0
  let sq = 0
  for (let i = 0; i < PAIRS; i++) {
    const s = dotPrefix(P, 2 * i, 2 * i + 1, d)
    sum += s
    sq += s * s
  }
  const mean = sum / PAIRS
  const variance = sq / PAIRS - mean * mean
  let maxRaw = 0
  let maxScaled = 0
  let sample = { raw: [] as number[], scaled: [] as number[] }
  for (let t = 0; t < TRIALS; t++) {
    const q = 2 * PAIRS + t * (1 + KEYS)
    const dots = Array.from({ length: KEYS }, (_, j) => dotPrefix(P, q, q + 1 + j, d))
    const raw = softmaxVec(dots)
    const scaled = softmaxVec(dots.map((x) => x / Math.sqrt(d)))
    maxRaw += Math.max(...raw) / TRIALS
    maxScaled += Math.max(...scaled) / TRIALS
    if (t === 0) sample = { raw, scaled }
  }
  return { variance, maxRaw, maxScaled, sample }
}

export function DotScaleLab() {
  const [d, setD] = React.useState(64)
  const [divide, setDivide] = React.useState(false)
  const dd = React.useDeferredValue(d)
  const m = React.useMemo(() => measure(dd), [dd])
  const weights = divide ? m.sample.scaled : m.sample.raw
  const top = divide ? m.maxScaled : m.maxRaw
  return (
    <Lab
      title="维度越大，点积的波动越大"
      hint={`随机的 q 和 k：每个分量独立、均值 0、方差 1。拖维度，看 ${PAIRS} 个点积的方差，和一个查询在 ${KEYS} 个键上的 softmax。`}
      onReset={() => {
        setD(64)
        setDivide(false)
      }}
      actions={<Source kind="live" detail={`随机向量在你的浏览器里用固定种子生成，点积、方差和 softmax 都是当场算的；最大权重的平均取自 ${TRIALS} 次抽样。和这节课的小模型无关。`} />}
    >
      <LabStage>
        <p className="mb-1.5 text-caption text-faint-foreground">一个查询在 {KEYS} 个键上的权重{divide ? `（除以 √${dd}）` : "（不缩放）"}</p>
        <ul className="flex h-24 items-end gap-1.5" aria-label={`${KEYS} 个键上的权重`}>
          {weights.map((w, i) => (
            <li key={i} className="flex h-full flex-1 flex-col justify-end" aria-label={`第 ${i + 1} 个键 ${fmt(w)}`}>
              <span className={cn("block w-full rounded-t-xs")} style={{ height: `${Math.max(1, w * 100)}%`, background: trace.fourth }} />
            </li>
          ))}
        </ul>
      </LabStage>
      <LabReadouts>
        <Readout label="点积的方差（实测）" value={fmt(m.variance)} color={trace.loss} sub={`理论值 ${dd}`} />
        <Readout label="最大权重的平均（不缩放）" value={fmt(m.maxRaw)} />
        <Readout label={`最大权重的平均（除以 √${dd}）`} value={fmt(m.maxScaled)} color={trace.fourth} />
      </LabReadouts>
      <LabControls columns={2}>
        <SliderField label="维度 dₖ" value={d} onChange={(v) => setD(Math.round(v))} min={1} max={MAX_D} log format={(v) => `${Math.round(v)}`} color={trace.data} />
        <SwitchField label="除以 √dₖ" hint="上面的柱子换成缩放后的权重" checked={divide} onChange={setDivide} />
      </LabControls>
      <LabNote tone={!divide && top > 0.9 ? "warn" : "neutral"}>
        {divide
          ? `除以 √${dd} 以后，点积的方差是 ${fmt(m.variance / dd)}，最大的权重平均 ${fmt(m.maxScaled)}。拖一拖维度：这个数基本不随维度变。`
          : top > 0.9
            ? `${dd} 维时点积的方差约 ${fmt(m.variance)}，不缩放的话最大的权重平均 ${fmt(top)}：softmax 几乎只看一个键。`
            : `${dd} 维时点积的方差约 ${fmt(m.variance)}。不缩放，最大的权重平均 ${fmt(top)}。`}
      </LabNote>
    </Lab>
  )
}
