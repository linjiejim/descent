import { trace } from "@/lab/colors"
import { LAB_TITLE, TARGET, readback } from "@/widgets/interpretability/SuperpositionLab"
import { COLORS } from "@/widgets/interpretability/superposition-colors"
import { EVAL_COUNT, EVAL_SEED, FEATURE_NAMES, arrowsFrom, bestBias, sample } from "@/widgets/interpretability/superposition-core"
import data from "@/widgets/interpretability/superposition-numbers.json"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import { FG, Head, MUTED, Todo, during } from "../parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 特征与叠加, five chapters. One thing carries the film: a plane with two axes (the two neurons) and arrows in it.
 *
 * 1 一个神经元管好几件事   one circle, three unrelated things light it up.
 * 2 用方向表示特征的假说             the circle becomes the plane: one arrow (a feature), the axes named, then more arrows than axes.
 * 3 玩具模型               five bars of values squeeze into the two axes and come back; an arrow lighting drags the others.
 * 4 稀疏才挤得下           the five arrows move from the dense arrangement to the trained pentagon (data from the toy's training).
 * 5 动手                   the experiment's title and what to watch.
 *
 * What the dense arrangement is (the prediction) is never on screen: the arrows start from a hand-placed bunch.
 */

const CHAPTERS = chaptersOf(script, timing)
/** the trained arrows at sparsity 0.9 */
export const PENTAGON = data.trained[data.sparsities.indexOf(TARGET.S)].W as [number, number][]
/** before that, five arrows bunched by hand */
const BUNCH = arrowsFrom([0, 25, 50, 75, 100], FEATURE_NAMES.map(() => true))
const vals = FEATURE_NAMES.map((_, i) => i === 0 ? 1 : 0)
const back = readback(BUNCH, bestBias(BUNCH, sample(TARGET.S, EVAL_COUNT, EVAL_SEED)), 0)

const CX = 62
const CY = 32
const R = 14

function Plane({ t, b, still }: StageProps) {
  if (t < b.main - 0.6 || t > b.you - 0.3) return null
  const o = enter(t, b.main - 0.4, 0.6) * (1 - enter(t, b.you - 0.9, 0.5))
  const m = still ? (t >= b.all ? 1 : 0) : easeInOut((t - b.very) / 2)
  const arrows = BUNCH.map((v, i): [number, number] => [lerp(v[0], PENTAGON[i][0], m), lerp(v[1], PENTAGON[i][1], m)])
  const appear = [b.arrow, b.more - 0.5, b.more - 0.2, b.more + 0.1, b.more + 0.4]
  return (
    <>
      <Svg>
        <line x1={CX - R - 3} x2={CX + R + 3} y1={CY} y2={CY} stroke={MUTED} strokeWidth={0.2} opacity={o} />
        <line x1={CX} x2={CX} y1={CY - R - 3} y2={CY + R + 3} stroke={MUTED} strokeWidth={0.2} opacity={o} />
        {arrows.map(([x, y], i) => {
          const g = o * enter(t, appear[i], 0.4)
          const lit = i === 0 || !back[i] ? 0 : pulse(t, b.leak + 0.1 * i)
          return (
            <g key={i}>
              <line x1={CX} y1={CY} x2={CX + x * R} y2={CY - y * R} stroke={COLORS[i]} strokeWidth={0.6 + lit} opacity={g} />
              <circle cx={CX + x * R} cy={CY - y * R} r={0.9 + lit} fill={COLORS[i]} opacity={g} />
            </g>
          )
        })}
      </Svg>
      {arrows.map(([x, y], i) => (
        <T key={i} x={CX + x * (R + 3)} y={CY - y * (R + 3)} size={2.6} o={o * enter(t, b.five - 0.2 + i * 0.1) }>
          {FEATURE_NAMES[i]}
        </T>
      ))}
      <T x={CX + R + 5} y={CY + 2.6} size={2.4} color={MUTED} anchor="start" o={o * enter(t, b.axis - 0.2) * (1 - enter(t, b.key - 0.5))}>
        神经元 1
      </T>
      <T x={CX - 6} y={CY + R + 4} size={2.4} color={MUTED} o={o * enter(t, b.axis - 0.2) * (1 - enter(t, b.key - 0.5))}>
        神经元 2
      </T>
    </>
  )
}

function One({ t, b }: StageProps) {
  if (t > b.main) return null
  const things = ["数字", "春天的字", "标点"]
  return (
    <>
      <Head t={t} end={b.main} items={[[b.open, "一个神经元，对几类东西都有反应"], [b.name, "单看它，读不出意思"]]} />
      {things.map((s, i) => (
        <div key={s}>
          <T x={28} y={20 + i * 10} size={3} o={enter(t, b.many - 0.3 + i * 0.35)}>
            {s}
          </T>
          <Svg>
            <line x1={36} y1={20 + i * 10} x2={56} y2={30} stroke={MUTED} strokeWidth={0.3} opacity={enter(t, b.many + i * 0.35)} />
          </Svg>
        </div>
      ))}
      <Svg>
        <circle cx={61} cy={30} r={5 + pulse(t, b.many + 0.3)} fill="none" stroke={trace.weights} strokeWidth={0.5} opacity={enter(t, b.open)} />
      </Svg>
      <T x={61} y={38} size={2.4} color={MUTED} o={enter(t, b.open)}>
        一个神经元
      </T>
      <Term x={82} y={28} word="多义神经元" gloss="几类不相干的都有反应" size={3.4} o={enter(t, b.name - 0.1)} scale={lerp(1.15, 1, spring(t, b.name))} />
      <T x={61} y={47} size={2.4} color={MUTED} o={enter(t, b.many)}>
        这三类只是举例
      </T>
    </>
  )
}

function Two({ t, b }: StageProps) {
  if (t < b.main - 0.4 || t > b.five) return null
  return (
    <>
      <Head t={t} end={b.five} items={[[b.main, "一种主流解释：信息是方向"], [b.axis, "按这个假说，神经元对应坐标轴"], [b.more, "方向可以比轴多"]]} />
      <Term x={22} y={24} word="特征" gloss="可能用一个方向表示" o={during(t, b.feat - 0.1, b.more - 0.6)} />
      <T x={22} y={38} size={2.8} color={MUTED} o={during(t, b.off - 0.2, b.more - 0.6)}>
        方向和轴对不齐
      </T>
      <Term x={22} y={28} word="叠加" gloss="特征比维度多" o={enter(t, b.sup - 0.1)} scale={lerp(1.2, 1, spring(t, b.sup))} />
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.five - 0.5 || t > b.key) return null
  const read = enter(t, b.back - 0.2)
  const out = 1 - enter(t, b.key - 0.6, 0.4)
  return (
    <>
      <Head t={t} end={b.key - 0.2} items={[[b.five, "五个特征，只给两个数存"], [b.press, "压进两个数，再读回来"], [b.err, "读回来差多少，就是误差"], [b.crowd, "可能误读出来，也可能互相抵消"], [b.neg - 0.2, "负数记 0，挡掉一部分串扰"]]} />
      {FEATURE_NAMES.map((n, i) => {
        const o = out * enter(t, b.five + i * 0.12)
        const v = read > 0.5 ? back[i] : vals[i]
        return (
          <div key={n}>
            <T x={8} y={20 + i * 6} size={2.8} o={o}>
              {n}
            </T>
            <Svg>
              <rect x={11} y={18.5 + i * 6} width={20} height={3} rx={0.4} fill="var(--muted)" opacity={o} />
              <rect x={11} y={18.5 + i * 6} width={v * 20} height={3} rx={0.4} fill={COLORS[i]} opacity={o} />
              {i === 0 && <line x1={11 + vals[i] * 20} x2={11 + vals[i] * 20} y1={17} y2={23} stroke={FG} strokeWidth={0.3} opacity={o * enter(t, b.err - 0.2)} />}
            </Svg>
          </div>
        )
      })}
      <T x={21} y={51} size={2.4} color={MUTED} o={out * read}>
        只开甲，读回的值
      </T>
      <Svg>
        <line x1={33} y1={31} x2={42} y2={31} stroke={MUTED} strokeWidth={0.4} opacity={out * enter(t, b.press - 0.2)} />
      </Svg>
      <T x={38} y={28} size={2.4} color={MUTED} o={out * enter(t, b.press - 0.2)}>
        压缩
      </T>
      <T x={87} y={20} size={2.6} color={MUTED} o={out * during(t, b.imp - 0.2, b.crowd - 0.4)}>
        重要的
        <br />
        算得重
      </T>
    </>
  )
}

function Four({ t, b }: StageProps) {
  if (t < b.key - 0.5 || t > b.you) return null
  const out = 1 - enter(t, b.you - 0.8, 0.4)
  return (
    <>
      <Head t={t} end={b.you - 0.3} items={[[b.key, "稀疏：一个特征大多数时候不出现"], [b.together, "很少一起出现，干扰就少出事"], [b.very, "这个玩具：很稀疏时五个全塞下"], [b.author, "真实模型里有多少是这样？"]]} />
      <T x={22} y={24} size={2.8} color={MUTED} o={out * during(t, b.rare - 0.2, b.very - 0.4)}>
        这一次出现了谁
      </T>
      {FEATURE_NAMES.map((n, i) => (
        <T key={n} x={11 + i * 5.5} y={31} size={3.4} weight={600} color={COLORS[i]} o={out * during(t, b.rare - 0.1, b.very - 0.4) * (i === 2 ? 1 : 0.2)}>
          {n}
        </T>
      ))}
      <Term x={22} y={29} word="五边形" gloss="五个方向均匀分开" size={3.6} o={out * during(t, b.five5 - 0.2, b.author - 0.4)} scale={lerp(1.15, 1, spring(t, b.five5))} />
      <T x={62} y={52} size={2.4} color={MUTED} o={out * enter(t, b.all)}>
        稀疏度 {TARGET.S} 时训练出来的方向
      </T>
      <T x={22} y={29} size={3} o={out * enter(t, b.unknown - 0.3)}>
        作者写明：
        <br />
        很不清楚
      </T>
    </>
  )
}

function Five(p: StageProps) {
  const { b, t } = p
  if (t < b.you - 0.5) return null
  return (
    <Todo
      {...p}
      items={[
        { at: b.you - 0.3, title: LAB_TITLE, sub: "给五个特征摆方向，盯误差", subAt: b.look - 0.2 },
        { at: b.switch - 0.3, title: "再换几档稀疏度", sub: "看训练出来的摆法留几个、怎么摆", subAt: b.change - 0.2 },
      ]}
    />
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Plane {...props} />
      <One {...props} />
      <Two {...props} />
      <Three {...props} />
      <Four {...props} />
      <Five {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "特征与叠加", audio, timing, poster: timing.beats.five5 + 0.6, Stage, chapters: CHAPTERS }

export default function SuperpositionFilm() {
  return <LessonFilm film={film} />
}
