import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, ControlField, Segmented, SliderField, Source } from "@/lab"
import { ModelGate } from "../start/ModelGate"
import type { PlayModel } from "../start/play-model"
import { SamplingBars } from "./SamplingBars"
import { BATCH, OPENING, batchStats, batchStreams, distributionAfter, isShaped, kept, openingIds, pct, topBars, writePoem } from "./sampling-core"

export const LAB_TITLE = "三个旋钮，写五十首"
const TOPK_MAX = 100

type Poem = { text: string; ended: boolean }

/** A batch is written one poem per tick so the page stays responsive, and can be stopped. */
function useBatch(play: PlayModel) {
  const [poems, setPoems] = React.useState<Poem[]>([])
  const [running, setRunning] = React.useState(false)
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const stop = React.useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setRunning(false)
  }, [])
  React.useEffect(() => stop, [stop])
  const start = (temperature: number, topK: number, topP: number) => {
    stop()
    const streams = batchStreams()
    const out: Poem[] = []
    setPoems([])
    setRunning(true)
    const tick = () => {
      out.push(writePoem(play, OPENING, { temperature, topK, topP }, streams[out.length]))
      setPoems([...out])
      if (out.length < BATCH) timer.current = setTimeout(tick, 0)
      else setRunning(false)
    }
    timer.current = setTimeout(tick, 0)
  }
  const clear = () => {
    stop()
    setPoems([])
  }
  return { poems, running, start, stop, clear }
}

function Knobs({ play }: { play: PlayModel }) {
  const [temperature, setTemperature] = React.useState(1)
  const [topK, setTopK] = React.useState(0)
  const [topP, setTopP] = React.useState(1)
  const [opening, setOpening] = React.useState<string>(OPENING)
  const batch = useBatch(play)

  const ids = React.useMemo(() => openingIds(play, opening), [play, opening])
  const before = React.useMemo(() => distributionAfter(play, ids, {}), [play, ids])
  const after = React.useMemo(() => distributionAfter(play, ids, { temperature, topK, topP }), [play, ids, temperature, topK, topP])
  const beforeBars = React.useMemo(() => topBars(play, before, 8), [play, before])
  // the same eight characters after the settings, so each row can be compared with itself
  const afterBars = beforeBars.map((b) => ({ ...b, p: after[b.id] }))
  const best = topBars(play, after, 1)[0]
  const max = Math.max(best.p, beforeBars[0].p)
  const n = kept(after)
  const stats = batchStats(batch.poems)
  const note =
    temperature === 0
      ? "温度 0：每一步都挑概率最高的那个字，抽签没有了。下面这两个旋钮此时不起作用。"
      : temperature !== 1 && (topK > 0 || topP < 1)
        ? `先按温度把表${temperature > 1 ? "拉平" : "拉尖"}，再砍掉一批字，剩下的按比例放大到合计 100%。右边是这几步合起来的结果。`
      : temperature > 1
        ? "温度大于 1：高的压低、低的抬高，排在后面的生僻字抽中的机会变多。名次没有变。"
        : temperature < 1
          ? "温度小于 1：高的更高、低的更低，写法更集中在前几个字上。名次没有变。"
          : topK > 0 || topP < 1
            ? "砍掉的字概率记为 0，留下的按原来的比例放大到合计 100%。"
            : "温度 1、不砍：就是模型自己给出的分布。"

  return (
    <>
      <LabStage>
        <div className="grid gap-4 @md:grid-cols-2">
          <div>
            <p className="mb-2 mt-0 text-small font-medium">模型给的（温度 1，不砍）</p>
            <SamplingBars bars={beforeBars} max={max} label="模型给出的前八个字的概率" />
          </div>
          <div>
            <p className="mb-2 mt-0 text-small font-medium">按你的设置改过以后</p>
            <SamplingBars bars={afterBars} max={max} label="改过以后同样八个字的概率" />
          </div>
        </div>
        {batch.poems.length > 0 && (
          <ul className="mx-0 mt-4 grid list-none gap-1 p-0 text-small @md:grid-cols-2" aria-label="这一批里的前八首">
            {batch.poems.slice(0, 8).map((p, i) => (
              <li key={i} className={`m-0 break-all ${isShaped(p) ? "" : "text-muted-foreground"}`}>
                {p.text}
                {!isShaped(p) && <span className="ml-1 text-caption">（不合格式）</span>}
              </li>
            ))}
          </ul>
        )}
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="温度" value={temperature} onChange={(v) => { setTemperature(Math.round(v * 10) / 10); batch.clear() }} min={0} max={2} step={0.1} format={(v) => v.toFixed(1)} />
        <SliderField label="top-k（只留前几个字，0 是不砍）" value={topK} onChange={(v) => { setTopK(Math.round(v)); batch.clear() }} min={0} max={TOPK_MAX} step={1} format={(v) => (v === 0 ? "不砍" : `前 ${Math.round(v)} 个`)} disabled={temperature === 0} />
        <SliderField label="top-p（只留合计到这个概率的字）" value={topP} onChange={(v) => { setTopP(Math.round(v * 100) / 100); batch.clear() }} min={0.05} max={1} step={0.05} format={(v) => (v >= 1 ? "不砍" : v.toFixed(2))} disabled={temperature === 0} />
        <ControlField label="开头（看上面两组条）">
          <Segmented aria-label="开头" size="sm" value={opening} onValueChange={setOpening} options={["春风", "明月", "床前"].map((o) => ({ value: o, label: o }))} />
        </ControlField>
        <ControlField label={`用现在的设置批量写（开头固定是「${OPENING}」）`} className="col-span-full">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => batch.start(temperature, topK, topP)} disabled={batch.running}>
              写 {BATCH} 首
            </Button>
            <Button size="sm" variant="ghost" onClick={batch.stop} disabled={!batch.running}>
              停下
            </Button>
          </div>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="还能抽到的字" value={<span className="tabular">{n} 个</span>} sub={`词表一共 ${play.tok.vocabSize} 个`} />
        <Readout label="最可能的一个" value={<span className="tabular">「{best.ch}」{pct(best.p)}</span>} />
        <Readout label="不一样的诗" value={<span className="tabular">{stats.n ? `${stats.distinct} / ${stats.n}` : "—"}</span>} sub={batch.running ? `写着 ${stats.n} / ${BATCH}` : undefined} />
        <Readout label="合格式的诗" value={<span className="tabular">{stats.n ? `${stats.shaped} / ${stats.n}` : "—"}</span>} sub="四句五言，标点和收尾都对" />
      </LabReadouts>
      <LabNote>{note}</LabNote>
    </>
  )
}

export function SamplingKnobLab() {
  return (
    <Lab title={LAB_TITLE} hint="改温度、top-k、top-p，看同一组字的概率怎么变，再批量写五十首。" actions={<Source kind="live" detail="序章的唐诗小 GPT 在你的浏览器里算；批量写诗用固定的随机种子，换设置只换设置。合格式只量形状，不量意思。" />}>
      <ModelGate>{(play) => <Knobs play={play} />}</ModelGate>
    </Lab>
  )
}
