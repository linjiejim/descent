import { trace } from "@/lab/colors"
import { EXAMPLE_POEMS } from "@/widgets/interpretability/sae-core"
import { LAB_TITLE } from "@/widgets/interpretability/SaeLab"
import data from "@/widgets/interpretability/sae-film.json"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import { FG, Head, MUTED, Todo, during } from "../parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 稀疏自编码器, five chapters. One thing carries the film: a short column of mixed numbers on the left, a long row
 * of candidate features in the middle of which only a few light, and the numbers put back together on the right.
 *
 * 1 把叠起来的拆开      one column, three colours mixed in one cell.
 * 2 稀疏自编码器        the column fans out into a grid of candidates, a few light, lines bring them back.
 * 3 稀疏和还原          the reader sees more/fewer lit cells and a gap bar; our measured numbers land.
 * 4 给特征起名          four real places where one feature is strong, a name with a question mark.
 * 5 动手                the experiment's title.
 *
 * The overlap between two seeds (the prediction) is never on screen. The feature shown in chapter 4 is none of the
 * four the experiment asks about.
 */

const CHAPTERS = chaptersOf(script, timing)
export const FILM_NUMBERS = {
  inputs: data.inputs,
  features: data.features,
  active: String(Math.round(data.heldOut.active)),
  lost: `${Math.round(data.heldOut.unexplained * 100)}%`,
}
export const EXAMPLES = data.examples

/** 16 × 8 stands for the 256 candidates (two to a cell); which few light is illustrative. */
const LIT = [9, 46, 71, 102]
const COLS = 16

function Machine({ t, b }: StageProps) {
  if (t < b.hook - 0.5 || t > b.know - 0.2) return null
  const out = 1 - enter(t, b.know - 0.8, 0.5)
  const grid = enter(t, b.word - 0.3, 0.5) * out
  const back = enter(t, b.use - 0.2, 0.5) * out
  const many = enter(t, b.like - 0.2) * (1 - enter(t, b.man - 2, 0.4))
  const fewer = 1 - enter(t, b.trade - 0.2) + enter(t, b.like - 0.2)
  return (
    <>
      <Svg>
        {Array.from({ length: 8 }, (_, i) => (
          <rect key={i} x={8} y={18 + i * 3} width={4} height={2.6} rx={0.3} fill={i % 3 === 0 ? trace.data : i % 3 === 1 ? trace.loss : trace.second} opacity={out * enter(t, b.stack - 0.6 + i * 0.05) * 0.8} />
        ))}
        {Array.from({ length: data.features / 2 }, (_, i) => {
          const x = 26 + (i % COLS) * 2.7
          const y = 19 + Math.floor(i / COLS) * 2.7
          const k = LIT.indexOf(i)
          const extra = many > 0.5 && i % 9 === 4
          const on = (k >= 0 && (k < 3 || fewer > 0.5)) || extra
          return <rect key={i} x={x} y={y} width={2.2} height={2.2} rx={0.3} fill={on ? trace.weights : "var(--muted)"} opacity={grid * (on ? enter(t, b.few2 - 0.3) * 0.9 + 0.1 : 1)} />
        })}
        {LIT.map((i, k) => (
          <line key={i} x1={26 + (i % COLS) * 2.7 + 1.1} y1={19 + Math.floor(i / COLS) * 2.7 + 1.1} x2={82} y2={29} stroke={trace.weights} strokeWidth={0.2 + pulse(t, b.rebuild + k * 0.1) * 0.5} opacity={back * 0.7} />
        ))}
        {Array.from({ length: 8 }, (_, i) => (
          <rect key={i} x={84} y={18 + i * 3} width={4} height={2.6} rx={0.3} fill={i % 3 === 0 ? trace.data : i % 3 === 1 ? trace.loss : trace.second} opacity={back * (t > b.rough && t < b.like && i % 2 ? 0.25 : 0.7)} />
        ))}
      </Svg>
      <T x={10} y={45} size={2.4} color={MUTED} o={out * enter(t, b.stack - 0.3)}>
        {data.inputs} 个数
      </T>
      <T x={47} y={45} size={2.4} color={MUTED} o={grid * enter(t, b.to - 0.2)}>
        {data.features} 个候选特征（画面每格代表两个，亮哪几格是示意）
      </T>
      <T x={86} y={45} size={2.4} color={MUTED} o={back}>
        拼回去
      </T>
      <Term x={47} y={50} word="稀疏自编码器" gloss="只许少数特征亮" size={3.2} o={during(t, b.word - 0.1, b.from - 0.4)} scale={lerp(1.15, 1, spring(t, b.word))} />
      <Term x={47} y={50} word="字典" gloss="每个特征一个方向" size={3.2} o={during(t, b.book - 0.2, b.trade - 0.4)} />
      <T x={47} y={51} size={3.2} weight={600} o={out * during(t, b.ten - 0.2, b.know - 0.6)} className="tabular">
        平均亮约 {FILM_NUMBERS.active} 个，未还原的方差约 {FILM_NUMBERS.lost}
      </T>
    </>
  )
}

function Heads({ t, b }: StageProps) {
  if (t > b.you - 0.4) return null
  return (
    <Head
      t={t}
      end={b.you - 0.4}
      items={[
        [b.last, "很多特征可能叠在一起存"],
        [b.split, "能不能一个个拆出来？"],
        [b.small, "另训一个小网络"],
        [b.from, "摊到更多的候选特征上"],
        [b.rule, "每个位置只让很少几个亮"],
        [b.use, "只用亮着的几个拼回去"],
        [b.trade, "亮得越少，拼得越粗"],
        [b.like, "拼得更像，亮的就得多"],
        [b.ten, "我们这个的实测"],
        [b.know, `前 ${EXAMPLE_POEMS} 首训练诗，每首取最亮的一处`],
        [b.man, "起的名字是猜测"],
        [b.good, "拿名字去预测新句子"],
        [b.right, "有时准，有时失灵"],
        [b.only, "只看最强的几处，会显得很干净"],
        [b.some, "有的特征说不清是什么"],
        [b.say, "说不清，就写说不清"],
      ]}
    />
  )
}

function Examples({ t, b }: StageProps) {
  if (t < b.know - 0.5 || t > b.you) return null
  const out = 1 - enter(t, b.some - 0.6, 0.4)
  return (
    <>
      {EXAMPLES.map((e, i) => (
        <div key={i}>
          <T x={38} y={19 + i * 6.5} size={3.4} anchor="end" o={out * enter(t, b.strong - 0.4 + i * 0.2)}>
            {e.before}
          </T>
          <T x={41} y={19 + i * 6.5} size={3.4} weight={600} color={trace.weights} o={out * enter(t, b.strong - 0.4 + i * 0.2)}>
            {e.at}
          </T>
          <Svg>
            <rect x={45} y={17.8 + i * 6.5} width={e.a * 6} height={2.4} rx={0.3} fill={trace.weights} opacity={out * enter(t, b.strong + i * 0.2)} />
          </Svg>
          <T x={46.5 + e.a * 6} y={19 + i * 6.5} size={2.4} anchor="start" color={MUTED} o={out * enter(t, b.strong + i * 0.2)} className="tabular">
            {e.a.toFixed(1)}
          </T>
        </div>
      ))}
      <T x={82} y={28} size={4} weight={600} o={out * enter(t, b.man - 0.2)} scale={lerp(1.2, 1, spring(t, b.man))}>
        「万」？
      </T>
      <T x={82} y={34} size={2.6} color={MUTED} o={out * enter(t, b.hyp - 0.2)}>
        这是猜测
      </T>
      <T x={50} y={47} size={2.6} color={MUTED} o={out * enter(t, b.pred - 0.2)}>
        下一步：拿它去预测没看过的句子
      </T>
      <T x={50} y={30} size={5} weight={600} color={FG} o={during(t, b.vague - 0.2, b.you - 0.5)} scale={lerp(1.2, 1, spring(t, b.vague))}>
        看不懂
      </T>
    </>
  )
}

function Last(p: StageProps) {
  const { b, t } = p
  if (t < b.you - 0.5) return null
  return (
    <Todo
      {...p}
      items={[
        { at: b.you - 0.3, title: LAB_TITLE, sub: "4 个特征，先起名，再猜 6 处亮不亮", subAt: b.six - 0.2 },
        { at: b.eye - 0.3, title: "猜错的时候", sub: "看是哪里和名字对不上", subAt: b.miss - 0.2 },
      ]}
    />
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Heads {...props} />
      <Machine {...props} />
      <Examples {...props} />
      <Last {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "稀疏自编码器", audio, timing, poster: timing.beats.to + 1, Stage, chapters: CHAPTERS }

export default function SaeFilm() {
  return <LessonFilm film={film} />
}
