import * as React from "react"
import { Button, ControlField, Input, Lab, LabControls, LabNote, LabStage, Segmented, Source } from "@/lab"
import { ModelGate } from "../start/ModelGate"
import type { PlayModel } from "../start/play-model"
import { PICKS, POOL_MIN, FAR_RANK, hits, makeLesson, makeRound, ranking, roundChar, rowOf, type Lesson, type Round } from "./embedding-table"
import { Row } from "./EmbeddingTableRow"

/*
 * 「猜邻居」: pick three of six characters whose rows are nearest the asked one's, then see the real ranking.
 * Three of the six are the true nearest rows; the other three stand next to the character often in the poems but
 * rank far down in the table. Nothing about the ranking is on screen until the reader hands in or gives up.
 */

export const LAB_TITLE = "猜邻居"
export const REVEAL_LABEL = "揭晓"
export const ANSWER_LABEL = "直接看答案"
export const NEXT_LABEL = "换一局"
export const NEVER_LABEL = "看一个训练里没出现过的字"
export const INPUT_LABEL = "自己输入一个字"
/** Below this many occurrences the page warns that the row says little. */
const RARE = 10

/** What the revealed round means, in the round's own numbers. */
export function note(l: Lesson, round: Round, picked: readonly string[], gaveUp: boolean): { tone: "neutral" | "warn"; text: string } {
  const seen = l.counts.train.get(round.ch) ?? 0
  const far = round.choices.filter((c) => !round.answer.includes(c.ch))
  const mine = gaveUp ? "" : `这一局你中了 ${hits(round, picked)} 个（随手挑，平均中 1.5 个）。`
  if (seen === 0) {
    const worst = Math.min(...round.choices.filter((c) => round.answer.includes(c.ch)).map((c) => c.cos))
    return { tone: "warn", text: `${mine}「${round.ch}」在训练语料里一次都没出现。它最近的三行余弦相似度都不低于 ${worst.toFixed(3)}，对应的字训练时也很少或从没出现过：这种「近」读不出意思。` }
  }
  if (seen < RARE) return { tone: "warn", text: `${mine}「${round.ch}」在训练语料里只出现 ${seen} 次。出现这么少的字，近邻名单别当成字义。` }
  const beside = far.filter((c) => c.beside > 0)
  const why = beside.length ? `和「${round.ch}」挨着出现过的${beside.map((c) => `「${c.ch}」（${c.beside} 次）`).join("")}，在表里排第 ${beside.map((c) => c.rank).join("、")}。` : ""
  return { tone: "neutral", text: `${mine}${why}` }
}

function Game({ play }: { play: PlayModel }) {
  const l = React.useMemo(() => makeLesson(play), [play])
  const [n, setN] = React.useState(0)
  const [custom, setCustom] = React.useState<string | null>(null)
  const [picked, setPicked] = React.useState<string[]>([])
  const [done, setDone] = React.useState<"no" | "handed" | "gave-up">("no")
  const [when, setWhen] = React.useState<"after" | "before">("after")
  const [tally, setTally] = React.useState({ rounds: 0, hits: 0 })
  const [draft, setDraft] = React.useState("")
  const ch = custom ?? roundChar(l, n)
  const round = React.useMemo(() => makeRound(l, ch), [l, ch])
  const id = l.table.id.get(ch)!
  const seen = l.counts.train.get(ch) ?? 0
  const never = l.table.chars.find((c) => !/[，。\n]/.test(c) && !l.counts.train.get(c))!
  const table = when === "after" ? l.table : l.initial
  const near = React.useMemo(() => ranking(table, id).slice(0, 5), [table, id])
  const typed = Array.from(draft)[0]
  const unknown = typed !== undefined && !l.table.id.has(typed)
  const clear = () => (setPicked([]), setDone("no"), setWhen("after"))
  const ask = (c: string | null) => (setCustom(c), clear())
  const next = () => (setN(n + 1), setDraft(""), ask(null))
  const reveal = () => {
    setDone("handed")
    setTally({ rounds: tally.rounds + 1, hits: tally.hits + hits(round, picked) })
  }
  const toggle = (c: string) => setPicked(picked.includes(c) ? picked.filter((p) => p !== c) : picked.length < PICKS ? [...picked, c] : picked)
  const v = done === "no" ? null : note(l, round, picked, done === "gave-up")

  return (
    <>
      <LabStage>
        <div className="flex flex-wrap items-baseline gap-x-3">
          <p className="m-0 text-heading font-medium">「{ch}」</p>
          <p className="m-0 text-small text-muted-foreground tabular">
            表里第 {id} 行。训练语料里出现 {seen} 次。
          </p>
        </div>
        <div className="mt-2">
          <Row values={rowOf(table, id)} label={`「${ch}」${when === "before" ? "训练前" : "训练后"}这一行`} />
          <p className="mt-1 mb-0 text-caption text-muted-foreground">{when === "before" ? "训练前" : "训练后"}这一行的 {l.table.C} 个数：蓝是正，橙是负，越浓离 0 越远。</p>
        </div>
        <p className="mt-3 mb-1 text-small">
          哪 {PICKS} 个字的行，和它的行方向最接近？{done === "no" && `（已选 ${picked.length}/${PICKS}）`}
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="候选的字">
          {round.choices.map((c) => (
            <Button key={c.ch} size="sm" variant={picked.includes(c.ch) ? "primary" : "secondary"} aria-pressed={picked.includes(c.ch)} disabled={done !== "no"} onClick={() => toggle(c.ch)}>
              {c.ch}
            </Button>
          ))}
        </div>
      </LabStage>
      <LabControls columns={1}>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={done !== "no" || picked.length < PICKS} onClick={reveal}>
            {REVEAL_LABEL}
          </Button>
          <Button size="sm" variant="secondary" disabled={done !== "no"} onClick={() => setDone("gave-up")}>
            {ANSWER_LABEL}
          </Button>
          <Button size="sm" variant="secondary" onClick={next}>
            {NEXT_LABEL}
          </Button>
          <Button size="sm" variant="secondary" disabled={ch === never} onClick={() => (setDraft(""), ask(never))}>
            {NEVER_LABEL}
          </Button>
          <Input
            aria-label={INPUT_LABEL}
            placeholder={INPUT_LABEL}
            className="h-8 w-36"
            value={draft}
            onChange={(e) => {
              const c = Array.from(e.target.value).slice(-1).join("")
              setDraft(c)
              if (c && l.table.id.has(c) && !/[，。\s]/.test(c)) ask(c)
            }}
          />
        </div>
        {unknown && <p className="m-0 mt-1 text-caption text-muted-foreground">「{typed}」不在这个模型的词表里，没有它的行。</p>}
      </LabControls>
      {v && (
        <>
          <LabStage plain>
            <table className="w-full text-small tabular">
              <thead className="text-left text-muted-foreground">
                <tr>
                  <th className="py-1 font-medium">候选</th>
                  <th className="font-medium">训练后第几近</th>
                  <th className="font-medium">余弦相似度</th>
                  <th className="text-right font-medium">和「{ch}」挨着几次</th>
                </tr>
              </thead>
              <tbody>
                {[...round.choices]
                  .sort((a, b) => a.rank - b.rank)
                  .map((c) => (
                    <tr key={c.ch} className="border-t">
                      <td className="py-1">
                        {c.ch}
                        {picked.includes(c.ch) && <span className="text-caption text-muted-foreground">（你选的）</span>}
                      </td>
                      <td className={round.answer.includes(c.ch) ? "font-medium" : "text-muted-foreground"}>第 {c.rank}</td>
                      <td>{c.cos.toFixed(3)}</td>
                      <td className="text-right">{c.beside}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <ControlField label="最近的 5 行">
                <Segmented
                  aria-label="训练前或训练后"
                  size="sm"
                  value={when}
                  onValueChange={(w) => setWhen(w as "after" | "before")}
                  options={[
                    { value: "after", label: "训练后" },
                    { value: "before", label: "训练前" },
                  ]}
                />
              </ControlField>
            </div>
            <ul className="m-0 mt-2 grid list-none gap-1 p-0 text-small tabular">
              {near.map((h) => (
                <li key={h.id} className="grid grid-cols-[1.6rem_1fr_3.2rem] items-center gap-2">
                  <span className="font-medium">{h.ch}</span>
                  <Row values={rowOf(table, h.id)} label={`「${h.ch}」这一行`} />
                  <span className="text-right text-muted-foreground">{h.cos.toFixed(3)}</span>
                </li>
              ))}
            </ul>
          </LabStage>
          <LabNote tone={v.tone}>
            {when === "before" ? `训练前这张表是随机数：「${ch}」最近的 5 个字是随手排出来的，余弦相似度也低。` : v.text}
          </LabNote>
        </>
      )}
      {!v && <LabNote>{tally.rounds ? `到现在 ${tally.rounds} 局，一共中 ${tally.hits} 个。` : "挑满三个，再揭晓。"}</LabNote>}
      <p className="m-0 px-4 pb-3 text-caption text-muted-foreground">
        换一局从训练语料里出现至少 {POOL_MIN} 次的 {l.pool.length} 个字里轮着出题（第一局是「月」）。六个候选里三个是表里最近的，另外三个是诗里常和它挨着、但在表里排到 {FAR_RANK} 名以外的字（不够时随机补）。
      </p>
    </>
  )
}

export function EmbeddingTableGuessLab() {
  return (
    <Lab
      title={LAB_TITLE}
      hint="先挑三个，再看向量表里的真实排名。"
      actions={<Source kind="live" detail="权重是离线训练好的唐诗小 GPT（scripts/data/start/train-play.ts，种子 1）的向量表；余弦相似度和排名在你的浏览器里当场算。训练前的表用同一个种子重新生成。" />}
    >
      <ModelGate>{(play) => <Game play={play} />}</ModelGate>
    </Lab>
  )
}
