import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabStage, Source, trace } from "@/lab"
import { ROUNDS, other, shuffled } from "./position-rounds"
import { distance, distribution, topK, type Kind, type Models, type Next } from "./position-model"
import { usePositionModels } from "./usePositionModels"

/*
 * 「哪个带位置向量」: two models that differ only in having position vectors read a line and the same characters
 * shuffled (all but the last). The reader sees both models' five likeliest next characters for both inputs, says
 * which one has position vectors, then finds out. Every number is a forward pass in the browser.
 */

export const LAB_TITLE = "哪个带位置向量"
export const PICK_LABEL = ["甲带位置向量", "乙带位置向量"]
export const ANSWER_LABEL = "直接看答案"
export const NEXT_LABEL = "换一局"
export const SIDES = ["甲", "乙"]

export interface Side {
  kind: Kind
  before: Next[]
  after: Next[]
  /** Total variation distance between the two full distributions. */
  moved: number
}

export interface Played {
  original: string
  mixed: string
  sides: [Side, Side]
}

export function play(models: Models, round: number): Played {
  const r = ROUNDS[round]
  const mixed = shuffled(r.text, r.seed)
  const side = (kind: Kind): Side => {
    const m = models[`${r.layers}-${kind}`]
    const a = distribution(m, r.text)
    const b = distribution(m, mixed)
    return { kind, before: topK(m, a), after: topK(m, b), moved: distance(a, b) }
  }
  return { original: r.text, mixed, sides: [side(r.first), side(other(r.first))] }
}

/** Below this the two distributions are the same numbers (what is left is float rounding in the sum). */
export const SAME = 1e-5

export const pct = (p: number) => `${(p * 100).toFixed(1)}%`
export const showChar = (c: string) => (c === "\n" ? "换行" : c)

export function verdict(round: number, p: Played, pick: number | null): { tone: "good" | "warn" | "neutral"; text: string } {
  const r = ROUNDS[round]
  const at = p.sides.findIndex((s) => s.kind === "pos")
  const pos = p.sides[at]
  const none = p.sides[1 - at]
  const head = `${pick === null ? "" : pick === at ? "判断对了。" : "这一局判断反了。"}带位置向量的是${SIDES[at]}。`
  const tone = pick === null ? "neutral" : pick === at ? "good" : "warn"
  if (r.layers === 1) {
    return {
      tone,
      text: `${head}${SIDES[1 - at]}没有位置向量：打乱以后，它对每个字的概率和原来一样。这个单层模型在最后一个位置读前文，是按权重把各位置的内容加起来，前面的字换了次序，加起来还是那些。${SIDES[at]}的分布变了：打乱前后两个分布有 ${pct(pos.moved)} 不重合。`,
    }
  }
  return {
    tone,
    text: `${head}这一局是两层，没有位置向量的${SIDES[1 - at]}也变了：打乱前后两个分布有 ${pct(none.moved)} 不重合，带位置向量的那个是 ${pct(pos.moved)}。因果掩码让第一层里每个位置看到的前文不一样长、不一样多，打乱前文，第二层读到的就不是同一批东西了。所以两层时，光看「变没变」分不出来。`,
  }
}

function Bars({ items, label }: { items: Next[]; label: string }) {
  return (
    <div>
      <p className="mb-1 text-caption text-muted-foreground">{label}</p>
      <ul className="flex flex-col gap-1" aria-label={label}>
        {items.map((n) => (
          <li key={n.ch} className="flex items-center gap-2 text-small">
            <span className="w-8 shrink-0 text-center text-heading">{showChar(n.ch)}</span>
            <span className="relative h-2.5 min-w-0 flex-1 rounded-xs bg-muted">
              <span className="absolute inset-y-0 left-0 rounded-xs" style={{ width: `${Math.max(1, n.p * 100)}%`, background: trace.data }} />
            </span>
            <span className="w-12 shrink-0 text-right tabular">{pct(n.p)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function PositionBlindLab() {
  const state = usePositionModels()
  const [round, setRound] = React.useState(0)
  const [pick, setPick] = React.useState<number | null>(null)
  const [shown, setShown] = React.useState(false)
  const [score, setScore] = React.useState({ right: 0, judged: 0 })
  const played = React.useMemo(() => (state.status === "ready" ? play(state.models, round) : null), [state, round])
  const done = shown || pick !== null

  const choose = (i: number) => {
    if (!played || done) return
    setPick(i)
    setScore((s) => ({ right: s.right + (played.sides[i].kind === "pos" ? 1 : 0), judged: s.judged + 1 }))
  }
  const next = () => {
    setRound((round + 1) % ROUNDS.length)
    setPick(null)
    setShown(false)
  }
  const v = done && played ? verdict(round, played, pick) : null

  return (
    <Lab
      title={LAB_TITLE}
      hint="每局两个层数相同的小模型，读同一句话，再读打乱字序的同一批字。它们只差一样：有没有位置向量。判断哪个有。"
      actions={<Source kind="live" detail="四个以字为 token 的小 GPT（单层、两层，各有带和不带位置向量两个），在《全唐诗》五言绝句上训练，脚本 scripts/data/tokens/position.py，种子 1337，各 1500 步。权重离线训好，前向计算在你的浏览器里做。" />}
    >
      <LabStage>
        {played ? (
          <div className="@container flex flex-col gap-3">
            <p className="text-small text-muted-foreground">
              第 {round + 1} / {ROUNDS.length} 局，{ROUNDS[round].layers === 1 ? "单层" : "两层"}，带因果掩码（每个位置只能看自己和前面的）。给出下一个字的概率，列前 5 名。
            </p>
            <dl className="flex flex-col gap-1 text-heading">
              <div className="flex gap-3">
                <dt className="w-16 shrink-0 text-small text-muted-foreground">原句</dt>
                <dd>{played.original}▁</dd>
              </div>
              <div className="flex gap-3">
                <dt className="w-16 shrink-0 text-small text-muted-foreground">打乱后</dt>
                <dd>{played.mixed}▁</dd>
              </div>
            </dl>
            <p className="text-caption text-muted-foreground">打乱的是最后一个字前面的部分，最后一个字不动。</p>
            <div className="grid gap-5 @lg:grid-cols-2">
              {played.sides.map((s, i) => (
                <section key={i} aria-label={`模型${SIDES[i]}`} className="flex flex-col gap-3">
                  <p className="text-heading font-medium">
                    模型{SIDES[i]}
                    {done ? <span className="ml-2 text-small font-normal text-muted-foreground">{s.kind === "pos" ? "带位置向量" : "不带位置向量"}</span> : null}
                  </p>
                  <Bars items={s.before} label="读原句" />
                  <Bars items={s.after} label="读打乱后" />
                </section>
              ))}
            </div>
          </div>
        ) : (
          <LabNote tone={state.status === "error" ? "bad" : "neutral"}>{state.status === "error" ? state.error : "载入中…"}</LabNote>
        )}
      </LabStage>
      <LabControls columns={1}>
        <div className="flex flex-wrap items-center gap-2">
          {PICK_LABEL.map((label, i) => (
            <Button key={label} size="sm" variant={pick === i ? "primary" : "secondary"} disabled={!played || done} onClick={() => choose(i)}>
              {label}
            </Button>
          ))}
          <Button size="sm" variant="secondary" disabled={!played || done} onClick={() => setShown(true)}>
            {ANSWER_LABEL}
          </Button>
          <Button size="sm" variant="secondary" disabled={!played} onClick={next}>
            {NEXT_LABEL}
          </Button>
          <span className="text-small text-muted-foreground tabular">
            判对 {score.right} / {score.judged}
          </span>
        </div>
      </LabControls>
      {v ? <LabNote tone={v.tone}>{v.text}</LabNote> : <LabNote>看两个模型打乱前后的条形，再判断。</LabNote>}
    </Lab>
  )
}
