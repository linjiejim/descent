import * as React from "react"
import { rng, type Rng } from "@/engine"
import { Button, ControlField, Input, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, Source, prefersReducedMotion } from "@/lab"
import { pct } from "./format"
import { NextBars, PoemGrid, PoemLegend, type Origin } from "./parts"
import { PICK_LABEL, PRESETS, START_OPENING } from "./play-config"
import { MAX_OPENING, MAX_POEM, canGrow, charLabel, lines, modelLines, nextProbs, pick, poemName, poemText, readOpening, topCandidates, type PickMode, type PlayModel } from "./play-model"
import { ModelGate } from "./ModelGate"
import { PLAY_NUMBERS } from "./play-numbers"

/*
 * 「给它开个头」: the reader types an opening; the model gives every character it knows a probability of coming
 * next (the bars: the eight most likely, then all the rest as one bar); the reader adds one character at a time,
 * drawn by the model's probabilities, the most likely one, or picked by hand from the bars. Every finished line is
 * looked up in the corpus. Weights trained offline (scripts/data/start/train-play.ts); every number here is
 * computed in the browser from them.
 */

export const LAB_TITLE = "给它开个头，一个字一个字往下接"
/** How many bars. */
export const TOP_K = 8
/** Milliseconds between characters when it finishes a poem by itself. */
const FILL_MS = 110

export const SOURCE_DETAIL = (
  <>
    模型参数（权重）是离线训练好的：课程引擎在 Node 里训练，脚本 scripts/data/start/train-play.ts，种子 1，语料是 public/data/corpus/tang-wujue.json 里四句、每句五个字的诗（文件叫它五言绝句，只按字数挑，没查平仄）。页面上每个字的概率、接哪个字，都在你的浏览器里用这份权重当场算。「诗集里有没有这一句」是拿写完的句子和诗集的 {PLAY_NUMBERS.poems} 首逐句比出来的，要一字不差才算有；「写完的句子」指至少有一个接上的字、又以逗号或句号收尾的句子，你自己输入的整句不算，你替它挑的字算；出处只列这份语料里的一条记录，同一首诗收录了不止一次的只留第一次出现的那条，作者、题目可能和课本不一样。
  </>
)

export interface Added {
  id: number
  origin: Exclude<Origin, "you">
}

export interface NextState {
  opening: { ids: number[]; text: string; dropped: string[] }
  added: Added[]
  mode: PickMode
}

/** The plain-words state. Exported for the tests. */
export function nextNote(play: PlayModel, s: NextState): { tone: "neutral" | "good" | "warn"; text: string } {
  const ids = [...s.opening.ids, ...s.added.map((a) => a.id)]
  const { text, ended } = poemText(play, ids)
  const drop = s.opening.dropped.length > 0 ? `「${s.opening.dropped.join("")}」不在它能接的 ${play.tok.vocabSize} 个字里，跳过了。` : ""
  if (ended) {
    const done = modelLines(play, text, s.opening.text.length)
    const found = done.filter((l) => l.found.length > 0).length
    return { tone: "good", text: `${drop}它接了一个换行：这首到这里结束。它写完的 ${done.length} 句，${found === 0 ? "诗集里一句也没有" : `诗集里原样有的 ${found} 句`}。` }
  }
  if (!canGrow(play, ids)) return { tone: "neutral", text: `${drop}已经 ${MAX_POEM} 个字了，到这里为止。按「退一个字」或「重来」。` }
  const last = lines(play, text).filter((l) => l.closed).at(-1)
  const justClosed = last && last.end === Array.from(text).length - 1 && last.end > s.opening.text.length && s.added.length > 0
  if (justClosed) {
    const where = last.found.length > 0 ? `诗集里原样有这一句，例如${poemName(play, last.found[0])}${last.found.length > 1 ? `，共 ${last.found.length} 首` : ""}。` : `诗集的 ${play.corpus.count} 首里没有这一句。`
    return { tone: drop ? "warn" : "neutral", text: `${drop}写完一句「${last.text}」：${where}` }
  }
  const top = topCandidates(play, nextProbs(play, ids), 1)[0]
  const lead = s.added.length === 0 ? "它给能接的每个字都算了一个接在后面的概率" : `接上「${charLabel(play.tok.chars[s.added[s.added.length - 1].id])}」以后，前文长了一个字，概率全部重算`
  const greedy = s.mode === "greedy" ? "「挑最高的」每次都接这个字。" : ""
  return { tone: drop ? "warn" : "neutral", text: `${drop}${lead}：现在排第一的是「${charLabel(top.ch)}」，${pct(top.p)}。${greedy}` }
}

export function NextCharLab() {
  return (
    <Lab title={LAB_TITLE} hint="改开头，按「接一个字」，程序按下面选的办法挑字；也可以点前 8 个字里的一根柱子，自己替它挑。" actions={<Source kind="live" detail={SOURCE_DETAIL} />}>
      <ModelGate>{(play) => <Ready play={play} />}</ModelGate>
    </Lab>
  )
}

function Ready({ play }: { play: PlayModel }) {
  const [raw, setRaw] = React.useState(START_OPENING)
  const [added, setAdded] = React.useState<Added[]>([])
  const [mode, setMode] = React.useState<PickMode>("sample")
  const [filling, setFilling] = React.useState(false)
  const runs = React.useRef(1)
  const random = React.useRef<Rng>(rng(1))
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  const opening = React.useMemo(() => readOpening(play, raw), [play, raw])
  const ids = React.useMemo(() => [...opening.ids, ...added.map((a) => a.id)], [opening, added])
  const probs = React.useMemo(() => nextProbs(play, ids), [play, ids])
  const top = React.useMemo(() => topCandidates(play, probs, TOP_K), [play, probs])
  const rest = Math.max(0, 1 - top.reduce((a, c) => a + c.p, 0))
  const grow = canGrow(play, ids)
  const { text, ended } = poemText(play, ids)
  const poemLines = lines(play, text)
  const done = modelLines(play, text, opening.text.length)
  const note = nextNote(play, { opening, added, mode })

  const stop = React.useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setFilling(false)
  }, [])
  React.useEffect(() => stop, [stop])

  /** A fresh start: nothing added, a new random stream (the first draws use rng(1), then 2, 3… so a reload replays the same draws). */
  const restart = React.useCallback(() => {
    stop()
    runs.current += 1
    random.current = rng(runs.current)
    setAdded([])
  }, [stop])

  const add = (a: Added[]) => setAdded((prev) => [...prev, ...a])
  const step = () => {
    if (!grow) return
    add([{ id: pick(probs, mode, random.current), origin: "model" }])
  }
  const finish = () => {
    if (!grow) return
    if (prefersReducedMotion()) {
      const out: Added[] = []
      const cur = [...ids]
      while (canGrow(play, cur)) {
        const id = pick(nextProbs(play, cur), mode, random.current)
        cur.push(id)
        out.push({ id, origin: "model" })
      }
      add(out)
      return
    }
    setFilling(true)
    const cur = [...ids]
    const tick = () => {
      if (!canGrow(play, cur)) return stop()
      const id = pick(nextProbs(play, cur), mode, random.current)
      cur.push(id)
      add([{ id, origin: "model" }])
      timer.current = setTimeout(tick, FILL_MS)
    }
    tick()
  }

  const origins: Origin[] = [...opening.ids.map(() => "you" as const), ...added.map((a) => a.origin)]
  const chars = Array.from(text)
  const shown = origins.slice(0, chars.length)

  return (
    <>
      <LabStage>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <PoemGrid chars={chars} origins={shown} lines={poemLines} next={grow} ended={ended} label={`开头「${opening.text}」，现在是「${text}」`} />
            <PoemLegend origins={shown} found={poemLines.some((l) => l.found.length > 0)} />
          </div>
          {grow ? (
            <div className="flex flex-col gap-1">
              <p className="m-0 text-small font-medium">下一个字的概率（前 {TOP_K} 个）</p>
              <NextBars top={top} rest={rest} restCount={play.tok.vocabSize - TOP_K} onPick={(id) => !filling && add([{ id, origin: "picked" }])} disabled={filling} />
            </div>
          ) : (
            <p className="m-0 text-center text-small text-muted-foreground">{ended ? "这首结束了。按「退一个字」可以回到结束之前，或者按「重来」。" : "到上限了。"}</p>
          )}
        </div>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label={`开头（最多 ${MAX_OPENING} 个字）`}>
          <div className="flex flex-col gap-2">
            <Input
              value={raw}
              maxLength={MAX_OPENING}
              aria-label="开头"
              onChange={(e) => {
                stop()
                setRaw(e.target.value)
                setAdded([])
              }}
            />
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <Button
                  key={p}
                  size="sm"
                  variant={raw === p ? "secondary" : "ghost"}
                  onClick={() => {
                    stop()
                    setRaw(p)
                    setAdded([])
                  }}
                >
                  {p}
                </Button>
              ))}
            </div>
          </div>
        </ControlField>
        <ControlField label="挑字的办法">
          <Segmented aria-label="挑字的办法" size="sm" value={mode} onValueChange={(v) => {
              stop()
              setMode(v as PickMode)
            }} options={(["sample", "greedy"] as const).map((m) => ({ value: m, label: PICK_LABEL[m] }))} />
        </ControlField>
        <ControlField label="往下接" className="col-span-full">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={step} disabled={!grow || filling}>
              接一个字
            </Button>
            <Button size="sm" variant="secondary" onClick={finish} disabled={!grow || filling}>
              接完这首
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                stop()
                setAdded((prev) => prev.slice(0, -1))
              }}
              disabled={added.length === 0}
            >
              退一个字
            </Button>
            <Button size="sm" variant="ghost" onClick={restart} title="清掉接出的字，保留开头，换一组随机数">
              重来
            </Button>
          </div>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="它接了" value={<span className="tabular">{added.filter((a) => a.origin === "model" && a.id !== play.nl).length} 个字</span>} sub={added.some((a) => a.origin === "picked" && a.id !== play.nl) ? `另有你替它挑的 ${added.filter((a) => a.origin === "picked" && a.id !== play.nl).length} 个` : undefined} />
        <Readout label="下一个字排第一的" value={grow ? <span className="tabular">「{charLabel(top[0].ch)}」{pct(top[0].p)}</span> : "—"} />
        <Readout label="它写完的句子" value={<span className="tabular">{done.length} 句</span>} sub={`诗集里原样有的 ${done.filter((l) => l.found.length > 0).length} 句`} />
      </LabReadouts>
      <LabNote tone={note.tone}>{note.text}</LabNote>
    </>
  )
}
