import { cn } from "jim-learn/kit/lib"
import { trace } from "@/lab"
import { decodeExample, evaluate, type QkvWeights, type Run } from "./qkv-task"
import { TEST_ROWS } from "./qkv-weights"
import { fmt } from "./qkv-shared"

/*
 * The question's attention weights over the row, as bars, and what the model gives. Shared by the 「拆坏」 and
 * 「少一套」 experiments of attention/qkv.
 */

export function AttentionBars({ tokens, run, target, answer }: { tokens: string[]; run: Run; target: number; answer: number }) {
  const w = run.head.weights
  const right = run.pred === answer
  return (
    <div className="flex flex-col gap-1.5 text-small">
      <p className="text-caption text-faint-foreground">提问位置的权重</p>
      <ul className="flex flex-col gap-1" aria-label="提问位置在各位置上的权重">
        {tokens.map((tok, j) => (
          <li key={j} className="grid grid-cols-[3rem_1fr_3rem] items-center gap-2">
            <span className={cn("tabular", j === target ? "font-medium text-foreground" : "text-muted-foreground")}>{tok}</span>
            <span className="h-2.5 rounded-full bg-muted" aria-hidden>
              <span className="block h-full rounded-full" style={{ width: `${Math.max(0, Math.min(1, w[j])) * 100}%`, background: trace.fourth }} />
            </span>
            <span className="tabular text-right">{fmt(w[j])}</span>
          </li>
        ))}
      </ul>
      <p className="mt-1">
        预测 <span className="tabular font-semibold" style={{ color: right ? undefined : trace.error }}>{run.pred}</span>
        <span className="text-muted-foreground">
          （概率 {fmt(run.probs[run.pred])}），正确答案 {answer}，{right ? "对了" : "错了"}
        </span>
      </p>
    </div>
  )
}

/** The shipped test rows, decoded once. */
export const TEST = {
  unseen: TEST_ROWS.unseen.map(decodeExample),
  heldOutPairs: TEST_ROWS.heldOutPairs.map(decodeExample),
}

/** Accuracy and mean weight on the asked entry over both test sets (about 2 × 1000 forward passes, a few ms). */
export function scoreOnTests(w: QkvWeights, swap: Parameters<typeof evaluate>[2] = {}) {
  return { unseen: evaluate(w, TEST.unseen, swap), heldOutPairs: evaluate(w, TEST.heldOutPairs, swap) }
}

export type Scores = ReturnType<typeof scoreOnTests>

export const percent = (v: number) => `${(v * 100).toFixed(v === 1 || v === 0 ? 0 : 1)}%`
