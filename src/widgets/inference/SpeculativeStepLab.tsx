import * as React from "react"
import { rng } from "@/engine"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Source, trace } from "@/lab"
import type { PlayModel } from "../start/play-model"
import { DRAFTER_LABEL, DraftGate, type Drafters } from "./SpeculativeDraft"
import { MAX_DRAFT, extend, round, type DrafterId, type Round } from "./speculative-core"

export const STEP_TITLE = "草稿猜，大模型核对"
export const OPENING = "春风"

interface State {
  ids: number[]
  /** who supplied each character after the opening */
  from: ("draft" | "model")[]
  last: Round | null
  calls: number
  done: boolean
}

function Board({ play, drafters }: { play: PlayModel; drafters: Drafters }) {
  const [draft, setDraft] = React.useState<DrafterId>("gpt")
  const [k, setK] = React.useState(3)
  const [seed, setSeed] = React.useState(1)
  const start = React.useMemo<State>(() => ({ ids: [play.nl, ...play.tok.encode(OPENING)], from: [], last: null, calls: 0, done: false }), [play])
  const random = React.useRef(rng(seed))
  const [s, setS] = React.useState(start)
  const reset = (next = seed) => {
    random.current = rng(next)
    setSeed(next)
    setS(start)
  }
  React.useEffect(() => {
    random.current = rng(1)
    setSeed(1)
    setS(start)
  }, [start, draft, k])

  const advance = (state: State): State => {
    const step = round(play.model, drafters[draft], state.ids, k, random.current)
    const e = extend(play, state.ids, step.out)
    const added = e.ids.length - state.ids.length
    const kept = step.guesses.filter((g) => g.kept).length
    const from = [...state.from, ...Array.from({ length: added }, (_, i) => (i < kept ? ("draft" as const) : ("model" as const)))]
    return { ids: e.ids, from, last: step, calls: state.calls + 1, done: e.done }
  }
  const all = () => {
    let x = s
    while (!x.done) x = advance(x)
    setS(x)
  }

  const word = (id: number) => (id === play.nl ? "换行" : play.tok.chars[id])
  const written = s.ids.slice(1 + OPENING.length)
  const fromDraft = s.from.filter((f) => f === "draft").length

  return (
    <>
      <LabStage>
        <p className="m-0 mb-3 text-center text-title" aria-label="写到这里的诗">
          <span className="text-muted-foreground">{OPENING}</span>
          {written.map((id, i) => (
            <span key={i} style={{ color: s.from[i] === "draft" ? trace.good : trace.data }}>
              {id === play.nl ? "↵" : play.tok.chars[id]}
            </span>
          ))}
        </p>
        {s.last ? (
          <div className="overflow-x-auto">
            <table className="mx-auto border-collapse text-small tabular" aria-label="这一轮">
              <thead>
                <tr className="text-muted-foreground">
                  <th className="px-2 text-left font-medium">草稿猜</th>
                  <th className="px-2 text-right font-medium">草稿给 q</th>
                  <th className="px-2 text-right font-medium">大模型给 p</th>
                  <th className="px-2 text-right font-medium">留下的机会</th>
                  <th className="px-2 text-right font-medium">抽到的数</th>
                  <th className="px-2 text-left font-medium">结果</th>
                </tr>
              </thead>
              <tbody>
                {s.last.guesses.map((g, i) => (
                  <tr key={i}>
                    <td className="px-2 font-medium">{word(g.id)}</td>
                    <td className="px-2 text-right">{(g.q * 100).toFixed(1)}%</td>
                    <td className="px-2 text-right">{(g.p * 100).toFixed(1)}%</td>
                    <td className="px-2 text-right">{Math.round(Math.min(1, g.p / g.q) * 100)}%</td>
                    <td className="px-2 text-right">{g.u.toFixed(2)}</td>
                    <td className="px-2" style={{ color: g.kept ? trace.good : trace.error }}>
                      {g.kept ? "收下" : "拒绝"}
                    </td>
                  </tr>
                ))}
                {s.last.dropped.map((id, i) => (
                  <tr key={`d${i}`} className="text-muted-foreground">
                    <td className="px-2">{word(id)}</td>
                    <td className="px-2" colSpan={5}>
                      前面拒了，作废
                    </td>
                  </tr>
                ))}
                {s.last.extra && (
                  <tr>
                    <td className="px-2 font-medium" style={{ color: trace.data }}>
                      {word(s.last.extra.id)}
                    </td>
                    <td className="px-2 text-muted-foreground" colSpan={5}>
                      {s.last.extra.from === "refused" ? "大模型给的替补：从 p 超出 q 的部分里抽" : "全收下了，大模型再多给一个"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="m-0 text-center text-small text-muted-foreground">按「下一轮」。</p>
        )}
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="草稿用什么">
          <Segmented aria-label="草稿用什么" size="sm" value={draft} onValueChange={(v) => setDraft(v as DrafterId)} options={(["table", "gpt"] as const).map((d) => ({ value: d, label: DRAFTER_LABEL[d] }))} />
        </ControlField>
        <SliderField label="每轮猜几个" value={k} onChange={(v) => setK(Math.round(v))} min={1} max={MAX_DRAFT} step={1} format={(v) => `${Math.round(v)} 个`} />
        <ControlField label="走">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" disabled={s.done} onClick={() => setS(advance(s))}>
              下一轮
            </Button>
            <Button size="sm" variant="ghost" disabled={s.done} onClick={all}>
              写完
            </Button>
            <Button size="sm" variant="ghost" onClick={() => reset(seed + 1)}>
              换一首
            </Button>
          </div>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="写了几个字（含换行）" value={<span className="tabular">{written.length}</span>} />
        <Readout label="大模型运行次数" value={<span className="tabular">{s.calls}</span>} sub={`逐字写要 ${written.length} 次`} />
        <Readout label="其中草稿猜中收下" value={<span className="tabular">{fromDraft}</span>} />
      </LabReadouts>
      <LabNote>
        {s.done
          ? `这一首写了 ${written.length} 个字，大模型跑了 ${s.calls} 次。绿色是草稿猜的、大模型收下的，蓝色是大模型给的。`
          : "一轮只运行一次大模型：它一次看完所有猜的字。p 不比 q 小就一定收下，否则按 p/q 的机会收下。"}
      </LabNote>
    </>
  )
}

export function SpeculativeStepLab() {
  return (
    <Lab
      title={STEP_TITLE}
      hint="一轮一轮走，看哪些猜字被收下、大模型少跑了几次。"
      actions={<Source kind="live" detail="大模型是序章的唐诗小 GPT。草稿有两种：按训练用的诗数出的「前一个字 → 下一个字」表；同一批诗上训练的 1 层、宽 16 的小 GPT（scripts/data/inference/speculative-draft.ts，种子 1）。全部在浏览器里现场算。" />}
    >
      <DraftGate>{(play, drafters) => <Board play={play} drafters={drafters} />}</DraftGate>
    </Lab>
  )
}
