import * as React from "react"
import { rng } from "@/engine"
import { Button, ControlField, Lab, LabControls, LabNote, LabStage, Segmented, Source } from "@/lab"
import { ModelGate } from "../start/ModelGate"
import type { PlayModel } from "../start/play-model"
import { ALL_BITS, OPENINGS, POEMS_PER_CARD, SCORE_POEMS, heldOut, quantize, scorePoems, sizeBytes, writePoems, type Bits, type Grouping } from "./quantization-core"

export const BLIND_TITLE = "哪一份是压过的"
export const GROUPING_LABEL: Record<Grouping, string> = { tensor: "整张表一个步长", row: "每一行一个步长" }
export const CARD_NAMES = ["甲", "乙", "丙", "丁", "戊"]
export const bitsLabel = (b: Bits) => (b === 32 ? "原版 32 位" : `${b} 位`)

/** Which model sits under which card: a new deal each round. */
export const dealFor = (round: number): Bits[] => rng(11 + round).shuffle([...ALL_BITS])

/** Run small jobs one per macrotask, so the page stays responsive. Returns a cancel function. */
function chunked(jobs: (() => void)[]): () => void {
  let stop = false
  let i = 0
  const next = () => {
    if (stop || i >= jobs.length) return
    jobs[i++]()
    setTimeout(next, 0)
  }
  setTimeout(next, 0)
  return () => {
    stop = true
  }
}

function useModels(play: PlayModel, grouping: Grouping) {
  return React.useMemo(() => new Map(ALL_BITS.map((b) => [b, quantize(play.model, b, grouping)])), [play, grouping])
}

function Board({ play }: { play: PlayModel }) {
  const [round, setRound] = React.useState(0)
  const [grouping, setGrouping] = React.useState<Grouping>("tensor")
  const [worst, setWorst] = React.useState("")
  const [orig, setOrig] = React.useState("")
  const [shown, setShown] = React.useState(false)
  const models = useModels(play, grouping)
  const deal = dealFor(round)
  const opening = OPENINGS[round % OPENINGS.length]

  const [poems, setPoems] = React.useState<Partial<Record<Bits, string[]>>>({})
  React.useEffect(() => {
    setPoems({})
    return chunked(dealFor(round).map((b) => () => setPoems((p) => ({ ...p, [b]: writePoems(play, models.get(b)!, opening) }))))
  }, [play, models, round, opening])

  const [losses, setLosses] = React.useState<{ done: number; sum: Partial<Record<Bits, number>>; count: number }>({ done: 0, sum: {}, count: 0 })
  React.useEffect(() => {
    if (!shown) return
    setLosses({ done: 0, sum: {}, count: 0 })
    const list = heldOut(play)
    const jobs: (() => void)[] = []
    for (let at = 0; at < list.length; at += 5)
      for (const b of ALL_BITS)
        jobs.push(() => {
          const s = scorePoems(play, models.get(b)!, list.slice(at, at + 5))
          setLosses((l) => ({ done: b === ALL_BITS[ALL_BITS.length - 1] ? at + 5 : l.done, sum: { ...l.sum, [b]: (l.sum[b] ?? 0) + s.sum }, count: b === 32 ? l.count + s.count : l.count }))
        })
    return chunked(jobs)
  }, [play, models, shown])

  const ready = ALL_BITS.every((b) => poems[b])
  const again = () => {
    setRound(round + 1)
    setShown(false)
    setWorst("")
    setOrig("")
  }
  const trueWorst = CARD_NAMES[deal.indexOf(2)]
  const trueOrig = CARD_NAMES[deal.indexOf(32)]
  const scored = losses.done >= SCORE_POEMS

  return (
    <>
      <LabStage>
        <p className="m-0 mb-3 text-small text-muted-foreground">开头「{opening}」，每份写 {POEMS_PER_CARD} 首，五份用同一串随机数。{ready ? "" : "写诗中…"}</p>
        <ul className="m-0 flex list-none flex-col gap-3 p-0" aria-label="五份诗">
          {deal.map((b, i) => (
            <li key={i} className="m-0 border-b pb-3 last:border-b-0 last:pb-0">
              <p className="m-0 text-body font-medium">
                {CARD_NAMES[i]}
                {shown && <span className="ml-2 text-small font-normal text-muted-foreground">{bitsLabel(b)}</span>}
              </p>
              {(poems[b] ?? []).map((p, j) => (
                <p key={j} className="m-0 mt-1 text-small break-all">
                  {p}
                </p>
              ))}
            </li>
          ))}
        </ul>
        {shown && (
          <div className="mt-4 overflow-x-auto">
            <table className="mx-auto border-collapse text-small tabular" aria-label="各种位数的估算大小和损失">
              <thead>
                <tr className="text-muted-foreground">
                  <th className="px-2 text-left font-medium">权重</th>
                  <th className="px-2 text-right font-medium">打包大小（估算）</th>
                  <th className="px-2 text-right font-medium">没见过的诗上的损失</th>
                </tr>
              </thead>
              <tbody>
                {ALL_BITS.map((b) => (
                  <tr key={b}>
                    <td className="px-2">{bitsLabel(b)}</td>
                    <td className="px-2 text-right">{Math.round(sizeBytes(play.model, b, grouping) / 1000)} KB</td>
                    <td className="px-2 text-right">{scored ? (losses.sum[b]! / losses.count).toFixed(2) : "…"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!scored && <p className="m-0 mt-1 text-center text-caption text-muted-foreground">算到 {losses.done} / {SCORE_POEMS} 首</p>}
          </div>
        )}
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="哪一份写得最糊">
          <Segmented aria-label="哪一份写得最糊" size="sm" value={worst} onValueChange={setWorst} options={CARD_NAMES.map((n) => ({ value: n, label: n }))} />
        </ControlField>
        <ControlField label="哪一份是原版">
          <Segmented aria-label="哪一份是原版" size="sm" value={orig} onValueChange={setOrig} options={CARD_NAMES.map((n) => ({ value: n, label: n }))} />
        </ControlField>
        <ControlField label="舍入的分组">
          <Segmented aria-label="舍入的分组" size="sm" value={grouping} onValueChange={(v) => setGrouping(v as Grouping)} options={(["tensor", "row"] as const).map((g) => ({ value: g, label: GROUPING_LABEL[g] }))} />
        </ControlField>
        <ControlField label="这一局">
          <div className="flex flex-wrap gap-2">
            {!shown ? (
              <>
                <Button size="sm" variant="secondary" disabled={!ready || !worst || !orig} onClick={() => setShown(true)}>
                  交卷
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setShown(true)}>
                  直接看答案
                </Button>
              </>
            ) : (
              <Button size="sm" variant="secondary" onClick={again}>
                再来一局
              </Button>
            )}
          </div>
        </ControlField>
      </LabControls>
      <LabNote>
        {!shown
          ? "五份里有一份是原版，其余四份压成了 8、4、3、2 位。"
          : `最糊的 2 位是${trueWorst}，原版是${trueOrig}。${worst && orig ? `你的两个答案对了 ${Number(worst === trueWorst) + Number(orig === trueOrig)} 个。` : ""}切换分组，再看表里的损失。`}
      </LabNote>
    </>
  )
}

export function QuantizationBlindLab() {
  return (
    <Lab
      title={BLIND_TITLE}
      hint="先看诗，押哪一份最糊、哪一份是原版，再交卷。"
      actions={<Source kind="live" detail="序章的唐诗小 GPT 在你的浏览器里舍入权重、写诗、算损失。大小按矩阵整数打包、每组另存一个 32 位步长估算。偏置和 LayerNorm 仍用 32 位。浏览器计算时把权重还原成浮点数。损失在训练时留出的 366 首里的前 100 首上算。" />}
    >
      <ModelGate>{(play) => <Board play={play} />}</ModelGate>
    </Lab>
  )
}
