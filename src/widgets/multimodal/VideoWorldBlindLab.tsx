import * as React from "react"
import { cn } from "jim-learn/kit/lib"
import { Button, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Source, trace } from "@/lab"
import { FILE, deal, frameCount, gap, type Clip, type Point } from "./video-model"

/* multimodal/video-world: four short clips of a bouncing ball, some computed by the laws, some continued by a small
 * network; the reader says which, then sees the true path under each. */

const CARD = ["甲", "乙", "丙", "丁"]
export const LENGTHS = [1, 2, 5].map((seconds) => ({ frames: frameCount(seconds), name: `${seconds} 秒` }))
const path = (ps: Point[]) => ps.map((p, i) => `${i ? "L" : "M"}${(p[0] * 100).toFixed(2)} ${(p[1] * 100).toFixed(2)}`).join("")

export function Box({ clip, at, open, label }: { clip: Clip; at: number; open: boolean; label: string }) {
  const p = clip.frames[at]
  return (
    <svg viewBox="0 0 100 100" className="aspect-square w-full overflow-hidden rounded-sm border bg-sunken" role="img" aria-label={label}>
      {open ? (
        <>
          <path d={path(clip.truth)} fill="none" stroke="var(--muted-foreground)" strokeWidth={0.8} strokeDasharray="2 2" />
          <path d={path(clip.frames)} fill="none" stroke={clip.made ? trace.loss : trace.data} strokeWidth={1} />
        </>
      ) : (
        clip.frames.slice(Math.max(0, at - 4), at).map((q, i, all) => <circle key={i} cx={q[0] * 100} cy={q[1] * 100} r={FILE.radius * 100} fill={trace.data} opacity={(0.3 * (i + 1)) / (all.length + 1)} />)
      )}
      <circle cx={p[0] * 100} cy={p[1] * 100} r={FILE.radius * 100} fill={trace.data} />
    </svg>
  )
}

export function VideoWorldBlindLab() {
  const [round, setRound] = React.useState(0)
  const [length, setLength] = React.useState(0)
  const [wide, setWide] = React.useState(false)
  const [at, setAt] = React.useState(0)
  const [playing, setPlaying] = React.useState(false)
  const [guess, setGuess] = React.useState<(boolean | null)[]>([null, null, null, null])
  const [open, setOpen] = React.useState(false)
  const [score, setScore] = React.useState({ right: 0, all: 0 })
  const frames = LENGTHS[length].frames
  const clips = React.useMemo(() => deal(round, frames, wide), [round, frames, wide])
  const shown = Math.min(at, frames - 1)

  React.useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => setAt((v) => Math.min(v + 1, frames - 1)), FILE.dt * 1000)
    return () => window.clearInterval(id)
  }, [playing, frames])

  React.useEffect(() => {
    if (shown === frames - 1) setPlaying(false)
  }, [shown, frames])

  const fresh = () => {
    setAt(0)
    setGuess([null, null, null, null])
    setOpen(false)
    setPlaying(false)
  }
  const reveal = () => {
    setOpen(true)
    setPlaying(false)
    setAt(frames - 1)
    const judged = guess.filter((g) => g !== null).length
    setScore((s) => ({ right: s.right + clips.filter((c, i) => guess[i] === c.made).length, all: s.all + judged }))
  }
  const right = clips.filter((c, i) => guess[i] === c.made).length

  return (
    <Lab
      title="哪几段是模型编的"
      actions={<Source kind="live" detail={`「模拟」按重力和完全弹性的墙现算；「模型」是一个 ${FILE.params} 个参数的小网络，只看前两帧的球心位置，之后用自己的输出接着算。第 1 帧是起点，每隔 ${FILE.dt} 秒一帧。脚本 scripts/data/multimodal/video-train.py（种子 ${FILE.seed}）。`} />}
      onReset={() => {
        setRound(0)
        setLength(0)
        setWide(false)
        setScore({ right: 0, all: 0 })
        fresh()
      }}
    >
      <LabStage>
        <div className="@container">
          <ol className="grid grid-cols-2 gap-3 @[36rem]:grid-cols-4">
            {clips.map((c, i) => (
              <li key={`${round}-${i}`} data-card={i} className="flex flex-col gap-1.5">
                <span className="text-small font-semibold">片段{CARD[i]}</span>
                <Box clip={c} at={shown} open={open} label={`片段${CARD[i]}：第 ${shown + 1} 帧`} />
                <div role="group" aria-label={`片段${CARD[i]}是哪种`} className="flex gap-1.5">
                  {[false, true].map((v) => (
                    <Button key={String(v)} size="sm" variant={guess[i] === v ? "primary" : "secondary"} aria-pressed={guess[i] === v} disabled={open} onClick={() => setGuess((g) => g.map((x, j) => (j === i ? v : x)))}>
                      {v ? "模型" : "模拟"}
                    </Button>
                  ))}
                </div>
                {open && (
                  <p className={cn("text-small", guess[i] === c.made ? "text-muted-foreground" : "font-medium text-foreground")}>
                    是{c.made ? "模型" : "模拟"}
                    {c.made ? `，最后一帧差 ${gap(c.frames[frames - 1], c.truth[frames - 1]).toFixed(2)} 个盒宽` : ""}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
      </LabStage>
      <LabReadouts>
        <Readout label="画面" value={`${shown + 1} / ${frames}`} sub="帧" />
        <Readout label="这一局认对" value={open && guess.some((g) => g !== null) ? `${right} / 4` : "—"} />
        <Readout label="累计认对" value={score.all ? `${score.right} / ${score.all}` : "—"} />
      </LabReadouts>
      <LabControls>
        <div role="group" aria-label="片段多长" className="flex flex-wrap items-center gap-1.5">
          <span className="text-small text-muted-foreground">片段长度</span>
          {LENGTHS.map((l, i) => (
            <Button
              key={l.name}
              size="sm"
              variant={length === i ? "primary" : "secondary"}
              aria-pressed={length === i}
              onClick={() => {
                setLength(i)
                fresh()
              }}
            >
              {l.name}
            </Button>
          ))}
        </div>
        <div role="group" aria-label="初速度抽样范围" className="flex flex-wrap items-center gap-1.5">
          <span className="text-small text-muted-foreground">初速度范围</span>
          {[false, true].map((v) => (
            <Button
              key={String(v)}
              size="sm"
              variant={wide === v ? "primary" : "secondary"}
              aria-pressed={wide === v}
              onClick={() => {
                setWide(v)
                fresh()
              }}
            >
              {v ? "范围加倍" : "训练范围"}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => {
            if (shown === frames - 1) setAt(0)
            setPlaying((p) => !p)
          }}>
            {playing ? "暂停" : "播放"}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setAt((shown + 1) % frames)}>
            下一帧
          </Button>
          <Button size="sm" disabled={open || guess.some((g) => g === null)} onClick={reveal}>
            揭晓
          </Button>
          <Button size="sm" variant="secondary" disabled={open} onClick={reveal}>
            直接看答案
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setRound((r) => r + 1)
              fresh()
            }}
          >
            换一局
          </Button>
        </div>
      </LabControls>
      <LabNote>
        {open
          ? "虚线是按规律算出来的路径，实线是你看到的那段。接得越长，整体上越容易偏离。单看一段，两条线也可能分开后又靠近。"
          : "四段里有 1 到 3 段是模型编的。看完标好再揭晓。"}
      </LabNote>
    </Lab>
  )
}
