import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabStage, Segmented, Source, trace } from "@/lab"
import type { PlayModel } from "../start/play-model"
import { DRAFTER_LABEL, DraftGate, type Drafters } from "./SpeculativeDraft"
import { percent, distance, firstCharExact, firstCharShares, targetProbs, type DrafterId, type Rule } from "./speculative-core"

export const CHECK_TITLE = "抽很多次，分布变了没有"
export const RULE_LABEL: Record<Rule, string> = { paper: "原论文的规则", fromP: "拒了从 p 里重抽", keepAll: "草稿全收" }
export const CHECK_CONTEXT = "春风"
export const DRAWS = [1000, 10000, 100000] as const
export const SHOWN = 6

/** The characters worth looking at: the likeliest ones for the large model, then those the drafter overrates most. */
export function watched(p: Float32Array, q: Float32Array, skip: number, n = SHOWN): number[] {
  const byP = Array.from(p.keys()).filter((i) => i !== skip).sort((a, b) => p[b] - p[a]).slice(0, n)
  const over = Array.from(q.keys()).filter((i) => i !== skip && !byP.includes(i)).sort((a, b) => q[b] - p[b] - (q[a] - p[a])).slice(0, 2)
  return [...byP, ...over]
}

function Board({ play, drafters }: { play: PlayModel; drafters: Drafters }) {
  const [draft, setDraft] = React.useState<DrafterId>("table")
  const [rule, setRule] = React.useState<Rule>("paper")
  const [n, setN] = React.useState<number>(DRAWS[1])
  const ids = React.useMemo(() => [play.nl, ...play.tok.encode(CHECK_CONTEXT)], [play])
  const p = React.useMemo(() => targetProbs(play.model, ids, 1)[0], [play, ids])
  const q = React.useMemo(() => drafters[draft](ids), [drafters, draft, ids])
  const shares = React.useMemo(() => firstCharShares(p, q, rule, n, 3), [p, q, rule, n])
  const chars = watched(p, q, play.nl)
  const top = Math.max(...chars.map((i) => Math.max(p[i], shares[i], q[i])))
  const d = distance(p, shares)
  const exact = React.useMemo(() => distance(p, firstCharExact(p, q, rule)), [p, q, rule])

  return (
    <>
      <LabStage>
        <p className="m-0 mb-3 text-small text-muted-foreground">「{CHECK_CONTEXT}」后面那一个字。灰条是逐字生成应有的概率 p，彩条是这套办法抽出来的比例；右边是草稿给的 q。</p>
        <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label="各个字的比例">
          {chars.map((i) => (
            <li key={i} className="m-0 grid grid-cols-[1rem_1fr] sm:grid-cols-[2rem_1fr_13rem] items-center gap-2 text-small tabular">
              <span className="font-medium">{play.tok.chars[i]}</span>
              <span className="flex flex-col gap-0.5">
                <span className="block h-2 rounded-sm" style={{ width: `${(p[i] / top) * 100}%`, background: "var(--muted-foreground)", opacity: 0.5 }} />
                <span className="block h-2 rounded-sm" style={{ width: `${(shares[i] / top) * 100}%`, background: rule === "paper" ? trace.good : trace.error }} />
              </span>
              <span className="col-start-2 text-right text-muted-foreground sm:col-start-3">
                p {percent(p[i])} · 抽到 {percent(shares[i])} · q {percent(q[i])}
              </span>
            </li>
          ))}
        </ul>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="拒绝和接受的规则">
          <Segmented aria-label="规则" size="sm" value={rule} onValueChange={(v) => setRule(v as Rule)} options={(["paper", "fromP", "keepAll"] as const).map((r) => ({ value: r, label: RULE_LABEL[r] }))} />
        </ControlField>
        <ControlField label="草稿用什么">
          <Segmented aria-label="草稿用什么" size="sm" value={draft} onValueChange={(v) => setDraft(v as DrafterId)} options={(["table", "gpt"] as const).map((x) => ({ value: x, label: DRAFTER_LABEL[x] }))} />
        </ControlField>
        <ControlField label="抽多少次">
          <Segmented aria-label="抽多少次" size="sm" value={String(n)} onValueChange={(v) => setN(Number(v))} options={DRAWS.map((x) => ({ value: String(x), label: x.toLocaleString("en-US") }))} />
        </ControlField>
      </LabControls>
      <LabNote tone={rule === "paper" ? undefined : "warn"}>
        这次总差距是 {percent(d)}。抽得越多，抽样误差通常越小，总差距会趋近 {percent(exact)}。
        {rule === "paper" ? "趋近 0，说明分布相同。" : "这条规则改变了分布，差距不会消失。"}
        把全部 {play.tok.vocabSize.toLocaleString("en-US")} 个字的抽中比例和 p 逐个相减，取绝对值相加再除以 2，就是总差距。一个字多出的概率在别处少了，直接相加会算两遍。
      </LabNote>
    </>
  )
}

export function SpeculativeCheckLab() {
  return (
    <Lab
      title={CHECK_TITLE}
      hint="换规则、换抽的次数，对照灰条和彩条。"
      actions={<Source kind="live" detail="在浏览器里按每种规则抽「春风」后面的一个字很多次（种子 3），和大模型对这个字的概率比。只看第一个字；两个字的联合分布由测试抽样核对。" />}
    >
      <DraftGate>{(play, drafters) => <Board play={play} drafters={drafters} />}</DraftGate>
    </Lab>
  )
}
