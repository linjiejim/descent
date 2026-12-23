import { trace } from "@/lab/colors"
import { Digit } from "@/widgets/diffusion/diffusion-draw"
import { LAB_TITLE as LAB1 } from "@/widgets/diffusion/GuidanceBlindLab"
import { LAB_TITLE as LAB2 } from "@/widgets/diffusion/GuidanceCloudLab"
import { batchFor } from "@/widgets/diffusion/guidance-core"
import { realDigit } from "@/widgets/diffusion/mnist-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 条件与引导, four chapters. One row of four generated digits and one pair of arrows carry the film.
 *
 * 1 条件       four digits of no particular kind → the label 4 slides into the network box → four 4s.
 * 2 猜两次     the network box splits its output into two arrows from one noisy point: 不看条件 (grey) and 看条件 (blue);
 *   the difference (purple) appears, then is extended from the grey tip → 无分类器引导.
 * 3 引导强度   a knob line 0 … 1 … 3: the arrow's tip slides along the difference; under it the same four seeds are
 *   re-generated at 0, 1 and 3. Strength 8 and the loss of coverage are left to the experiments.
 * 4 动手       the two experiment titles and the two readouts.
 * The arrows are a schematic of the formula (the picture says so); the digits are the model's own.
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
export const DIGIT = 4
// Blind rounds start at 0. Reserve seed 39 for the film.
export const ROUND = -1
const FOURS = [0, 1, 3].map((w) => batchFor(DIGIT, w, ROUND).subarray(0, 4 * 196))

const during = (t: number, a: number, z: number, fin = 0.4, fout = 0.35) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const head = (t: number, from: number, to: number, text: string) => (
  <T x={50} y={6.5} size={3.4} weight={600} o={during(t, from, to - 0.1, 0.3, 0.25)}>
    {text}
  </T>
)

function Row({ images, y, size, o, gap = 3 }: { images: Float32Array; y: number; size: number; o: number; gap?: number }) {
  if (o <= 0.01) return null
  const x0 = 50 - (4 * size + 3 * gap) / 2
  return (
    <g opacity={o} stroke="none">
      {[0, 1, 2, 3].map((i) => (
        <Digit key={i} image={images.subarray(i * 196, (i + 1) * 196)} x={x0 + i * (size + gap)} y={y} size={size} />
      ))}
    </g>
  )
}

function One({ t, b }: StageProps) {
  if (t > b.skip + 0.3) return null
  const o = 1 - enter(t, b.skip - 0.3, 0.45)
  const slide = easeInOut((t - b.four + 0.3) / 0.9)
  const fours = enter(t, b.like - 0.2, 0.7)
  const pairs = during(t, b.each - 0.2, b.four - 0.5)
  return (
    <>
      {head(t, b.den - 0.2, b.req - 0.2, "只会去噪：画出什么算什么")}
      {head(t, b.req - 0.1, b.each - 0.2, "把要求也交给网络")}
      {head(t, b.each - 0.1, b.four - 0.3, "训练时：图和数字成对给")}
      {head(t, b.four - 0.2, b.weakw - 0.2, "生成时：要 4")}
      {head(t, b.weakw - 0.1, b.skip - 0.1, "只照条件走，有时还不够像")}
      <Svg>
        <rect x={42} y={15} width={16} height={9} rx={1} stroke="var(--border)" opacity={o} />
        <Row images={FOURS[0]} y={30} size={13} o={o * (1 - fours) * (1 - pairs) * enter(t, b.den - 0.2, 0.5)} />
        <Row images={Float32Array.from([1, 4, 7, 2].flatMap((d) => Array.from(realDigit(d))))} y={30} size={13} o={o * pairs} />
        <Row images={FOURS[1]} y={30} size={13} o={o * fours} />
      </Svg>
      <T x={50} y={19.5} size={2.8} o={o}>
        去噪网络
      </T>
      <T x={lerp(16, 37, slide)} y={19.5} size={4} weight={600} color={trace.data} o={o * enter(t, b.req - 0.1, 0.3)}>
        4
      </T>
      <Term x={17} y={28} size={3.4} word="条件" gloss="生成时给的要求" o={during(t, b.term - 0.1, b.each - 0.3)} />
      {[1, 4, 7, 2].map((d, i) => (
        <T key={d} x={50 - (4 * 13 + 9) / 2 + i * 16 + 6.5} y={47} size={2.8} color={trace.data} o={o * pairs * enter(t, b.num - 0.2, 0.3)}>
          条件 {d}
        </T>
      ))}
    </>
  )
}

// the arrow schematic: a noisy point at P, the two guesses end at U and C
const P = [22, 37] as const
const U = [42, 23] as const
const C = [50, 28] as const
const at = (w: number) => [U[0] + w * (C[0] - U[0]), U[1] + w * (C[1] - U[1])] as const

function Arrow({ to, color, o, from = P }: { from?: readonly [number, number]; to: readonly [number, number]; color: string; o: number }) {
  const a = Math.atan2(to[1] - from[1], to[0] - from[0])
  const tip = (d: number) => `${to[0] - 1.6 * Math.cos(a + d)} ${to[1] - 1.6 * Math.sin(a + d)}`
  return <path d={`M${from[0]} ${from[1]}L${to[0]} ${to[1]}M${tip(0.5)}L${to[0]} ${to[1]}L${tip(-0.5)}`} stroke={color} strokeWidth={0.5} opacity={o} />
}

function Two({ t, b }: StageProps) {
  if (t < b.skip - 0.3 || t > b.sc + 0.6) return null
  const o = enter(t, b.skip - 0.1, 0.4) * (1 - enter(t, b.sc - 0.3, 0.45))
  const w = lerp(1, 3, easeInOut((t - b.times + 0.4) / 1))
  return (
    <>
      {head(t, b.skip - 0.1, b.same - 0.2, "训练时偶尔不给条件")}
      {head(t, b.same - 0.1, b.gapw - 0.2, "同一个网络，两种猜测")}
      {head(t, b.gapw - 0.1, b.eq - 0.2, "差：条件往哪边拉")}
      {head(t, b.eq - 0.1, b.from - 0.2, "相减后，留下这一步条件改变的部分")}
      {head(t, b.from - 0.1, b.cfg - 0.2, "从灰箭头出发，沿着差多走几倍")}
      <Term x={50} y={6} size={3.8} word="无分类器引导" gloss="不另外训练分类器" o={during(t, b.cfg - 0.1, b.sc - 0.3)} />
      <Svg>
        <circle cx={P[0]} cy={P[1]} r={1} fill="var(--foreground)" stroke="none" opacity={o} />
        <Arrow to={U} color={MUTED} o={o * enter(t, b.pl - 0.3, 0.4)} />
        <Arrow to={C} color={trace.data} o={o * enter(t, b.wc - 0.3, 0.4)} />
        <Arrow from={U} to={C} color={trace.weights} o={o * enter(t, b.gapw - 0.2, 0.4) * (1 - enter(t, b.from, 0.3))} />
        <Arrow from={U} to={at(w)} color={trace.weights} o={o * enter(t, b.from, 0.3)} />
        <Arrow to={at(w)} color={trace.good} o={o * enter(t, b.times, 0.4)} />
      </Svg>
      <T x={P[0]} y={42} size={2.6} o={o}>
        带噪的样本
      </T>
      <T x={U[0]} y={19} size={2.6} color={MUTED} o={o * enter(t, b.pl - 0.2, 0.3)}>
        不看条件的猜测
      </T>
      <T x={C[0] + 1.5} y={28} size={2.6} anchor="start" color={trace.data} o={o * enter(t, b.wc - 0.2, 0.3)}>
        看条件的猜测
      </T>
      <T x={at(w)[0] + 2} y={at(w)[1]} size={2.6} anchor="start" color={trace.good} o={o * enter(t, b.times + 0.2, 0.3)} className="tabular">
        引导后（{w.toFixed(0)} 倍）
      </T>
      <T x={50} y={52} size={2.4} color={MUTED} o={o * enter(t, b.pl, 0.3)}>
        箭头是示意：真实的猜测是一长串数
      </T>
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.sc - 0.4 || t > b.first + 0.2) return null
  const o = enter(t, b.sc - 0.1, 0.4) * (1 - enter(t, b.first - 0.35, 0.4))
  const w = lerp(0, 1, easeInOut((t - b.o1 + 0.2) / 0.8)) + lerp(0, 2, easeInOut((t - b.gt + 0.2) / 1))
  const x = (v: number) => 26 + v * 12
  return (
    <>
      {head(t, b.sc - 0.1, b.z - 0.2, "倍数 = 引导强度")}
      {head(t, b.z - 0.1, b.o1 - 0.2, "强度 0：没听要求")}
      {head(t, b.o1 - 0.1, b.gt - 0.2, "强度 1：按条件走")}
      {head(t, b.gt - 0.1, b.sd - 0.2, "强度大于 1：推得更远")}
      {head(t, b.sd - 0.1, b.toll - 0.2, "示范共用起点，盲猜另换一批图")}
      {head(t, b.toll - 0.1, b.per - 0.2, "代价是什么？下面自己量")}
      {head(t, b.per - 0.1, b.not - 0.3, "每一步：网络算 2 次")}
      {head(t, b.not - 0.2, b.first - 0.3, "引导强度不是越大越好")}
      <Svg>
        <g opacity={o}>
          <path d={`M${x(0)} 16H${x(4)}`} stroke={MUTED} />
          {[0, 1, 3].map((v) => (
            <path key={v} d={`M${x(v)} 15v2`} stroke={MUTED} />
          ))}
          <circle cx={x(w)} cy={16} r={1.2} fill={trace.weights} stroke="none" />
        </g>
        <Row images={FOURS[0]} y={27} size={15} o={o * (1 - enter(t, b.o1 - 0.1, 0.5))} />
        <Row images={FOURS[1]} y={27} size={15} o={o * during(t, b.o1 - 0.1, b.gt - 0.1, 0.5, 0.5)} />
        <Row images={FOURS[2]} y={27} size={15} o={o * enter(t, b.gt - 0.1, 0.5)} />
      </Svg>
      {[0, 1, 3].map((v) => (
        <T key={v} x={x(v)} y={20.5} size={2.6} color={MUTED} o={o} className="tabular">
          {v}
        </T>
      ))}
      <T x={x(4) + 3} y={16} size={2.6} anchor="start" color={MUTED} o={o}>
        引导强度
      </T>
      <T x={50} y={48} size={2.6} color={MUTED} o={o * enter(t, b.z, 0.3)}>
        同样的 4 团起点噪声，要的都是「4」
      </T>
      <T x={50} y={52.5} size={2.6} color={trace.error} o={o * enter(t, b.dbl - 0.2, 0.3)}>
        不看条件一次 + 看条件一次
      </T>
    </>
  )
}

function Four({ t, b }: StageProps) {
  if (t < b.first - 0.4) return null
  return (
    <>
      <T x={10} y={13} size={3.4} weight={600} anchor="start" o={enter(t, b.first - 0.2, 0.4)}>
        1　{LAB1}
      </T>
      <T x={15} y={21} size={2.8} anchor="start" o={enter(t, b.four4 - 0.2, 0.4)}>
        4 批图，顺序打乱
      </T>
      <T x={15} y={27} size={2.8} anchor="start" o={enter(t, b.which - 0.2, 0.4)}>
        认出每批的引导强度
      </T>
      <T x={10} y={37} size={3.4} weight={600} anchor="start" o={enter(t, b.sec - 0.2, 0.4)}>
        2　{LAB2}
      </T>
      <T x={15} y={46} size={3} weight={600} anchor="start" color={trace.data} o={enter(t, b.onn - 0.2, 0.4)}>
        贴近形状的点占比
      </T>
      <T x={48} y={46} size={3} weight={600} anchor="start" color={trace.data} o={enter(t, b.cov - 0.2, 0.4)}>
        形状覆盖率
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
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "条件与引导", audio, timing, poster: timing.beats.pull + 0.8, Stage, chapters: CHAPTERS }

export default function GuidanceFilm() {
  return <LessonFilm film={film} />
}
