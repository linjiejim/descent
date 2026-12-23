import * as React from "react"
import { Button, Lab, LabNote, LabStage, Source, trace } from "@/lab"
import { HEADS, answerProb, headName, patchPrompts, patched, run, type Tiny } from "./circuits-core"
import { useTiny } from "./use-tiny"

export const LAB_TITLE = "换回一个头，再试两个头"
const pc = (x: number) => `${(x * 100).toFixed(1)}%`

/** One head's attention on one prompt: row = the position reading, column = the position read. */
export function AttMatrix({ att, chars, label }: { att: Float32Array; chars: string[]; label: string }) {
  const T = chars.length
  const c = 200 / T
  return (
    <svg viewBox="-20 -20 224 224" className="w-full max-w-64" role="img" aria-label={label}>
      {chars.map((ch, i) => (
        <g key={i} fontSize={12} fill="var(--foreground)">
          <text x={-10} y={i * c + c / 2 + 4} textAnchor="middle">{ch}</text>
          <text x={i * c + c / 2} y={-7} textAnchor="middle">{ch}</text>
        </g>
      ))}
      {Array.from({ length: T * T }, (_, k) => (
        <rect key={k} x={(k % T) * c} y={Math.floor(k / T) * c} width={c - 1} height={c - 1} fill={trace.data} opacity={0.06 + 0.94 * att[k]} />
      ))}
    </svg>
  )
}

function Patch({ tiny }: { tiny: Tiny }) {
  const p = React.useMemo(() => patchPrompts(tiny), [tiny])
  const clean = React.useMemo(() => run(tiny, p.clean), [tiny, p])
  const broken = React.useMemo(() => run(tiny, p.broken), [tiny, p])
  const [head, setHead] = React.useState<number | null>(null)
  const after = React.useMemo(() => (head === null ? null : patched(tiny, head)), [tiny, head])
  const pair = React.useMemo(() => patched(tiny, 0, 2), [tiny])
  const answer = tiny.tok.chars[p.answer]
  const text = (ids: number[]) => ids.map((i) => tiny.tok.chars[i])
  return (
    <LabStage>
      <div className="flex flex-col items-center gap-3 text-small">
        <p className="m-0">
          原串 <strong className="font-medium">{text(p.clean).join(" ")}</strong> → 「{answer}」<span className="tabular">{pc(answerProb(clean, p.answer))}</span>
        </p>
        <p className="m-0">
          改坏的串（开头换成「{p.other}」） <strong className="font-medium">{text(p.broken).join(" ")}</strong> → 「{answer}」<span className="tabular">{pc(answerProb(broken, p.answer))}</span>
        </p>
        <p className="m-0 font-medium">跑改坏的串，但把一个头的输出换成原串里的：换哪个？</p>
        <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="换回哪个头">
          {HEADS.map((h) => (
            <Button key={h} size="sm" variant={head === h ? "primary" : "secondary"} aria-pressed={head === h} onClick={() => setHead(h)}>
              头 {headName(h)}
            </Button>
          ))}
        </div>
        {head !== null && after !== null && (
          <>
            <p className="m-0 text-heading tabular" aria-live="polite">
              换回头 {headName(head)}：「{answer}」{pc(after)}
            </p>
            {(head === 0 || head === 2) && (
              <LabNote>
                一起换回头 {headName(0)} 和 {headName(2)}，「{answer}」的概率是 <span className="tabular">{pc(pair)}</span>。
              </LabNote>
            )}
            <div className="flex w-full flex-col items-center gap-1">
              <AttMatrix att={clean.att[head]} chars={text(p.clean)} label={`头 ${headName(head)} 在原串上的注意力`} />
              <p className="m-0 text-muted-foreground">头 {headName(head)} 在原串上的注意力：每一行是正在读的位置，颜色越深，从那一列取得越多。</p>
            </div>
          </>
        )}
        {head === null && <LabNote>选一个头看结果。</LabNote>}
      </div>
    </LabStage>
  )
}

export function CircuitsPatchLab() {
  const t = useTiny()
  return (
    <Lab title={LAB_TITLE} hint="分别选 1.1 和 1.3，和一起换的结果比一比。" actions={<Source kind="live" detail="同一个两层小模型。换的是选中的头在每个位置交出的数。一对提示词的结果，换一对可能不一样。" />}>
      {t.tiny ? <Patch tiny={t.tiny} /> : <LabNote tone={t.error ? "bad" : undefined}>{t.error ? `模型没有载入：${t.error}` : "载入小模型…"}</LabNote>}
    </Lab>
  )
}
