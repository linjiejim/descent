import * as React from "react"
import { rng, type Rng } from "@/engine"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, Source } from "@/lab"
import { FOUND_COLOR, ORIGIN_COLOR } from "./parts"
import { PICK_LABEL, PRESETS, TEN_OPENING } from "./play-config"
import { MAX_POEM, ROWS, canGrow, modelLines, nextProbs, pick, poemName, poemText, readOpening, tenSummary, type PickMode, type PlayModel, type TenSummary } from "./play-model"
import { SOURCE_DETAIL } from "./NextCharLab"
import { ModelGate } from "./ModelGate"

/*
 * 「同一个开头，接十次」: ten poems from one opening, each drawn with its own random stream (batch k uses rng(k)
 * forked once per poem, the same streams manyPoems uses, so the text can quote what the first batch shows). Each
 * finished line is looked up in the corpus. Written a character at a time in slices of a few milliseconds, so the
 * page never stalls; switching to 「挑最高的」 gives ten identical poems.
 */

export const TEN_TITLE = "同一个开头，接十次"
/** Milliseconds of model work per slice before the page gets the thread back. */
const SLICE_MS = 8

/** The plain-words state once all ten are written. Exported for the tests. */
export function tenNote(s: TenSummary, mode: PickMode): string {
  const same =
    s.distinct === 1
      ? mode === "greedy"
        ? "十首一模一样：每一步都挑概率最高的字，同一个开头只有一种接法。"
        : "十首一模一样。"
      : `十首里有 ${s.distinct} 种不同的写法。`
  const found = s.found === 0 ? `它写完的 ${s.lines} 句，诗集里一句也没有。` : `它写完的 ${s.lines} 句里，诗集里原样有的 ${s.found} 句（画了线），别的都没有。`
  return `${same}${found}`
}

export function TenTimesLab() {
  return (
    <Lab title={TEN_TITLE} hint="换开头、换挑法，或者按「再接十次」。画线的句子，诗集里原样有。" actions={<Source kind="live" detail={SOURCE_DETAIL} />}>
      <ModelGate>{(play) => <Ready play={play} />}</ModelGate>
    </Lab>
  )
}

function Ready({ play }: { play: PlayModel }) {
  const [openingRaw, setOpeningRaw] = React.useState(TEN_OPENING)
  const [mode, setMode] = React.useState<PickMode>("sample")
  const [batch, setBatch] = React.useState(1)
  const opening = React.useMemo(() => readOpening(play, openingRaw), [play, openingRaw])
  const [poems, setPoems] = React.useState<number[][]>(() => Array.from({ length: ROWS }, () => [...opening.ids]))

  // write the ten poems a few characters at a time
  React.useEffect(() => {
    const root = rng(batch)
    const streams: Rng[] = Array.from({ length: ROWS }, () => root.fork())
    const rows = Array.from({ length: ROWS }, () => [...opening.ids])
    setPoems(rows.map((r) => [...r]))
    let row = 0
    let handle: ReturnType<typeof setTimeout> | null = null
    const slice = () => {
      const t0 = performance.now()
      while (row < ROWS && performance.now() - t0 < SLICE_MS) {
        if (!canGrow(play, rows[row])) {
          row++
          continue
        }
        rows[row].push(pick(nextProbs(play, rows[row]), mode, streams[row]))
      }
      setPoems(rows.map((r) => [...r]))
      if (row < ROWS) handle = setTimeout(slice, 16)
    }
    handle = setTimeout(slice, 0)
    return () => {
      if (handle) clearTimeout(handle)
    }
  }, [play, opening, mode, batch])

  const writing = poems.some((p) => canGrow(play, p))
  const summary = tenSummary(play, poems, opening.text.length)

  return (
    <>
      <LabStage>
        <ol className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label="十次接出来的诗">
          {poems.map((p, i) => (
            <PoemRow key={i} n={i + 1} play={play} ids={p} openingLength={opening.text.length} />
          ))}
        </ol>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="开头" className="col-span-full">
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <Button key={p} size="sm" variant={openingRaw === p ? "secondary" : "ghost"} onClick={() => setOpeningRaw(p)}>
                {p}
              </Button>
            ))}
          </div>
        </ControlField>
        <ControlField label="挑字的办法">
          <Segmented aria-label="十次都用的挑字办法" size="sm" value={mode} onValueChange={(v) => setMode(v as PickMode)} options={(["sample", "greedy"] as const).map((m) => ({ value: m, label: PICK_LABEL[m] }))} />
        </ControlField>
        <ControlField label="换一批">
          <Button size="sm" variant="secondary" onClick={() => setBatch((b) => b + 1)} disabled={writing}>
            再接十次
          </Button>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="不同的写法" value={<span className="tabular">{summary.distinct} 种</span>} sub="十首里" />
        <Readout label="它写完的句子" value={<span className="tabular">{summary.lines} 句</span>} />
        <Readout label="诗集里原样有的" value={<span className="tabular">{summary.found} 句</span>} color={FOUND_COLOR} />
      </LabReadouts>
      <LabNote>{writing ? "正在一个字一个字地接…" : tenNote(summary, mode)}</LabNote>
    </>
  )
}

function PoemRow({ n, play, ids, openingLength }: { n: number; play: PlayModel; ids: number[]; openingLength: number }) {
  const { text, ended } = poemText(play, ids)
  const chars = Array.from(text)
  const found = modelLines(play, text, openingLength).filter((l) => l.found.length > 0)
  const inFound = (i: number) => found.find((l) => i >= l.start && i < l.end)
  return (
    <li className="flex items-baseline gap-2 text-heading tracking-wide">
      <span className="tabular w-5 shrink-0 text-right text-caption text-muted-foreground">{n}</span>
      <span className="min-w-0 break-all">
        {chars.map((ch, i) => {
          const l = inFound(i)
          return (
            <span
              key={i}
              title={l ? `诗集里有：${poemName(play, l.found[0])}` : undefined}
              style={{
                color: i < openingLength ? undefined : ORIGIN_COLOR.model,
                textDecorationLine: l ? "underline" : undefined,
                textDecorationColor: l ? FOUND_COLOR : undefined,
                textDecorationThickness: l ? 2 : undefined,
                textUnderlineOffset: l ? 4 : undefined,
              }}
            >
              {ch}
            </span>
          )
        })}
        {!ended && ids.length >= MAX_POEM && <span className="ml-2 text-caption text-muted-foreground">（到 {MAX_POEM} 个字，停下了）</span>}
        {found.length > 0 && <span className="ml-2 text-caption text-muted-foreground">（画线的句子，诗集里例如见{[...new Set(found.map((l) => poemName(play, l.found[0])))].join("、")}）</span>}
      </span>
    </li>
  )
}
