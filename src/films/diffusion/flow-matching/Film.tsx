import { trace } from "@/lab/colors"
import { Dots } from "@/widgets/diffusion/diffusion-draw"
import { LAB_TITLE } from "@/widgets/diffusion/FlowRaceLab"
import { TRACED, tracePath, walk } from "@/widgets/diffusion/flow-core"
import { realPoints } from "@/widgets/diffusion/points-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 流匹配与少步采样, five chapters. Noise and ring data share one coordinate system.
 *
 * 1 慢在步数        a real 30-step diffusion run of the moons, one tick per network call.
 * 2 直线路径        noise cloud → ring data; straight lines join random pairs; one point on a line with its arrow → 流匹配.
 * 3 为什么弯        two lines cross, one arrow each, their average; then the real learned routes on the moons, whose bends show (tracePath, 30 steps).
 * 4 少步办法        the reflowed routes (straight); small schematics for 蒸馏 and 一致性模型.
 * 5 动手            the experiment title.
 * Where one straight step lands (the prediction) is never shown. Times come only from beats.
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
export const DIFF = walk("diffusion", "moons", 30)
export const STRAIGHT = walk("straight", "moons", 30)
export const REFLOW = walk("reflow", "moons", 30)
export const RING = walk("straight", "ring", 30)
const NOISE = RING.frames[0]
const DATA = realPoints("ring", NOISE.length / 2, 3)

const during = (t: number, a: number, z: number, fin = 0.4, fout = 0.35) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const head = (t: number, from: number, to: number, text: string) => (
  <T x={50} y={6.5} size={3.4} weight={600} o={during(t, from, to - 0.1, 0.3, 0.25)}>
    {text}
  </T>
)

function One({ t, b }: StageProps) {
  if (t > b.line + 0.2) return null
  const o = 1 - enter(t, b.line - 0.5, 0.45)
  const f = Math.floor(lerp(0, 30, Math.min(1, Math.max(0, (t - b.many + 0.6) / (b.time - b.many)))))
  return (
    <>
      {head(t, b.good - 0.6, b.call - 0.2, "扩散出图常要走很多步")}
      {head(t, b.call - 0.1, b.less - 0.2, "本课的走法每步调用一次网络")}
      {head(t, b.less - 0.1, b.bendy - 0.4, "能不能少走几步？")}
      {head(t, b.bendy - 0.3, b.line - 0.4, "扩散的路一般是弯的（细线）")}
      <Svg>
        <g opacity={o}>
          <path d={tracePath(DIFF.frames, 44, 31, 9.5, f)} stroke={trace.weights} strokeWidth={0.2} opacity={enter(t, b.road - 0.2, 0.4)} />
          <Dots points={DIFF.frames[f]} cx={44} cy={31} scale={9.5} r={0.45} />
          {Array.from({ length: 30 }, (_, i) => (
            <rect key={i} x={76 + (i % 5) * 3.4} y={20 + Math.floor(i / 5) * 3.4} width={2.6} height={2.6} stroke="none" fill={i < f ? trace.loss : "var(--muted)"} />
          ))}
        </g>
      </Svg>
      <T x={84} y={45} size={2.8} o={o} className="tabular">
        网络调用 {f} 次
      </T>
    </>
  )
}

const CX = 50
const CY = 30
const K = 9
const project = (points: Float32Array, i: number) => [CX + points[2 * i] * K, CY - points[2 * i + 1] * K] as const
const pair = (i: number) => `M${project(NOISE, i)}L${project(DATA, i)}`
const selected = 5
const start = project(NOISE, selected)
const end = project(DATA, selected)
const offset = selected * 2
export const VELOCITY = [DATA[offset] - NOISE[offset], DATA[offset + 1] - NOISE[offset + 1]]
const angle = Math.atan2(-VELOCITY[1], VELOCITY[0]) * 180 / Math.PI
const arrowLength = Math.hypot(...VELOCITY) * K * 0.5

function Two({ t, b }: StageProps) {
  if (t < b.line - 0.6 || t > b.train1 + 0.2) return null
  const o = enter(t, b.line - 0.3, 0.45) * (1 - enter(t, b.train1 - 0.4, 0.45))
  const lines = Math.floor(lerp(0, 24, enter(t, b.link - 0.1, 1.2)))
  const mid = [lerp(start[0], end[0], 0.4), lerp(start[1], end[1], 0.4)] as const
  const moving = easeInOut((t - b.walk + 0.2) / 2)
  return (
    <>
      {head(t, b.line - 0.2, b.spot - 0.2, "随机配对：噪声和环上的数据")}
      {head(t, b.spot - 0.1, b.ans - 0.2, "给定位置和时间，往哪走、走多快？")}
      {head(t, b.ans - 0.1, b.vf - 0.2, "速度 = 数据 − 噪声（方向和快慢）")}
      <Term x={50} y={6} size={3.8} word="流匹配" gloss="让网络学一个速度场" o={during(t, b.vf - 0.1, b.go - 0.3)} />
      {head(t, b.go - 0.2, b.train1 - 0.2, "沿学到的速度场走向环")}
      <Svg>
        <g opacity={o}>
          <path d={Array.from({ length: lines }, (_, k) => pair(k)).join("")} stroke={MUTED} strokeWidth={0.15} opacity={0.6 * (1 - enter(t, b.spot - 0.3, 0.4))} />
          <path d={pair(selected)} stroke={trace.data} strokeWidth={0.45} opacity={enter(t, b.spot - 0.3, 0.3) * (1 - enter(t, b.vf, 0.4))} />
          <circle cx={mid[0]} cy={mid[1]} r={1} fill={trace.data} stroke="none" opacity={during(t, b.spot, b.vf)} />
          <path transform={`translate(${mid}) rotate(${angle})`} d={`M0 0H${arrowLength}m-1.5 -1.2l1.5 1.2l-1.5 1.2`} stroke={trace.weights} strokeWidth={0.8} opacity={during(t, b.dir, b.vf)} />
          <g opacity={1 - enter(t, b.go - 0.3, 0.4)}>
            <Dots points={NOISE} cx={CX} cy={CY} scale={K} r={0.35} color={MUTED} opacity={enter(t, b.z - 0.2, 0.4)} />
            <Dots points={DATA} cx={CX} cy={CY} scale={K} r={0.35} opacity={enter(t, b.x - 0.2, 0.4)} />
          </g>
          {t > b.go - 0.3 && <Dots points={RING.frames[Math.round(moving * (RING.frames.length - 1))]} cx={CX} cy={CY} scale={K} r={0.45} />}
        </g>
      </Svg>
      <T x={27} y={52} size={2.6} color={MUTED} o={o * enter(t, b.z - 0.2, 0.3) * (1 - enter(t, b.go - 0.3, 0.3))}>
        噪声
      </T>
      <T x={73} y={52} size={2.6} o={o * enter(t, b.x - 0.2, 0.3) * (1 - enter(t, b.go - 0.3, 0.3))}>
        数据
      </T>
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.train1 - 0.4 || t > b.ways + 0.2) return null
  const o = enter(t, b.train1 - 0.2, 0.45) * (1 - enter(t, b.ways - 0.3, 0.4))
  const real = enter(t, b.turn - 0.3, 0.6)
  const P = [50, 30] as const
  return (
    <>
      {head(t, b.train1 - 0.2, b.many2 - 0.2, "训练时连的是直线，走起来常常弯")}
      {head(t, b.many2 - 0.1, b.mean - 0.2, "同一形状、同一时刻、同一位置")}
      {head(t, b.mean - 0.1, b.turn - 0.3, "平方误差下，最优速度是向量平均")}
      {head(t, b.turn - 0.2, b.ways - 0.3, "换成月牙，看实际走出的弯路")}
      <Svg>
        <g opacity={o * (1 - real)}>
          <path d="M26 18L74 42M26 42L74 18" stroke={MUTED} strokeWidth={0.3} opacity={enter(t, b.many2 - 0.2, 0.4)} />
          <circle cx={P[0]} cy={P[1]} r={1} fill={trace.data} stroke="none" />
          <path d={`M${P}l10 5M${P}l10 -5`} stroke={trace.data} strokeWidth={0.7} opacity={enter(t, b.one - 0.2, 0.4)} />
          <path d={`M${P}h10m-2 -1.4l2 1.4l-2 1.4`} stroke={trace.weights} strokeWidth={0.9} opacity={enter(t, b.mean - 0.2, 0.3)} />
        </g>
        <g opacity={o * real}>
          <path d={tracePath(STRAIGHT.frames, 50, 32, 10)} stroke={trace.weights} strokeWidth={0.3} />
          <Dots points={STRAIGHT.frames[0].subarray(0, 2 * TRACED)} cx={50} cy={32} scale={10} r={0.5} color={MUTED} />
          <Dots points={STRAIGHT.end} cx={50} cy={32} scale={10} r={0.4} />
        </g>
      </Svg>
      <T x={65} y={33.5} size={2.6} anchor="start" color={trace.weights} o={o * (1 - real) * enter(t, b.mean - 0.1, 0.3)}>
        平均
      </T>
    </>
  )
}

function Four({ t, b }: StageProps) {
  if (t < b.ways - 0.4 || t > b.drop + 0.2) return null
  const o = enter(t, b.ways - 0.2, 0.45) * (1 - enter(t, b.drop - 0.45, 0.4))
  const routes = o * (1 - enter(t, b.kd - 0.4, 0.45))
  const others = o * enter(t, b.kd - 0.2, 0.4)
  const straighter = enter(t, b.matched - 0.3, 0.8)
  const hop = (x: number) => `M${x} 22q3 -4 6 0`
  return (
    <>
      {head(t, b.ways - 0.2, b.re - 0.2, "少走几步：常见几类办法")}
      {head(t, b.re - 0.1, b.matched - 0.2, "拉直：用自己走出的起点和终点重训")}
      {head(t, b.matched - 0.1, b.kd - 0.3, "这次重训也多练了起点速度")}
      <Term x={50} y={6} size={3.8} word="蒸馏" gloss="学生一步顶老师好几步" o={during(t, b.kd - 0.2, b.cm - 0.3)} />
      <Term x={50} y={6} size={3.8} word="一致性模型" gloss="从路上任一处直接给出终点" o={during(t, b.cm - 0.2, b.sv - 0.4)} />
      {head(t, b.sv - 0.3, b.save - 0.3, "不重训：换更省步的求解器")}
      {head(t, b.save - 0.2, b.drop - 0.5, "少走几步通常省时，画质要单独看")}
      <Svg>
        <g opacity={routes}>
          <path d={tracePath(STRAIGHT.frames, 50, 32, 10)} stroke={trace.weights} strokeWidth={0.3} opacity={1 - straighter} />
          <path d={tracePath(REFLOW.frames, 50, 32, 10)} stroke={trace.good} strokeWidth={0.3} opacity={straighter} />
          <Dots points={REFLOW.end} cx={50} cy={32} scale={10} r={0.4} opacity={straighter} />
        </g>
        <g opacity={others}>
          <path d={[0, 1, 2, 3].map((i) => hop(32 + i * 6)).join("")} stroke={MUTED} />
          <path d="M32 33q12 -10 24 0" stroke={trace.good} strokeWidth={0.6} opacity={enter(t, b.stu - 0.2, 0.4)} />
          <path d="M32 45h24" stroke={MUTED} opacity={enter(t, b.cm - 0.2, 0.3)} />
          {[34, 42, 50].map((x, i) => (
            <path key={x} d={`M${x} 45Q${(x + 56) / 2} ${37 - i} 56 45`} stroke={trace.good} opacity={enter(t, b.jump - 0.2 + i * 0.2, 0.3)} />
          ))}
        </g>
      </Svg>
      <T x={62} y={21} size={2.6} anchor="start" color={MUTED} o={others * enter(t, b.kd, 0.3)}>
        老师：很多小步（示意）
      </T>
      <T x={62} y={31} size={2.6} anchor="start" color={trace.good} o={others * enter(t, b.stu - 0.1, 0.3)}>
        学生：一大步（示意）
      </T>
      <T x={62} y={45} size={2.6} anchor="start" color={trace.good} o={others * enter(t, b.jump, 0.3)}>
        半路直接到终点（示意）
      </T>
    </>
  )
}

function Five({ t, b }: StageProps) {
  if (t < b.drop - 0.45) return null
  return (
    <>
      <T x={50} y={12} size={3.6} weight={600} o={enter(t, b.drop - 0.3, 0.4)}>
        {LAB_TITLE}
      </T>
      {["扩散路径", "直线路径", "拉直过一次"].map((name, i) => (
        <T key={name} x={22 + i * 28} y={28} size={3.2} o={enter(t, i < 2 ? b.two - 0.2 : b.third - 0.2, 0.4)}>
          {name}
        </T>
      ))}
      <T x={50} y={44} size={3} weight={600} color={trace.data} o={enter(t, b.first - 0.2, 0.4)}>
        盯住：哪一种先坏，坏成什么样
      </T>
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <One {...props} />
      <Two {...props} />
      <Three {...props} />
      <Four {...props} />
      <Five {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "流匹配与少步采样", audio, timing, poster: timing.beats.turn + 0.8, Stage, chapters: CHAPTERS }

export default function FlowMatchingFilm() {
  return <LessonFilm film={film} />
}
