import * as React from "react"
import { cn } from "jim-learn/kit/lib"
import { Button, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Source, SwitchField, trace } from "@/lab"
import { rng } from "@/engine"
import { row, type Table } from "../representations/charvec"
import { LOAD_FAILED, useCharVec } from "../representations/useCharVec"
import { GAIN, SENTENCE, attendSentence } from "./attention-idea"

/*
 * 「换个位置」: the line 床前看月光，疑是地上霜, one character asking. Swap two characters and watch where the weights
 * go. Without position vectors they go with the characters; with them they do not quite.
 */

export const SWAP_TITLE = "换个位置，权重跟谁走"
export const ORIGINAL = SENTENCE.map((_, i) => i)
export const START_ASKER = SENTENCE.indexOf("霜")

export function sentenceVectors(t: Table): number[][] {
  return SENTENCE.map((c) => row(t, t.index.get(c)!))
}

/** How far each character's weight, and the output vector, are from what they are in the original order. */
export function compare(vectors: number[][], order: number[], asker: number, positions: boolean) {
  const now = attendSentence(vectors, order, asker, positions)
  const before = attendSentence(vectors, ORIGINAL, asker, positions)
  const weightShift = Math.max(...order.map((c, p) => Math.abs(now.weights[p] - before.weights[c])))
  const outShift = Math.max(...now.out.map((v, i) => Math.abs(v - before.out[i])))
  return { now, weightShift, outShift }
}

export function shuffled(seed: number): number[] {
  return rng(seed * 101 + 3).shuffle([...ORIGINAL])
}

/** A change too small for three decimals still reads as a change. */
export const fmtShift = (v: number) => (v < 1e-9 ? "0" : v < 0.001 ? "小于 0.001" : v.toFixed(3))

export function SwapView({ vectors }: { vectors: number[][] }) {
  const [order, setOrder] = React.useState<number[]>(ORIGINAL)
  const [asker, setAsker] = React.useState(START_ASKER)
  const [picked, setPicked] = React.useState<number | null>(null)
  const [positions, setPositions] = React.useState(false)
  const [shuffles, setShuffles] = React.useState(0)
  const { now, weightShift, outShift } = React.useMemo(() => compare(vectors, order, asker, positions), [vectors, order, asker, positions])
  const moved = order.some((c, p) => c !== p)
  const press = (p: number) => {
    if (picked === null) return setPicked(p)
    if (picked !== p) setOrder((o) => o.map((c, i) => (i === p ? o[picked] : i === picked ? o[p] : c)))
    setPicked(null)
  }
  const top = Math.max(...now.weights)
  const note = !moved
    ? `现在是原来的顺序。先记住「${SENTENCE[asker]}」给各个字的权重，再点两个字换位置。`
    : positions
      ? `加了位置编码：和原顺序相比，同一个字的权重最多变了 ${fmtShift(weightShift)}，位置也进了打分。`
      : `没加位置编码、十个字都能参与：和原顺序相比，每个字的权重原样跟着它走（最多变了 ${fmtShift(weightShift)}），输出向量也没变。这样算，看不出谁在前谁在后。`
  return (
    <Lab
      title={SWAP_TITLE}
      hint="点一个字，再点另一个字，把它们换个位置；下面选谁来提问。"
      onReset={() => {
        setOrder(ORIGINAL)
        setAsker(START_ASKER)
        setPicked(null)
        setPositions(false)
        setShuffles(0)
      }}
      actions={
        <Source
          kind="live"
          detail={`10 个字的向量来自「把意思变成坐标」那节训练出来的唐诗字向量（64 是数的个数，这批字向量都缩成单位长度，训练种子 20261208，脚本 scripts/data/representations/train_char_vectors.py）。打分是两个字向量的点积乘 ${GAIN}（加位置前点积在 −1 到 1 之间，乘一下差别才看得清，这个倍数是挑的），softmax 得权重，按权重把向量加起来，都在你的浏览器里当场算。提问的字也给自己打分。位置编码用 2017 年论文的正弦公式，缩到长度 1 再加到字向量上，相加后不再缩放。`}
        />
      }
    >
      <LabStage>
        <ul className="flex items-end gap-1" aria-label={`「${SENTENCE[asker]}」给各个字的权重`}>
          {order.map((c, p) => (
            <li key={c} className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <span className="tabular text-caption text-muted-foreground">{now.weights[p] < 0.005 ? "<0.5%" : `${Math.round(now.weights[p] * 100)}%`}</span>
              <span className="flex h-24 w-full items-end" aria-hidden>
                <span className="block w-full rounded-t-xs" style={{ height: `${Math.max(1, (now.weights[p] / top) * 100)}%`, background: c === asker ? trace.data : trace.fourth }} />
              </span>
              <button
                type="button"
                onClick={() => press(p)}
                aria-pressed={picked === p}
                aria-label={`第 ${p + 1} 位「${SENTENCE[c]}」，权重 ${(now.weights[p] * 100).toFixed(1)}%`}
                className={cn("w-full rounded-md border py-1 text-body font-medium focus-visible:outline-2 focus-visible:outline-ring", picked === p ? "bg-muted" : "bg-background")}
              >
                {SENTENCE[c]}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-caption text-faint-foreground">柱子最高的画满，数字是权重。小于 0.5% 的也参与平均。蓝色是提问的字。</p>
      </LabStage>
      <LabReadouts>
        <Readout label="与原顺序相比，同一个字权重的最大变化" value={fmtShift(weightShift)} color={trace.fourth} />
        <Readout label="与原顺序相比，输出各分量中最大的绝对差" value={fmtShift(outShift)} color={trace.second} />
      </LabReadouts>
      <LabControls columns={2}>
        <div className="col-span-full flex flex-wrap items-center gap-1.5">
          <span className="text-small text-muted-foreground">谁来提问</span>
          {SENTENCE.map((ch, c) => (
            <Button key={c} size="sm" variant={c === asker ? "primary" : "secondary"} aria-pressed={c === asker} aria-label={`让「${ch}」提问`} onClick={() => setAsker(c)}>
              {ch}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setOrder(shuffled(shuffles + 1))
              setShuffles(shuffles + 1)
              setPicked(null)
            }}
          >
            打乱顺序
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={!moved}
            onClick={() => {
              setOrder(ORIGINAL)
              setPicked(null)
            }}
          >
            回到原顺序
          </Button>
        </div>
        <SwitchField label="加位置编码" hint="每个位置的向量先加一个只由第几位决定的向量" checked={positions} onChange={setPositions} />
      </LabControls>
      <LabNote tone={positions && moved ? "warn" : "neutral"}>{note}</LabNote>
    </Lab>
  )
}

export function AttentionIdeaSwapLab() {
  const s = useCharVec()
  const vectors = React.useMemo(() => (s.status === "ready" ? sentenceVectors(s.trained) : null), [s])
  if (vectors) return <SwapView vectors={vectors} />
  return (
    <Lab title={SWAP_TITLE} actions={<Source kind="live" />}>
      <LabNote tone={s.status === "error" ? "bad" : "neutral"}>{s.status === "error" ? LOAD_FAILED : "载入字向量…"}</LabNote>
    </Lab>
  )
}
