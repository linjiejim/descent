import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabStage, ControlField, Segmented, Source, trace } from "@/lab"
import { rng } from "@/engine"
import { ModelGate } from "../start/ModelGate"
import type { PlayModel } from "../start/play-model"
import { handBars, lineDone, openingIds, pct, segmentOf } from "./sampling-core"

export const LAB_TITLE = "你来当采样器"
export const OPENINGS = ["春风", "明月", "床前"]

const SHADES = [100, 78, 62, 50, 40, 32, 26, 20]

/*
 * The reader is the sampler: the model gives the probabilities of the next character, the page draws a number in
 * [0, 1), and the reader says which segment of the ruler it falls in. That character joins the line.
 */
function Game({ play }: { play: PlayModel }) {
  const [opening, setOpening] = React.useState(OPENINGS[0])
  const [round, setRound] = React.useState(0)
  const [added, setAdded] = React.useState<number[]>([])
  const [wrong, setWrong] = React.useState<number | null>(null)
  const [last, setLast] = React.useState<{ u: number; ch: string; p: number } | null>(null)

  const ids = React.useMemo(() => [...openingIds(play, opening), ...added], [play, opening, added])
  const text = play.tok.decode(ids)
  const done = added.length > 0 && lineDone(text)
  const bars = React.useMemo(() => (done ? [] : handBars(play, ids)), [play, ids, done])
  // the number for the character at this position: fixed by (round, position), so a re-render never redraws it
  const u = React.useMemo(() => {
    const r = rng(1000 + round)
    let v = r.next()
    for (let i = 0; i < added.length; i++) v = r.next()
    return v
  }, [round, added.length])
  const answer = bars.length ? segmentOf(bars, u) : -1

  const restart = (next: string, again: boolean) => {
    setOpening(next)
    setRound((r) => (again ? r + 1 : r))
    setAdded([])
    setWrong(null)
    setLast(null)
  }
  const take = (i: number) => {
    setLast({ u, ch: bars[i].ch, p: bars[i].p })
    setWrong(null)
    setAdded((a) => [...a, bars[i].id])
  }
  const choose = (i: number) => (i === answer ? take(i) : setWrong(i))
  const finish = () => {
    const out = [...added]
    const r = rng(1000 + round)
    for (let i = 0; i < out.length; i++) r.next()
    let cur = [...openingIds(play, opening), ...out]
    while (!(out.length > 0 && lineDone(play.tok.decode(cur)))) {
      const b = handBars(play, cur)
      const id = b[segmentOf(b, r.next())].id
      out.push(id)
      cur = [...cur, id]
    }
    setAdded(out)
    setWrong(null)
    setLast(null)
  }

  let left = 0
  const segments = bars.map((b) => {
    const from = left
    left += b.p
    return { ...b, from, to: left }
  })
  // rounding must never put the number drawn outside the interval it falls in: add digits until it doesn't
  const inside = (d: number) => segments.every((g) => (u >= g.from && u < g.to) === (Number(u.toFixed(d)) >= Number(g.from.toFixed(d)) && Number(u.toFixed(d)) < Number(g.to.toFixed(d))))
  const digits = [3, 4, 5, 6].find(inside) ?? 6

  return (
    <>
      <LabStage>
        <div className="flex flex-col gap-3">
          <p className="m-0 text-center text-heading font-medium" aria-label={`现在写到：${text}`}>
            {text}
            {!done && <span className="ml-1 inline-block min-w-5 border-b text-muted-foreground">？</span>}
          </p>
          {done ? (
            <p className="m-0 text-center text-small text-muted-foreground">这一句写完了。</p>
          ) : (
            <>
              <p className="m-0 text-center text-small">
                抽到的数：<span className="tabular font-semibold">{u.toFixed(digits)}</span>
              </p>
              <div className="relative flex h-8 w-full overflow-hidden rounded-md" role="img" aria-label={`0 到 1 的尺子，分给 ${segments.length} 个字：${segments.map((s) => `${s.ch} ${pct(s.p)}`).join("，")}`}>
                {segments.map((s, i) => (
                  <span key={s.id} className="flex items-center justify-center overflow-hidden text-caption" style={{ width: `${s.p * 100}%`, background: `color-mix(in srgb, ${trace.data} ${SHADES[i] * 0.45}%, transparent)`, borderRight: "1px solid var(--background)" }}>
                    {s.p > 0.045 ? s.ch : ""}
                  </span>
                ))}
                <span aria-hidden className="absolute inset-y-0 w-0.5 bg-foreground" style={{ left: `${u * 100}%` }} />
              </div>
              <div className="flex justify-between text-caption text-muted-foreground tabular">
                <span>0</span>
                <span>1</span>
              </div>
              <p className="m-0 text-small font-medium">这个数落在哪个字的那一段？</p>
              <div className="flex flex-wrap gap-2">
                {segments.map((s, i) => (
                  <Button key={s.id} size="sm" variant={wrong === i ? "ghost" : "secondary"} onClick={() => choose(i)}>
                    <span className="font-semibold">{s.ch}</span>
                    <span className="tabular ml-1 text-caption text-muted-foreground">
                      {s.from.toFixed(digits)}–{s.to.toFixed(digits)}
                    </span>
                  </Button>
                ))}
              </div>
            </>
          )}
        </div>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="开头">
          <Segmented aria-label="开头" size="sm" value={opening} onValueChange={(v) => restart(v, false)} options={OPENINGS.map((o) => ({ value: o, label: o }))} />
        </ControlField>
        <ControlField label="这一局">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" onClick={finish} disabled={done}>
              直接看答案
            </Button>
            <Button size="sm" variant="ghost" onClick={() => restart(opening, true)}>
              再来一局
            </Button>
          </div>
        </ControlField>
      </LabControls>
      <LabNote tone={wrong !== null ? "warn" : "neutral"}>
        {wrong !== null
          ? `${u.toFixed(digits)} 不在「${segments[wrong].ch}」那一段（${segments[wrong].from.toFixed(digits)} 到 ${segments[wrong].to.toFixed(digits)}）。看那条竖线压在哪一段上。`
          : done
            ? `写成了「${text}」。每个字都是按概率抽的：段越长，抽中的机会越大，但短的段也有机会。`
            : last
              ? `${last.u.toFixed(3)} 落在「${last.ch}」那一段，它在这 8 个字里占 ${pct(last.p)}。换了前文，下一把尺子跟着变。`
              : "尺子只分给概率最高的 8 个字，其余的这一局不抽。段的长度就是概率。"}
      </LabNote>
    </>
  )
}

export function SamplingHandLab() {
  return (
    <Lab title={LAB_TITLE} hint="看着尺子，说出抽到的数落在哪一段，一个字一个字写完一句。" actions={<Source kind="live" detail="序章的唐诗小 GPT 在你的浏览器里算下一个字的概率；随机数带固定种子。" />}>
      <ModelGate>{(play) => <Game play={play} />}</ModelGate>
    </Lab>
  )
}
