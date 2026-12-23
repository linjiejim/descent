import * as React from "react"
import { Button, Lab, LabNote, LabReadouts, LabStage, Readout, Source } from "@/lab"
import { ModelGate } from "../start/ModelGate"
import type { PlayModel } from "../start/play-model"
import { ASKED, CHOICES, UNIFORM_BITS, choices, fromShares, gamePoems, guessBits, modelGuess, trainCounts, type TrainCounts } from "./next-token-core"
import { bits2, pct } from "./next-token-format"

export const LAB_TITLE = "你来当一回语言模型"

/*
 * 「你来当一回语言模型」: a held-out quatrain is shown up to a blank; the reader spreads shares over six characters
 * (number keys or clicks), submits, and sees the true character, their own probabilities next to the small 唐诗
 * GPT's, and both scored in bits (−log2). Five blanks a poem. The model runs in the browser.
 */

/** Most shares one character can take. */
const MAX_SHARE = 20

interface Score {
  you: number
  model: number
}

function Game({ play }: { play: PlayModel }) {
  const counts = React.useMemo<TrainCounts>(() => trainCounts(play.corpus), [play])
  const poems = React.useMemo(() => gamePoems(play.corpus.poems, counts), [play, counts])
  const [round, setRound] = React.useState(0)
  const [blank, setBlank] = React.useState(0)
  const [shares, setShares] = React.useState<number[]>(() => Array(CHOICES).fill(0))
  /** null while guessing; "scored" or "peek" once the answer is on screen */
  const [shown, setShown] = React.useState<null | "scored" | "peek">(null)
  const [scores, setScores] = React.useState<Score[]>([])

  const poem = poems[round % poems.length]
  const [author, title, text] = play.corpus.poems[poem]
  const chars = React.useMemo(() => Array.from(text), [text])
  const k = ASKED[blank]
  const options = React.useMemo(() => choices(play.corpus.poems, counts, poem, k), [play, counts, poem, k])
  const truth = options.indexOf(chars[k])
  const model = React.useMemo(() => (shown ? modelGuess(play, text, k, options) : null), [shown, play, text, k, options])
  const you = fromShares(shares)
  const placed = shares.reduce((a, b) => a + b, 0)
  const last = blank === ASKED.length - 1

  const add = (i: number, d: number) => {
    if (shown) return
    setShares((s) => s.map((x, j) => (j === i ? Math.max(0, Math.min(MAX_SHARE, x + d)) : x)))
  }
  const submit = () => {
    if (shown) return
    const m = modelGuess(play, text, k, options)
    setScores((s) => [...s, { you: guessBits(you, truth), model: guessBits(m, truth) }])
    setShown("scored")
  }
  const clear = () => setShares(Array(CHOICES).fill(0))
  const next = () => {
    if (last) {
      setRound((r) => r + 1)
      setBlank(0)
    } else setBlank((b) => b + 1)
    clear()
    setShown(null)
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const digit = /^(?:Digit|Numpad)([0-9])$/.exec(e.code)?.[1]
    if (digit !== undefined) {
      const n = Number(digit)
      if (n === 0 && !shown) clear()
      else if (n >= 1 && n <= CHOICES) add(n - 1, e.shiftKey ? -1 : 1)
      else return
      e.preventDefault()
    } else if (e.key === "Enter") {
      // a focused action button does its own thing on Enter; a focused choice should not take another share
      const target = e.target as HTMLElement
      if (target.tagName === "BUTTON" && !target.dataset.choice) return
      e.preventDefault()
      if (shown) next()
      else submit()
    }
  }

  const n = scores.length
  const mean = (key: keyof Score) => (n ? bits2(scores.reduce((a, s) => a + s[key], 0) / n) : "—")

  return (
    <>
      <LabStage>
        <div role="group" aria-label="猜下一个字。数字键 1 到 6 加一份，回车交卷" tabIndex={0} onKeyDown={onKeyDown} className="@container flex w-full flex-col gap-3 outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <p className="m-0 text-caption text-muted-foreground">
            留出的诗，第 <span className="tabular">{(round % poems.length) + 1}</span> 首 · 第 <span className="tabular">{blank + 1}</span> / {ASKED.length} 个空
            {shown && last ? ` · ${author}《${title}》` : ""}
          </p>
          <p className="m-0 text-heading leading-loose" aria-label="到这个空为止的诗">
            {chars.slice(0, k).join("")}
            <span className="mx-0.5 rounded border border-foreground px-1.5 font-medium">{shown ? chars[k] : "？"}</span>
            {shown && last ? chars.slice(k + 1).join("") : ""}
          </p>
          <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 @md:grid-cols-3">
            {options.map((ch, i) => (
              <li key={`${poem}-${k}-${ch}`} className={`rounded-md border p-2 ${shown && i === truth ? "border-foreground bg-muted" : ""}`}>
                <div className="flex items-center justify-between gap-2">
                  <button type="button" data-choice="1" disabled={!!shown} onClick={() => add(i, 1)} aria-label={`给「${ch}」加一份`} className="flex min-h-9 flex-1 items-baseline gap-2 text-left disabled:cursor-default">
                    <span className="text-caption text-faint-foreground tabular">{i + 1}</span>
                    <span className="text-heading font-medium">{ch}</span>
                    <span className="text-small tabular">{shown ? "" : pct(you[i])}</span>
                  </button>
                  {!shown && (
                    <Button size="sm" variant="ghost" onClick={() => add(i, -1)} disabled={shares[i] === 0} aria-label={`给「${ch}」减一份`}>
                      −
                    </Button>
                  )}
                </div>
                {shown !== "peek" && <Bar p={you[i]} color="var(--foreground)" label={shown ? `你 ${pct(you[i])}` : undefined} />}
                {shown && model && <Bar p={model[i]} color="var(--muted-foreground)" label={`模型 ${pct(model[i])}`} />}
                {shown && i === truth && <p className="m-0 text-caption">正确的字</p>}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-2">
            {shown ? (
              <Button size="sm" onClick={next}>
                {last ? "换一首" : "下一个空"}
              </Button>
            ) : (
              <>
                <Button size="sm" onClick={submit}>
                  交卷
                </Button>
                <Button size="sm" variant="secondary" onClick={clear} disabled={placed === 0}>
                  清零
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setShown("peek")}>
                  直接看答案
                </Button>
              </>
            )}
            <span className="text-caption text-muted-foreground">键盘：1–6 加一份，Shift 加数字减一份，0 清零，回车交卷或继续</span>
          </div>
        </div>
      </LabStage>
      <LabReadouts>
        <Readout label="你：平均每字" value={mean("you")} sub="比特" />
        <Readout label="模型：同样这些空" value={mean("model")} sub="比特" />
        <Readout label="六个平分" value={bits2(UNIFORM_BITS)} sub="比特" />
        <Readout label="记了分的空" value={String(n)} />
      </LabReadouts>
      <LabNote>
        {shown === "scored" && model
          ? `这一空，你给「${chars[k]}」${pct(you[truth])}，记 ${bits2(scores[n - 1].you)} 比特；模型给 ${pct(model[truth])}，记 ${bits2(scores[n - 1].model)} 比特。越低越好。`
          : shown === "peek"
            ? `直接看了答案，这一空两边都不记分。模型给「${chars[k]}」${pct(model![truth])}。`
            : placed === 0
              ? "还没押：现在交卷等于六个平分。越有把握的字，多给几份。"
              : "百分比是这个字的份数除以全部份数。没给份的字是 0%。"}
      </LabNote>
    </>
  )
}

function Bar({ p, color, label }: { p: number; color: string; label?: string }) {
  return (
    <div className="mt-1 flex items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded bg-sunken">
        <div className="h-full" style={{ width: `${p * 100}%`, background: color }} />
      </div>
      {label && <span className="w-[4.75rem] shrink-0 text-right text-caption tabular">{label}</span>}
    </div>
  )
}

export function NextTokenGameLab() {
  return (
    <Lab title={LAB_TITLE} actions={<Source kind="live" detail="模型是序章那个唐诗小 GPT（scripts/data/start/train-play.ts，种子 1），在你的浏览器里现场算。诗从训练时留出的 366 首里出。" />}>
      <ModelGate>{(play) => <Game play={play} />}</ModelGate>
    </Lab>
  )
}
