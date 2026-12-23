import { trace } from "@/lab/colors"
import { BUDGETS, WIDTHS, pointOf } from "@/widgets/pretraining/scale-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, span, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 规模, five chapters. One thing carries the film: a rectangle whose width stands for parameters, whose height for
 * the tokens read, and whose area is the budget (示意, not to scale).
 *
 * 1 一笔固定的算力    a budget block → three words → C ≈ 6 N D, the 6 pointed at forward and backward.
 * 2 分给参数还是数据  the block is named a rectangle (width, height, area) → it goes wide and flat, then narrow and tall,
 *   the area unchanged → 怎么分.
 * 3 规模定律          the rectangle steps to the corner → a power-law curve (示意) with equal steps → the name.
 * 4 两篇论文的分歧    two rectangles side by side: Kaplan wide, Hoffmann square-ish → the causes later work names.
 * 5 接下来动手做什么  the lab in miniature: three budgets, seven sizes (real widths), no losses → the warning.
 *
 * The film never says how the loss moves when the model alone grows: that is the reader's bet.
 * Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const FG = "var(--foreground)"

export const FILM_NUMBERS = { budgets: BUDGETS.length, sizes: WIDTHS.map((w) => pointOf(0, w).params) }

/** A budget rectangle centred at (x, y): area stays w·h. */
function Block({ x, y, w, h, o, color = trace.weights }: { x: number; y: number; w: number; h: number; o: number; color?: string }) {
  if (o <= 0.01) return null
  return (
    <Svg>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={0.8} fill={color} fillOpacity={0.22 * o} stroke={color} strokeWidth={0.35} opacity={o} />
    </Svg>
  )
}

function ChapterOne({ t, b }: StageProps) {
  const o = span(t, b.hook, b.split - 0.2, 0.4, 0.3)
  const formula = span(t, b.six, b.split - 0.2, 0.4, 0.3)
  return (
    <>
      <Block x={50} y={24} w={20} h={16} o={o * (1 - enter(t, b.three - 0.2, 0.3)) * enter(t, b.money, 0.4)} />
      <T x={50} y={24} size={3.4} o={o * (1 - enter(t, b.three - 0.2, 0.3)) * enter(t, b.money)}>
        算力预算
      </T>
      <T x={50} y={43} size={3} color={MUTED} o={o * (1 - enter(t, b.three - 0.2, 0.3)) * enter(t, b.money + 0.4)}>
        花完就没有了
      </T>
      {[
        ["参数", b.n, 24],
        ["数据", b.d, 50],
        ["算力", b.c, 76],
      ].map(([w, at, x]) => (
        <T key={w as string} x={x as number} y={20} size={5} weight={600} o={enter(t, b.three + 0.3) * o} scale={lerp(0.9, 1, spring(t, at as number))}>
          {w as string}
        </T>
      ))}
      {formula > 0.01 && (
        <>
          <T x={50} y={34} size={4.6} weight={600} o={enter(t, b.f) * formula}>
            算力 ≈ 6 × 参数 × 读入的 token
          </T>
          <T x={50} y={44} size={3} o={enter(t, b.fb) * formula}>
            6：前向和反向各算一遍的估计
          </T>
          <T x={50} y={50} size={2.6} color={MUTED} o={enter(t, b.fb + 0.3) * formula}>
            是估算，不是精确账
          </T>
        </>
      )}
    </>
  )
}

function ChapterTwo({ t, b, still }: StageProps) {
  const o = span(t, b.split, b.power - 0.2, 0.4, 0.3)
  if (o <= 0.01) return null
  const k = (at: number) => (still ? (t >= at ? 1 : 0) : easeInOut(enter(t, at, 1)))
  // square 18×18 → wide 32.4×10 → tall 10×32.4: the area is the same
  const toWide = k(b.x2)
  const toTall = k(b.tall)
  const back = k(b.ask)
  const w = lerp(lerp(lerp(18, 32.4, toWide), 10, toTall), 18, back)
  const h = 324 / w
  return (
    <>
      <Block x={40} y={29} w={w} h={h} o={o} />
      <T x={40} y={29 + h / 2 + 3} size={2.8} o={enter(t, b.w) * o}>
        参数（宽）
      </T>
      <T x={40 - w / 2 - 1.5} y={29} size={2.8} anchor="end" o={enter(t, b.h) * o}>
        数据（高）
      </T>
      <T x={40} y={29} size={3.2} weight={600} o={enter(t, b.a) * o}>
        算力
      </T>
      <T x={74} y={14} size={3.2} o={enter(t, b.x2) * (1 - enter(t, b.tall - 0.2, 0.3)) * o}>
        参数 ×2
      </T>
      <T x={74} y={21} size={3.2} weight={600} o={enter(t, b.half) * (1 - enter(t, b.tall - 0.2, 0.3)) * o}>
        数据 ÷2
      </T>
      <T x={74} y={14} size={3.2} o={enter(t, b.small) * (1 - enter(t, b.ask - 0.2, 0.3)) * o}>
        模型小
      </T>
      <T x={74} y={21} size={3.2} weight={600} o={enter(t, b.many) * (1 - enter(t, b.ask - 0.2, 0.3)) * o}>
        读得多
      </T>
      <T x={74} y={26} size={5} weight={600} o={enter(t, b.q) * o}>
        怎么分？
      </T>
      <T x={74} y={33} size={2.8} color={MUTED} o={enter(t, b.try) * o}>
        先用小模型多试几种
      </T>
      <T x={40} y={52} size={2.4} color={FAINT} o={enter(t, b.a) * o}>
        示意：面积不变，不按比例
      </T>
    </>
  )
}

const cx = (x: number) => 14 + x * 6.4
const cy = (v: number) => 44 - v * 30

function ChapterThree({ t, b }: StageProps) {
  const o = span(t, b.power, b.kap - 0.2, 0.4, 0.3)
  if (o <= 0.01) return null
  const p = easeInOut(enter(t, b.law, 1.4))
  const curve = Array.from({ length: 41 }, (_, i) => (i / 40) * 5 * p)
    .map((x, i) => `${i ? "L" : "M"}${cx(x).toFixed(2)} ${cy(0.12 + 0.85 * 0.62 ** x).toFixed(2)}`)
    .join("")
  return (
    <>
      <Svg>
        <g opacity={o}>
          <path d="M14 10V44H50" fill="none" stroke="var(--input)" strokeWidth={0.3} />
          <path d={`M14 ${cy(0.12)}H50`} stroke="var(--border)" strokeWidth={0.3} strokeDasharray="1 1" />
          <path d={curve} fill="none" stroke={trace.loss} strokeWidth={0.6} />
          {[1, 2, 3, 4].map((x, i) => (
            <circle key={x} cx={cx(x)} cy={cy(0.12 + 0.85 * 0.62 ** x)} r={0.9 * enter(t, b.same + i * 0.3, 0.3)} fill={trace.weights} />
          ))}
        </g>
      </Svg>
      <T x={14} y={48} size={2.4} anchor="start" color={MUTED} o={o}>
        规模（每格放大同样的倍数）
      </T>
      <T x={15.5} y={11} size={2.4} anchor="start" color={MUTED} o={o}>
        损失
      </T>
      <T x={51.2} y={cy(0.12) + 2.4} size={2.4} anchor="start" color={FAINT} o={enter(t, b.ratio) * o}>
        降不掉的部分
      </T>
      <T x={50} y={53} size={2.4} color={FAINT} o={o}>
        示意曲线
      </T>
      <T x={73} y={16} size={3} o={enter(t, b.same) * o}>
        放大同样的倍数
      </T>
      <T x={73} y={23} size={3} o={enter(t, b.ratio) * o}>
        可降部分按同样比例缩小
      </T>
      <Term x={73} y={34} word="规模定律" gloss="损失随规模变化的经验规律" o={enter(t, b.name) * o} size={4.4} />
      <T x={73} y={45} size={2.8} color={MUTED} o={enter(t, b.ext) * o}>
        小实验推测大一点的结果
      </T>
    </>
  )
}

function ChapterFour({ t, b }: StageProps) {
  const o = span(t, b.kap, b.lab - 0.2, 0.4, 0.3)
  if (o <= 0.01) return null
  return (
    <>
      <T x={27} y={11} size={3} weight={600} o={enter(t, b.kap) * o}>
        Kaplan 等，2020
      </T>
      <Block x={27} y={24} w={36} h={8} o={enter(t, b.big) * o} color={trace.second} />
      <T x={27} y={24} size={2.8} o={enter(t, b.few) * o}>
        很大的模型，相对少的数据
      </T>
      <T x={73} y={11} size={3} weight={600} o={enter(t, b.ho) * o}>
        Hoffmann 等，2022
      </T>
      <Block x={73} y={26} w={17} h={17} o={enter(t, b.m400) * o} color={trace.good} />
      <T x={73} y={26} size={2.8} o={enter(t, b.dbl) * o}>
        4 倍算力：一起翻倍
      </T>
      <T x={73} y={38} size={2.6} color={MUTED} o={enter(t, b.m400) * o}>
        训了 400 多个模型
      </T>
      <T x={50} y={44} size={3} o={enter(t, b.short) * o}>
        按后者，当时不少大模型读的数据偏少
      </T>
      <T x={32} y={51} size={2.8} color={MUTED} o={enter(t, b.count) * o}>
        后续研究：参数怎么数
      </T>
      <T x={68} y={51} size={2.8} color={MUTED} o={enter(t, b.tune) * o}>
        训练怎么调
      </T>
    </>
  )
}

function ChapterFive({ t, b }: StageProps) {
  const o = enter(t, b.lab, 0.4)
  return (
    <>
      <T x={50} y={10} size={3.6} weight={600} o={o}>
        自己分一次预算
      </T>
      {["小预算", "中预算", "大预算"].map((name, i) => (
        <T key={name} x={30 + i * 20} y={18} size={3.2} o={enter(t, b.pick + i * 0.2) * o}>
          {name}
        </T>
      ))}
      <Svg>
        <g opacity={enter(t, b.size) * o}>
          {FILM_NUMBERS.sizes.map((n, i) => (
            <rect key={n} x={16 + i * 10} y={36 - (2 + i * 1.9)} width={7} height={2 + i * 1.9} rx={0.4} fill={trace.weights} fillOpacity={0.3} stroke={trace.weights} strokeWidth={0.25} />
          ))}
        </g>
      </Svg>
      <T x={50} y={40} size={2.6} color={MUTED} o={enter(t, b.size) * o}>
        7 种模型大小，参数越往右越多
      </T>
      <T x={50} y={45} size={2.8} o={enter(t, b.real) * o}>
        每个点都是离线真训出来的小模型
      </T>
      <T x={50} y={50} size={2.8} color={MUTED} o={enter(t, b.again) * (1 - enter(t, b.only - 0.2, 0.3)) * o}>
        大预算的小模型：同样的语料读很多遍
      </T>
      <T x={50} y={50} size={3.2} weight={600} o={enter(t, b.only) * o} color={FG}>
        小模型的指数，不是大模型的指数
      </T>
    </>
  )
}

export function Stage(props: StageProps) {
  const { t, b } = props
  return (
    <>
      <ChapterMark t={t} chapters={CHAPTERS} />
      {t < b.split + 0.4 && <ChapterOne {...props} />}
      {t >= b.split - 0.2 && t < b.power + 0.4 && <ChapterTwo {...props} />}
      {t >= b.power - 0.2 && t < b.kap + 0.4 && <ChapterThree {...props} />}
      {t >= b.kap - 0.2 && t < b.lab + 0.4 && <ChapterFour {...props} />}
      {t >= b.lab - 0.2 && <ChapterFive {...props} />}
    </>
  )
}

export const film: LessonFilmDef = {
  title: "规模",
  audio,
  timing,
  poster: timing.beats.x2 + 1,
  Stage,
  chapters: CHAPTERS,
}

export default function ScaleFilm() {
  return <LessonFilm film={film} />
}
