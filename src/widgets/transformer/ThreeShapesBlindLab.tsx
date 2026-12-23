import * as React from "react"
import { cn } from "jim-learn/kit/lib"
import { Button, Lab, LabControls, LabNote, LabStage, Source, trace } from "@/lab"
import { KINDS, KIND_NAME, NEW_QUESTIONS, RUNS, order, size, text, visible, weights, type Kind } from "./three-shapes-data"

/*
 * transformer/three-shapes: three trained models of the same task, names hidden. The reader sees each one's answer
 * and which positions each position may read, says which shape it is, and then sees names and trained weights.
 */

const CARD = ["甲", "乙", "丙"]

export function Grid({ kind, w, label }: { kind: Kind; w: number[][] | null; label: string }) {
  const n = size(kind)
  return (
    <svg viewBox={`0 0 ${n} ${n}`} className="aspect-square w-full" style={{ maxWidth: `${n * 1}rem` }} role="img" aria-label={label}>
      {Array.from({ length: n * n }, (_, i) => {
        const r = Math.floor(i / n)
        const c = i % n
        const seen = visible(kind, r, c)
        return (
          <rect
            key={i}
            x={c + 0.05}
            y={r + 0.05}
            width={0.9}
            height={0.9}
            fill={seen ? (w ? trace.data : "var(--muted-foreground)") : "var(--muted)"}
            opacity={seen && w ? 0.12 + 0.88 * Math.min(1, w[r][c]) : 1}
          />
        )
      })}
    </svg>
  )
}

export function ThreeShapesBlindLab() {
  const [round, setRound] = React.useState(0)
  const [guess, setGuess] = React.useState<(Kind | null)[]>([null, null, null])
  const [open, setOpen] = React.useState(false)
  const kase = round % RUNS.cases.length
  const { input, outputs } = RUNS.cases[kase]
  const kinds = order(round)
  const right = kinds.filter((k, i) => guess[i] === k).length
  const answered = guess.every(Boolean)
  const next = () => {
    setRound((r) => r + 1)
    setGuess([null, null, null])
    setOpen(false)
  }
  return (
    <Lab title="认一认：谁是谁" actions={<Source kind="precomputed" detail="三个小 Transformer，脚本 scripts/data/transformer/three-shapes-train.py，种子 1，各训 1500 步" />}>
      <LabStage>
        <p className="text-small">
          任务：把 {RUNS.n} 个字倒着写。这一局的输入：<span className="font-medium text-foreground">{text(input)}</span>
        </p>
        <div className="@container mt-3">
          <ol className="grid gap-4 @[36rem]:grid-cols-3">
            {kinds.map((kind, i) => (
              <li key={i} className="flex flex-col gap-2" data-card={i}>
                <div className="text-small">
                  <span className="font-semibold text-foreground">模型{CARD[i]}</span>
                  <span className="ml-2 text-muted-foreground">输出 {text(outputs[kind])}</span>
                </div>
                <Grid kind={kind} w={open ? weights(kase, kind) : null} label={`模型${CARD[i]}的可见范围：${size(kind)} 行 ${size(kind)} 列`} />
                <div role="group" aria-label={`模型${CARD[i]}是哪一种`} className="flex flex-wrap gap-1.5">
                  {KINDS.map((k) => (
                    <Button key={k} size="sm" variant={guess[i] === k ? "primary" : "secondary"} aria-pressed={guess[i] === k} disabled={open} onClick={() => setGuess((g) => g.map((v, j) => (j === i ? k : v)))}>
                      {KIND_NAME[k]}
                    </Button>
                  ))}
                </div>
                {open && (
                  <p className={cn("text-small", guess[i] === kind ? "text-foreground" : "text-muted-foreground")}>
                    是<span className="font-semibold">{KIND_NAME[kind]}</span>
                    {guess[i] ? (guess[i] === kind ? "，猜中" : "，没猜中") : ""}。{RUNS.models[kind].params} 个参数，{RUNS.models[kind].tested} 道测试题对了 {Math.round(RUNS.models[kind].accuracy * RUNS.models[kind].tested)} 道，其中 {NEW_QUESTIONS} 道训练时没出现过。
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
      </LabStage>
      <LabControls>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={open || !answered} onClick={() => setOpen(true)}>
            揭晓
          </Button>
          <Button size="sm" variant="secondary" disabled={open} onClick={() => setOpen(true)}>
            直接看答案
          </Button>
          <Button size="sm" variant="secondary" onClick={next}>
            下一局
          </Button>
        </div>
      </LabControls>
      <LabNote>
        {open
          ? `${guess.some(Boolean) ? `这一局认对 ${right} 个。` : ""}现在格子的浓淡是训练出来的注意力权重（各头各层平均）。编码加解码的下半截有两套权重，各自加起来是 1。灰底格子是结构上读不到的。`
          : "每张图：一行是一个在读的位置，一列是被读的位置，有颜色表示读得到。先数一数图有几行几列，再看哪一块是空的。"}
      </LabNote>
    </Lab>
  )
}
