import * as React from "react"
import { Button, Lab, LabNote, LabStage, Source, trace } from "@/lab"
import { HEADS, copyScore, headName, testStrings, type Tiny } from "./circuits-core"
import { useTiny } from "./use-tiny"

export const LAB_TITLE = "关掉一个头，找出干活的"
export const TRIES = 5
export const STRINGS = 48
/** A head counts as one of the workers when leaving it out alone costs at least this share of the score. */
export const WORKER = 0.3

export const workers = (full: number, without: number[]) => without.map((v, h) => ({ h, v })).filter((x) => x.v < full * (1 - WORKER)).map((x) => x.h)
const pc = (x: number) => `${(x * 100).toFixed(1)}%`

export function Example({ tiny, ids, copy }: { tiny: Tiny; ids: number[]; copy: number[] }) {
  return (
    <p className="m-0 flex flex-wrap justify-center gap-1 text-heading" aria-label="一个测试串">
      {ids.map((id, i) => (
        <span key={i} className={`rounded-sm px-1 ${copy.includes(i - 1) ? "bg-muted font-medium underline" : ""}`}>
          {tiny.tok.chars[id]}
        </span>
      ))}
    </p>
  )
}

function Hunt({ tiny }: { tiny: Tiny }) {
  const strings = React.useMemo(() => testStrings(tiny, STRINGS), [tiny])
  const full = React.useMemo(() => copyScore(tiny, strings), [tiny, strings])
  const [off, setOff] = React.useState<number[]>([])
  const [log, setLog] = React.useState<{ heads: number[]; score: number }[]>([])
  const [guess, setGuess] = React.useState<number[]>([])
  const [shown, setShown] = React.useState<number[] | null>(null)
  const toggle = (list: number[], h: number) => (list.includes(h) ? list.filter((x) => x !== h) : [...list, h].sort((a, b) => a - b))
  const measure = () => setLog((l) => [...l, { heads: off, score: copyScore(tiny, strings, new Set(off)) }])
  const reveal = () => setShown(HEADS.map((h) => copyScore(tiny, strings, new Set([h]))))
  const right = shown ? workers(full, shown) : []
  const same = shown && guess.length === right.length && guess.every((h) => right.includes(h))
  const again = () => {
    setOff([])
    setLog([])
    setGuess([])
    setShown(null)
  }
  const buttons = (label: string, picked: number[], set: (v: number[]) => void, disabled: boolean) => (
    <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label={label}>
      {HEADS.map((h) => (
        <Button key={h} size="sm" variant={picked.includes(h) ? "primary" : "secondary"} aria-pressed={picked.includes(h)} disabled={disabled} onClick={() => set(toggle(picked, h))}>
          头 {headName(h)}
        </Button>
      ))}
    </div>
  )
  return (
    <LabStage>
      <div className="flex flex-col items-center gap-3 text-small">
        <Example tiny={tiny} ids={strings[0].ids} copy={strings[0].copy} />
        <p className="m-0 text-muted-foreground">带底色的字前面见过。模型猜对它们的平均概率（48 个串）：什么都不关 <strong className="tabular font-medium text-foreground">{pc(full)}</strong></p>
        <p className="m-0 font-medium">选要关掉的头，量一次（还剩 <span className="tabular">{TRIES - log.length}</span> 次）</p>
        {buttons("要关掉的头", off, setOff, shown !== null || log.length >= TRIES)}
        <Button size="sm" variant="secondary" disabled={off.length === 0 || log.length >= TRIES || shown !== null} onClick={measure}>
          量一次
        </Button>
        {log.length > 0 && (
          <ul className="m-0 flex w-full max-w-md list-none flex-col gap-1 p-0" aria-live="polite">
            {log.map((r, i) => (
              <li key={i} className="m-0 grid grid-cols-[9rem_1fr_4rem] items-center gap-2">
                <span>关 {r.heads.map(headName).join("、")}</span>
                <span className="h-3 rounded-sm bg-muted">
                  <span className="block h-3 rounded-sm" style={{ width: `${(r.score / full) * 100}%`, background: trace.data }} />
                </span>
                <span className="tabular text-right">{pc(r.score)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="m-0 font-medium">指认：单独关掉就坏事的头有哪几个？</p>
        {buttons("你指认的头", guess, setGuess, shown !== null)}
        {!shown ? (
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={guess.length === 0} onClick={reveal}>
              交卷
            </Button>
            <Button size="sm" variant="ghost" onClick={reveal}>
              直接看答案
            </Button>
          </div>
        ) : (
          <>
            <LabNote tone={same || guess.length === 0 ? undefined : "warn"}>
              单独关掉后掉三成以上的是：{right.length ? right.map((h) => `头 ${headName(h)}`).join("、") : "一个也没有"}。{guess.length === 0 ? "" : same ? "和你指认的一样。" : "和你指认的不一样。"}
            </LabNote>
            <p className="m-0 tabular">{shown.map((v, h) => `关 ${headName(h)}：${pc(v)}`).join("　")}</p>
            <Button size="sm" variant="secondary" onClick={again}>
              再来一遍
            </Button>
          </>
        )}
      </div>
    </LabStage>
  )
}

export function CircuitsLab() {
  const t = useTiny()
  return (
    <Lab title={LAB_TITLE} hint="这个小模型只会一件事：一串字又出现一遍时，跟着抄。八个注意力头里，是谁在干？" actions={<Source kind="live" detail="专门为本课离线训的两层、每层 4 个头的小模型（scripts/data/interpretability/circuits-train.py，种子 1），训练数据是随机字串。不是写诗那个模型：写诗模型在这类串上几乎不会照抄。关掉 = 让这个头交出的数全是 0。" />}>
      {t.tiny ? <Hunt tiny={t.tiny} /> : <LabNote tone={t.error ? "bad" : undefined}>{t.error ? `模型没有载入：${t.error}` : "载入小模型（约 0.4 MB）…"}</LabNote>}
    </Lab>
  )
}
