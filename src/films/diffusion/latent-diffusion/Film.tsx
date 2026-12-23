import { trace } from "@/lab/colors"
import { Digit } from "@/widgets/diffusion/diffusion-draw"
import { LAB_TITLE as LAB1 } from "@/widgets/diffusion/LatentStations"
import { LAB_TITLE as LAB2 } from "@/widgets/diffusion/LatentRoundTripLab"
import { LATENT, SD, STEPS, conditionScale, extent, pipeline, roundTrip } from "@/widgets/diffusion/latent-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, enter, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 文生图系统, five chapters. The boxes of the system are built one by one and then used once.
 *
 * 1 像素太多      a big grid of squares, the count of numbers, repeated once per step.
 * 2 潜空间        a real digit → 编码器 → 16 bars → 解码器 → the digit back (roundTrip) → 潜空间; SD's shapes.
 * 3 文字编码器    a sentence → 文字编码器 → vectors → arrows into the denoiser → 交叉注意力 → the tiny table.
 * 4 拼成系统      条件 + 噪声 (16 real random numbers) → 去噪 (the real frames) → 解码 → the digit.
 * 5 动手          the experiment titles.
 * The ratio of numbers between image and latent (the guess on the page) is not shown. Times come only from beats.
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
export const DIGIT = 4
export const ROUND = roundTrip(DIGIT, 0, 0)
export const RUN = pipeline(DIGIT, 4)
const FRAMES = RUN.frames.map((f) => Array.from(f))
const FRAME_SCALE = Math.max(...FRAMES.map(extent))
export const PREVIEW = RUN.condition.slice(0, 48)
const COUNT = SD.image[0] * SD.image[1] * SD.image[2]

const during = (t: number, a: number, z: number, fin = 0.4, fout = 0.35) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const head = (t: number, from: number, to: number, text: string) => (
  <T x={50} y={6.5} size={3.4} weight={600} o={during(t, from, to - 0.1, 0.3, 0.25)}>
    {text}
  </T>
)

/** A vector as bars around a baseline, in stage units. */
function Vec({ values, x, y, w, h, color, o, scale = extent(values) }: { values: ArrayLike<number>; x: number; y: number; w: number; h: number; color: string; o: number; scale?: number }) {
  const step = w / values.length
  return (
    <g opacity={o} stroke="none">
      {Array.from(values, (v, i) => {
        const len = (Math.abs(v) / scale) * (h / 2)
        return <rect key={i} x={x + i * step} y={v >= 0 ? y - len : y} width={step * 0.75} height={len} fill={color} />
      })}
    </g>
  )
}

function Box({ x, y, w, h, o, hot }: { x: number; y: number; w: number; h: number; o: number; hot?: boolean }) {
  return <rect x={x} y={y} width={w} height={h} rx={1} stroke={hot ? trace.weights : "var(--border)"} strokeWidth={hot ? 0.45 : 0.3} opacity={o} />
}
const Arrow = ({ x, y, o }: { x: number; y: number; o: number }) => <path d={`M${x} ${y}h4m-1.2 -1l1.2 1l-1.2 1`} stroke={MUTED} opacity={o} />

function One({ t, b }: StageProps) {
  if (t > b.shrink + 0.2) return null
  const o = 1 - enter(t, b.shrink - 0.4, 0.5)
  return (
    <>
      {head(t, b.big - 0.3, b.sq - 0.2, "一张大图，像素很多")}
      {head(t, b.sq - 0.1, b.steps - 0.2, `${SD.image[0]} × ${SD.image[1]} × ${SD.image[2]} 个数`)}
      {head(t, b.steps - 0.1, b.shrink - 0.2, "直接在像素上去噪，每步都更新整张图")}
      <Svg>
        <g opacity={o * enter(t, b.big - 0.3, 0.6)} stroke="var(--border)" strokeWidth={0.15}>
          {Array.from({ length: 17 }, (_, i) => (
            <path key={i} d={`M${34 + i * 2} 14v32M34 ${14 + i * 2}h32`} />
          ))}
        </g>
      </Svg>
      <T x={50} y={50.5} size={3.4} weight={600} color={trace.loss} o={o * enter(t, b.cnt - 0.2, 0.3)} className="tabular">
        {COUNT.toLocaleString("en-US")} 个数
      </T>
      <T x={78} y={30} size={3} anchor="start" o={o * enter(t, b.each - 0.2, 0.3)}>
        × 步数
      </T>
    </>
  )
}

function Two({ t, b }: StageProps) {
  if (t < b.shrink - 0.3 || t > b.words + 0.3) return null
  const o = enter(t, b.shrink - 0.1, 0.4) * (1 - enter(t, b.words - 0.35, 0.4))
  const sd = enter(t, b.eight - 0.3, 0.4)
  return (
    <>
      {head(t, b.shrink - 0.1, b.term - 0.3, "先压小，在小的表示里去噪")}
      <Term x={50} y={6} size={3.8} word="自编码器" gloss="编码器 + 解码器" o={during(t, b.term - 0.2, b.like - 0.3)} />
      {head(t, b.like - 0.1, b.blur - 0.2, "训练目标：解回来的图像原图")}
      {head(t, b.blur - 0.1, b.lat - 0.3, "压得狠，解回来会糊一些")}
      <Term x={50} y={6} size={3.8} word="潜空间" gloss="中间这串数所在的地方" o={during(t, b.lat - 0.2, b.eight - 0.6)} />
      {head(t, b.eight - 0.2, b.words - 0.3, "一个真实系统的形状（Stable Diffusion）")}
      <Svg>
        <g opacity={o * (1 - sd)}>
          <g stroke="none">
            <Digit image={ROUND.image} x={8} y={21} size={16} />
            <Digit image={ROUND.back} x={76} y={21} size={16} o={enter(t, b.again - 0.2, 0.4)} />
          </g>
          <Arrow x={25} y={29} o={enter(t, b.e - 0.2, 0.3)} />
          <Box x={30} y={24} w={10} h={10} o={enter(t, b.halves - 0.2, 0.3)} hot={t > b.e && t < b.d} />
          <Arrow x={41} y={29} o={enter(t, b.few - 0.2, 0.3)} />
          <Vec values={ROUND.latent} x={46} y={29} w={9} h={14} color={trace.weights} o={enter(t, b.few - 0.2, 0.4)} />
          <Arrow x={56} y={29} o={enter(t, b.d - 0.2, 0.3)} />
          <Box x={61} y={24} w={10} h={10} o={enter(t, b.halves - 0.2, 0.3)} hot={t > b.d && t < b.like} />
          <Arrow x={71.5} y={29} o={enter(t, b.again - 0.3, 0.3)} />
        </g>
        <g opacity={o * sd} stroke="none">
          <rect x={16} y={15} width={28} height={28} fill={trace.data} opacity={0.3} />
          <rect x={70} y={27} width={3.5} height={3.5} fill={trace.weights} opacity={0.8} />
        </g>
      </Svg>
      <T x={35} y={29} size={2.6} o={o * (1 - sd) * enter(t, b.e - 0.2, 0.3)}>
        编码器
      </T>
      <T x={66} y={29} size={2.6} o={o * (1 - sd) * enter(t, b.d - 0.2, 0.3)}>
        解码器
      </T>
      <T x={16} y={41} size={2.6} color={MUTED} o={o * (1 - sd) * enter(t, b.px - 0.2, 0.3)}>
        {ROUND.image.length} 个像素
      </T>
      <T x={50.5} y={41} size={2.6} color={trace.weights} o={o * (1 - sd) * enter(t, b.sx - 0.2, 0.3)}>
        {LATENT} 个数
      </T>
      <T x={30} y={48} size={3} o={o * sd} className="tabular">
        图：{SD.image.join(" × ")}
      </T>
      <Svg>
        <Arrow x={54} y={29} o={o * sd * enter(t, b.eight, 0.3)} />
      </Svg>
      <T x={72} y={48} size={3} color={trace.weights} o={o * sd * enter(t, b.ch - 0.3, 0.3)} className="tabular">
        潜空间：{SD.latent.join(" × ")}
      </T>
      <T x={72} y={36} size={2.4} color={MUTED} o={o * sd}>
        边长是原来的 1/8
      </T>
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.words - 0.4 || t > b.go + 0.3) return null
  const o = enter(t, b.words - 0.1, 0.4) * (1 - enter(t, b.go - 0.35, 0.4))
  const tiny = enter(t, b.ten - 0.3, 0.4)
  return (
    <>
      {head(t, b.words - 0.1, b.te - 0.3, "按文字画图：还差一个零件")}
      <Term x={50} y={6} size={3.8} word="文字编码器" gloss="一句话变成一组向量" o={during(t, b.te - 0.2, b.watch1 - 0.3)} />
      {head(t, b.watch1 - 0.2, b.xa - 0.3, "去噪网络每一步都看着它们")}
      <Term x={50} y={6} size={3.8} word="交叉注意力" gloss="图的部分向文字提问" o={during(t, b.xa - 0.2, b.ten - 0.3)} />
      {head(t, b.ten - 0.2, b.pair - 0.3, "小系统按数字查表")}
      {head(t, b.pair - 0.2, b.go - 0.2, "小系统用数字配图，文生图用文字配图")}
      <Svg>
        <g opacity={o}>
          <Arrow x={25} y={23} o={enter(t, b.te - 0.2, 0.3)} />
          <Box x={30} y={18} w={17} h={10} o={enter(t, b.te - 0.2, 0.3)} hot={t < b.watch1} />
          <Arrow x={48} y={23} o={enter(t, b.vec - 0.2, 0.3)} />
          {[0, 1, 2].map((i) => (
            <Box key={i} x={54} y={17 + i * 5} w={14} h={4} hot o={(1 - tiny) * enter(t, b.vec - 0.2 + i * 0.15, 0.3)} />
          ))}
          <Vec values={PREVIEW} x={54} y={24} w={18} h={10} color={trace.weights} scale={conditionScale} o={tiny} />
          <path d="M61 34v6m-1 -1.2l1 1.2l1 -1.2" stroke={MUTED} opacity={enter(t, b.watch1 - 0.2, 0.3)} />
          <Box x={50} y={41} w={22} h={9} o={enter(t, b.watch1 - 0.3, 0.3)} hot={t > b.xa && t < b.ten} />
        </g>
      </Svg>
      <T x={62} y={13} size={2.4} o={o * (1 - tiny) * enter(t, b.vec - 0.2, 0.3)}>
        一组向量（示意）
      </T>
      <T x={65} y={13} size={2.4} o={o * tiny * enter(t, b.look - 0.2, 0.3)}>
        数字 {DIGIT} 的条件向量：共 {RUN.condition.length} 个数，画前 {PREVIEW.length} 个
      </T>
      <T x={14} y={23} size={2.8} o={o}>
        {tiny < 0.5 ? "「一只猫」" : `「画一个 ${DIGIT}」`}
      </T>
      <T x={38.5} y={23} size={2.6} o={o * enter(t, b.te - 0.2, 0.3)}>
        {tiny < 0.5 ? "文字编码器" : "查表"}
      </T>
      <T x={61} y={45.5} size={2.6} o={o * enter(t, b.watch1 - 0.2, 0.3)}>
        去噪网络
      </T>
    </>
  )
}

const STOPS = ["条件", "噪声", "去噪", "解码器", "图"]
const SX = [8, 27, 46, 66, 84]

function Four({ t, b }: StageProps) {
  if (t < b.go - 0.4 || t > b.walk) return null
  const o = enter(t, b.go - 0.1, 0.4) * (1 - enter(t, b.walk - 0.5, 0.45))
  const run = Math.max(0, Math.min(1, (t - b.wash + 0.3) / Math.max(1, b.once - b.wash - 0.4)))
  const f = Math.floor(run * STEPS)
  const at = [b.cond, b.rand, b.wash, b.once, b.once + 0.4]
  const show = (i: number) => enter(t, at[i] - 0.3, 0.35)
  return (
    <>
      {head(t, b.go - 0.1, b.u - 0.3, "去噪网络同时接收数字条件和随机噪声")}
      {head(t, b.u - 0.2, b.limit - 0.3, "去噪网络：U 形网络，或 Transformer")}
      {head(t, b.limit - 0.2, b.walk - 0.5, "解码器画不出的细节，出不来")}
      <Svg>
        <g opacity={o}>
          {STOPS.map((s, i) => (
            <Box key={s} x={SX[i] - 2} y={18} w={13} h={20} o={1} hot={i === 2 && t > b.u - 0.2} />
          ))}
          <path d="M12.5 18V11H45V18m-1 -1.2l1 1.2l1 -1.2" stroke={trace.weights} opacity={show(2)} />
          {[1, 2, 3].map((i) => (
            <Arrow key={i} x={SX[i] + 12.5} y={28} o={show(i + 1)} />
          ))}
          <Vec values={PREVIEW} x={SX[0]} y={28} w={9} h={12} color={trace.weights} scale={conditionScale} o={show(0)} />
          <Vec values={RUN.noise} scale={FRAME_SCALE} x={SX[1]} y={28} w={9} h={16} color={trace.data} o={show(1)} />
          <Vec values={FRAMES[f]} scale={FRAME_SCALE} x={SX[2]} y={28} w={9} h={16} color={trace.data} o={show(2)} />
          <g stroke="none">
            <Digit image={RUN.image} x={SX[4] - 0.5} y={23} size={10} o={show(4)} />
          </g>
          <path d={`M${SX[3] + 1} 23l7 3v4l-7 3z`} stroke={trace.weights} opacity={show(3)} />
        </g>
      </Svg>
      {STOPS.map((s, i) => (
        <T key={s} x={SX[i] + 4.5} y={42} size={2.6} o={o}>
          {s}
        </T>
      ))}
      <T x={46.6} y={14.5} size={2.6} anchor="start" color={MUTED} o={o * show(2)} className="tabular">
        第 {f}/{STEPS} 步
      </T>
      <T x={SX[3] + 4.5} y={14.5} size={2.6} color={MUTED} o={o * show(3)}>
        只跑一次
      </T>
    </>
  )
}

function Five({ t, b }: StageProps) {
  if (t < b.walk - 0.5) return null
  return (
    <>
      <T x={10} y={16} size={3.4} weight={600} anchor="start" o={enter(t, b.walk - 0.3, 0.4)}>
        1　{LAB1}
      </T>
      <T x={15} y={24} size={2.8} anchor="start" o={enter(t, b.walk, 0.4)}>
        条件向量 + 随机噪声 → 去噪 → 解码
      </T>
      <T x={10} y={36} size={3.4} weight={600} anchor="start" o={enter(t, b.walk + 0.6, 0.4)}>
        2　{LAB2}
      </T>
      <T x={15} y={46} size={3} weight={600} anchor="start" color={trace.data} o={enter(t, b.io - 0.2, 0.4)}>
        每步更新 {LATENT} 个潜变量，最后解码成 {RUN.image.length} 个像素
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

export const film: LessonFilmDef = { title: "文生图系统", audio, timing, poster: timing.beats.once + 0.8, Stage, chapters: CHAPTERS }

export default function LatentDiffusionFilm() {
  return <LessonFilm film={film} />
}
