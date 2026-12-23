import * as React from "react"
import { trace } from "@/lab/colors"
import { FILE, deal, frameCount, imagine, randomStart, simulate, type Point } from "@/widgets/multimodal/video-model"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, enter, span, type LessonFilmDef, type StageProps } from "../../kit"
import { Box, FG, Line, MUTED, Part, fade } from "../parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

const CHAPTERS = chaptersOf(script, timing)

/*
 * 视频与世界模型, five chapters. The ball paths are the experiment's simulation and network, from a start of the
 * film's own (no clip of the experiment's rounds).
 * 1 视频是一串图: frames of the ball side by side; the stack is cut into blocks in space and time.
 *   → the frames stay as "the past": chapter 2.
 * 2 往下猜: past frames → model → next frame; a key press changes it.
 *   → the output arrow bends back to the input: chapter 3.
 * 3 误差会传下去: one big box: the computed path and the network's, drawn together, parting.
 *   → the box gives way to the two sides of the argument: chapter 4.
 * 4 学到规律了吗: the two sides.
 * 5 往下: four boxes with moving balls, unnamed.
 */

const START = randomStart(4242, FILE.speed)
const N = 70
const TRUE = simulate(START, N)
const MADE = imagine(START, N)
const BALL = trace.data

function Frame({ p, x, y, s, o = 1 }: { p: Point; x: number; y: number; s: number; o?: number }) {
  if (o <= 0.001) return null
  return (
    <Svg>
      <g opacity={o}>
        <rect x={x} y={y} width={s} height={s} fill="var(--background)" stroke={MUTED} strokeWidth={0.25} />
        <circle cx={x + p[0] * s} cy={y + p[1] * s} r={FILE.radius * s} fill={BALL} stroke="none" />
      </g>
    </Svg>
  )
}

function Trail({ ps, upto, x, y, s, color, o, dash }: { ps: Point[]; upto: number; x: number; y: number; s: number; color: string; o: number; dash?: string }) {
  if (o <= 0.001) return null
  const n = Math.min(ps.length, Math.max(1, Math.floor(upto)))
  // inside the box only: the network's ball can leave it
  const pt = (p: Point) => [x + Math.min(1, Math.max(0, p[0])) * s, y + Math.min(1, Math.max(0, p[1])) * s]
  const d = ps.slice(0, n).map((p, i) => `${i ? "L" : "M"}${pt(p).join(" ")}`).join("")
  const end = pt(ps[n - 1])
  return (
    <Svg>
      <g opacity={o}>
        <path d={d} fill="none" stroke={color} strokeWidth={0.45} strokeDasharray={dash} />
        <circle cx={end[0]} cy={end[1]} r={FILE.radius * s * 0.8} fill={color} stroke="none" />
      </g>
    </Svg>
  )
}

function One({ t, b }: StageProps) {
  if (t > b.next + 0.6) return null
  const out = fade(t, b.next)
  return (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <Frame key={i} p={TRUE[i * 4]} x={9 + i * 17} y={17} s={14} o={enter(t, b.frames - 0.3 + i * 0.2, 0.3) * out} />
      ))}
      <T x={50} y={40} size={3} o={span(t, b.join, b.cube - 0.4, 0.3, 0.3)}>
        前后要接得上{t > b.ball ? "：球不能忽然换地方" : ""}
      </T>
      <T x={50} y={47} size={2.8} color={MUTED} o={span(t, b.pretty, b.cube - 0.4, 0.3, 0.3)}>
        单张好看还不够
      </T>
      {[0, 1, 2, 3, 4].map((i) => (
        <Line key={i} d={`M${16 + i * 17} 17V31M${9 + i * 17} 24H${23 + i * 17}`} p={(t - b.cube) / 0.6} color={FG} sw={0.4} o={out} />
      ))}
      <T x={50} y={40} size={3.2} weight={600} o={enter(t, b.cube, 0.3) * out}>
        时间加空间的小块{t > b.tk ? " = token" : ""}
      </T>
      <T x={50} y={47} size={3} o={enter(t, b.sr, 0.3) * out}>
        Sora（2024）
      </T>
    </>
  )
}

function Two({ t, b }: StageProps) {
  if (t < b.next - 0.1 || t > b.drift + 0.6) return null
  const out = fade(t, b.drift)
  const pressed = t > b.press + 0.3
  return (
    <>
      {[0, 1, 2].map((i) => (
        <Frame key={i} p={TRUE[i * 4]} x={6 + i * 12} y={20} s={11} o={enter(t, b.past - 0.3 + i * 0.1, 0.3) * out} />
      ))}
      <T x={23} y={36} size={2.8} color={MUTED} o={enter(t, b.past, 0.3) * out}>
        过去
      </T>
      <Line d="M42 25.5H47M45.5 24.1L47.2 25.5L45.5 26.9" p={(t - b.fut + 0.4) / 0.4} o={out} />
      <Part x={57} y={25.5} w={16} h={8} label="模型" color={BALL} o={enter(t, b.fut - 0.3, 0.3) * out} />
      <Line d="M66 25.5H71M69.5 24.1L71.2 25.5L69.5 26.9" p={(t - b.fut) / 0.4} o={out} />
      <Frame p={pressed ? [0.8, 0.3] : TRUE[12]} x={74} y={18} s={15} o={enter(t, b.fut + 0.2, 0.3) * out} />
      <T x={81} y={36} size={2.8} color={MUTED} o={enter(t, b.fut, 0.3) * out}>
        接下来（示意）
      </T>
      <Term x={25} y={44} word="世界模型" gloss="猜环境下一步会怎样" o={enter(t, b.wname, 0.3) * out} size={3.8} />
      <Part x={57} y={41} w={10} h={6} label="右 →" color={pressed ? FG : MUTED} fill={pressed ? "var(--muted)" : undefined} o={enter(t, b.press, 0.3) * out} />
      <Line d="M57 37.5V30" p={(t - b.press - 0.2) / 0.3} o={out} />
      <T x={81} y={12} size={2.8} weight={500} o={enter(t, b.then, 0.3) * out}>
        做这个动作 → 看到什么
      </T>
      <T x={74} y={45} size={3} weight={500} o={enter(t, b.gn, 0.3) * out}>
        Genie（2024）
      </T>
      <T x={74} y={50} size={2.6} color={MUTED} o={enter(t, b.nolabel, 0.3) * out}>
        学的视频没有动作标注
      </T>
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.drift - 0.1 || t > b.debate + 0.6) return null
  const out = fade(t, b.debate)
  // frames of the path drawn so far: a few when the step is shown, then on to the end
  const upto = t < b.bit ? 2 + Math.max(0, t - b.long) * 2 : 14 + ((t - b.bit) / Math.max(1, b.gone - b.bit)) * (N - 14)
  return (
    <>
      <Box x={28} y={30} w={40} h={40} rx={0} o={enter(t, b.drift, 0.4) * out} />
      <Trail ps={TRUE} upto={upto} x={8} y={10} s={40} color={MUTED} dash="1.2 1" o={enter(t, b.long, 0.3) * out} />
      <Trail ps={MADE} upto={upto} x={8} y={10} s={40} color={trace.loss} o={enter(t, b.long, 0.3) * out} />
      <Part x={74} y={17} w={18} h={7} label="模型" color={trace.loss} o={enter(t, b.long, 0.3) * out} />
      <Line d="M83 17H90V31H74V22M72.6 23.6L74 21.6L75.4 23.6" p={(t - b.back + 0.2) / 0.8} color={trace.loss} sw={0.45} o={out} />
      <T x={74} y={36} size={2.8} o={enter(t, b.back, 0.3) * out}>
        输出又当输入
      </T>
      <T x={74} y={43} size={2.8} color={MUTED} o={enter(t, b.astray, 0.3) * fade(t, b.smooth - 0.5)}>
        从偏了的地方接着走
      </T>
      <T x={74} y={43} size={3} weight={600} o={enter(t, b.smooth, 0.3) * out}>
        每步都顺{t > b.gone ? "，合起来可能走样" : ""}
      </T>
      <T x={74} y={49} size={2.4} color={MUTED} o={enter(t, b.bit, 0.3) * out}>
        虚线是按规律算的
      </T>
      <T x={74} y={11} size={2.8} color={MUTED} o={enter(t, b.nofix1, 0.3) * out}>
        没有真实画面来纠正
      </T>
    </>
  )
}

function Four({ t, b }: StageProps) {
  if (t < b.debate - 0.1 || t > b.recap + 0.6) return null
  const out = fade(t, b.recap)
  return (
    <>
      <T x={50} y={11} size={3.6} weight={600} o={enter(t, b.q, 0.3) * out}>
        学到世界怎么运动了吗？
      </T>
      <T x={50} y={17} size={3} color={MUTED} o={enter(t, b.open2, 0.3) * out}>
        还在争论
      </T>
      <Box x={26} y={34} w={40} h={24} o={enter(t, b.hope - 0.3, 0.3) * out} />
      <T x={26} y={27} size={3} weight={600} o={enter(t, b.hope - 0.3, 0.3) * out}>
        Sora 的报告
      </T>
      <T x={26} y={34} size={2.8} o={enter(t, b.hope, 0.3) * out}>
        有希望通向世界模拟器
      </T>
      <T x={26} y={40} size={2.8} o={enter(t, b.glass, 0.3) * out}>
        但玻璃碎裂做不准
      </T>
      <Box x={74} y={34} w={40} h={24} o={enter(t, b.sim - 0.3, 0.3) * out} />
      <T x={74} y={27} size={3} weight={600} o={enter(t, b.sim, 0.3) * out}>
        Kang 等的实验（2024）
      </T>
      <T x={74} y={33} size={2.8} o={enter(t, b.same, 0.3) * out}>
        和训练相似：很准
      </T>
      <T x={74} y={38} size={2.8} o={enter(t, b.beyond, 0.3) * out}>
        超出范围：错
      </T>
      <T x={74} y={43} size={2.6} color={MUTED} o={enter(t, b.near, 0.3) * out}>
        像照着最近的例子办
      </T>
    </>
  )
}

const EXAMPLES = deal(3, frameCount(5), false)

function Five({ t, b }: StageProps) {
  if (t < b.recap - 0.1) return null
  // Half speed so the five-second example fills the recap without jumping back to the start.
  const at = Math.floor(Math.max(0, t - b.clips) / (2 * FILE.dt))
  return (
    <>
      {EXAMPLES.map(({ frames }, i) => (
        <React.Fragment key={i}>
          <Frame p={frames[Math.min(at, frames.length - 1)]} x={7 + i * 22.5} y={18} s={19} o={enter(t, b.clips + i * 0.12, 0.3)} />
          <T x={16.5 + i * 22.5} y={41} size={3} o={enter(t, b.mix, 0.3)}>
            {t > b.guess ? "模拟？模型？" : `片段${"甲乙丙丁"[i]}`}
          </T>
        </React.Fragment>
      ))}
      <T x={50} y={49} size={3} weight={600} o={enter(t, b.longer, 0.3)}>
        猜完，再换长一点的片段
      </T>
    </>
  )
}

function Stage(p: StageProps) {
  return (
    <>
      <ChapterMark t={p.t} chapters={CHAPTERS} />
      <One {...p} />
      <Two {...p} />
      <Three {...p} />
      <Four {...p} />
      <Five {...p} />
    </>
  )
}

export const film: LessonFilmDef = { title: "视频与世界模型", audio, timing, poster: timing.beats.gone + 0.5, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
