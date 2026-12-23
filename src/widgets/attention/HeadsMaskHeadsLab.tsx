import * as React from "react"
import { cn } from "jim-learn/kit/lib"
import { Button, Lab, LabControls, LabNote, LabStage, Source } from "@/lab"
import { ModelGate } from "@/widgets/start/ModelGate"
import type { PlayModel } from "@/widgets/start/play-model"
import { HeadsMaskMap, mapLabels } from "./HeadsMaskMap"
import { BATCH, BATCHES, PROMPT, SENTENCE, batchPoems, heldOut, ids, poemLoss, writeOn } from "./heads-mask-data"
import { allHeads, headName, run, type HeadKey } from "./heads-mask-model"

/*
 * Experiment 1 of attention/heads-mask: the eight attention maps of the poem model for one sentence, and a switch
 * on each head. The loss on a batch of held-out poems is computed for whatever is switched off, one poem per task
 * so the page keeps answering.
 */

const keyOf = (batch: number, off: Iterable<HeadKey>) => `${batch}|${[...off].sort().join(",")}`
const f2 = (v: number) => v.toFixed(2)
const signed = (v: number) => `${v >= 0.005 ? "+" : ""}${f2(v)}`

/** Loss of every requested combination, computed one after another; results are kept. */
function useLosses(play: PlayModel, batch: number, wanted: HeadKey[][]) {
  const [losses, setLosses] = React.useState<Record<string, number>>({})
  const next = wanted.find((off) => losses[keyOf(batch, off)] === undefined)
  const key = next ? keyOf(batch, next) : null
  React.useEffect(() => {
    if (key === null) return
    const [b, list] = key.split("|")
    const off = new Set((list ? list.split(",") : []) as HeadKey[])
    const poems = batchPoems(play, Number(b))
    let i = 0
    let sum = 0
    let n = 0
    let timer = setTimeout(function tick() {
      const l = poemLoss(play, poems[i], off)
      sum += l.sum
      n += l.n
      if (++i === poems.length) setLosses((m) => ({ ...m, [key]: sum / n }))
      else timer = setTimeout(tick, 0)
    }, 0)
    return () => clearTimeout(timer)
  }, [play, key])
  return { losses, busy: key !== null }
}

/** The sentences the maps can show: the course's line, then first lines of held-out poems. */
function sentences(play: PlayModel): string[] {
  const held = heldOut(play.corpus.poems.length)
  return [SENTENCE, ...[0, 1, 2].map((i) => play.corpus.poems[held[i]][2].slice(0, 12))]
}

function Ready({ play }: { play: PlayModel }) {
  const heads = React.useMemo(() => allHeads(play.model), [play])
  const lines = React.useMemo(() => sentences(play), [play])
  const [batch, setBatch] = React.useState(0)
  const [line, setLine] = React.useState(0)
  const [off, setOff] = React.useState<HeadKey[]>([])
  const [picked, setPicked] = React.useState<HeadKey>("0:0")
  const [singles, setSingles] = React.useState(false)

  const wanted = React.useMemo(() => [[], off, ...(singles ? heads.map((h) => [h]) : [])], [off, singles, heads])
  const { losses, busy } = useLosses(play, batch, wanted)
  const base = losses[keyOf(batch, [])]
  const now = losses[keyOf(batch, off)]

  const text = lines[line]
  const input = React.useMemo(() => ids(play, text), [play, text])
  const full = React.useMemo(() => run(play.model, input), [play, input])
  const cut = React.useMemo(() => run(play.model, input, { off: new Set(off) }), [play, input, off])
  const written = React.useMemo(() => writeOn(play, new Set(off)), [play, off])

  const T = input.length
  const nHead = play.model.config.nHead
  /** whether this head's map differs from the one with every head on */
  const changed = (l: number, h: number) => cut.att[l].subarray(h * T * T, (h + 1) * T * T).some((w, i) => Math.abs(w - full.att[l][h * T * T + i]) > 0.01)
  const toggle = (k: HeadKey) => setOff((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]))
  const [pl, ph] = picked.split(":").map(Number)

  return (
    <>
      <LabStage>
        <div className="flex flex-col gap-3 text-small">
          {play.model.blocks.map((_, l) => (
            <div key={l}>
              <p className="m-0 mb-1 text-caption text-muted-foreground">第 {l + 1} 层的四个头</p>
              <ul className="m-0 grid list-none grid-cols-4 gap-2 p-0">
                {Array.from({ length: nHead }, (_, h) => {
                  const k = heads[l * nHead + h]
                  const isOff = off.includes(k)
                  const single = losses[keyOf(batch, [k])]
                  return (
                    <li key={k} className="flex min-w-0 flex-col items-center gap-1">
                      <button type="button" className={cn("w-full cursor-pointer rounded-sm border p-0.5", picked === k ? "border-foreground" : "border-transparent")} aria-pressed={picked === k} aria-label={`放大看${headName(k)}`} onClick={() => setPicked(k)}>
                        <HeadsMaskMap att={cut.att[l]} head={h} T={T} title={`${headName(k)}的注意力图`} className={cn("block w-full", isOff && "opacity-25")} />
                      </button>
                      <Button size="sm" variant={isOff ? "primary" : "secondary"} aria-pressed={isOff} aria-label={`关掉${headName(k)}`} onClick={() => toggle(k)}>
                        {isOff ? "已关" : "关掉"}
                      </Button>
                      <span className="tabular text-caption text-muted-foreground">
                        {single !== undefined && base !== undefined ? `单关 ${signed(single - base)}` : !isOff && changed(l, h) ? "图变了" : "　"}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
          <div className="mx-auto w-full max-w-80">
            <p className="m-0 mb-1 text-caption text-muted-foreground">
              放大：{headName(picked)}{off.includes(picked) ? "（已关，它交出的那一份是 0）" : ""}。每一行是一个位置在读，颜色越深权重越大。
            </p>
            <HeadsMaskMap att={cut.att[pl]} head={ph} T={T} labels={mapLabels(text)} title={`${headName(picked)}在「${text}」上的注意力图`} className="block w-full" />
          </div>
        </div>
      </LabStage>
      <LabControls>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => setLine((i) => (i + 1) % lines.length)}>
            图换一句
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setSingles(true)} disabled={singles}>
            八个头各单关一次
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setBatch((b) => (b + 1) % BATCHES)}>
            换一批诗
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setOff([])} disabled={off.length === 0}>
            全部打开
          </Button>
        </div>
        <p className="m-0 text-small" aria-live="polite">
          第 {batch + 1} 批 {BATCH} 首没训练过的诗上的损失：全开 <span className="tabular font-semibold">{base === undefined ? "…" : f2(base)}</span>
          {off.length > 0 && (
            <>
              ，关掉 {off.length} 个头后 <span className="tabular font-semibold">{now === undefined ? "…" : f2(now)}</span>
              {base !== undefined && now !== undefined && <span className="tabular">（{signed(now - base)}）</span>}
            </>
          )}
        </p>
        <p className="m-0 text-small">
          这样接着写「{PROMPT}」（每次挑概率最高的字）：<span className="font-medium">{written || "（直接换行，什么也没写）"}</span>
        </p>
      </LabControls>
      <LabNote>{busy ? "正在算损失…" : "损失越大，猜下一个字猜得越差。关头是训练好以后动手关，没有重新训练。"}</LabNote>
    </>
  )
}

export function HeadsMaskHeadsLab() {
  const [round, setRound] = React.useState(0)
  return (
    <Lab
      title="八个头，一个一个关"
      hint="点图放大看，按「关掉」把那个头交出的那一份清零，看留出诗上的损失变多少。"
      onReset={() => setRound((r) => r + 1)}
      actions={<Source kind="live" detail="序章的写诗小模型（2 层、每层 4 个头、宽 64），权重由 scripts/data/start/train-play.ts 按种子 1 训练。注意力图和损失在你的浏览器里现场算；留出的诗是它没训练过的 366 首，每批 96 首。" />}
    >
      <ModelGate>{(play) => <Ready key={round} play={play} />}</ModelGate>
    </Lab>
  )
}
