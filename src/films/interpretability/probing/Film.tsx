import { trace } from "@/lab/colors"
import { LAB_TITLE as LAB1 } from "@/widgets/interpretability/ProbingLab"
import { LAB_TITLE as LAB2 } from "@/widgets/interpretability/ProbingLensLab"
import data from "@/widgets/interpretability/probing-numbers.json"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import { FG, HBar, Head, MUTED, Todo, during } from "../parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 探针, five chapters. One thing carries the film: the 64 numbers at one position, as an 8 × 8 block.
 *
 * 1 模型里的一串数   春风 above the block; the block's colours change as the layers pass; a question mark.
 * 2 探针             the block slides left; lines gather its cells into one score (加权相加) → two classes.
 *   对照             the score becomes a bar (95%), the same bar with random labels per character (71%) below it,
 *                    and the part under 71% greys out.
 * 3 logit lens       the block comes back to the left, three columns: what each layer would say after 春风.
 * 4 读得出 ≠ 用到了   two boxes and the sign between them; one box loses a piece.
 * 5 动手             the two experiments by their titles.
 */

const CHAPTERS = chaptersOf(script, timing)
const pc = (x: number) => `${Math.round(x * 100)}%`
const pc1 = (x: number) => `${(x * 100).toFixed(1)}%`
export const FILM_NUMBERS = {
  real: pc(data.scenery.real),
  byChar: pc(data.scenery.byChar),
  lens: data.lens.map((l) => [l[0][0], pc1(l[0][1] as number)]),
}

const move = (t: number, at: number, still: boolean, dur = 0.9) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))

/** The 8 × 8 block of one position's 64 numbers: blue for positive, orange for negative, stronger when larger. */
function Block({ x, y, size, values, o }: { x: number; y: number; size: number; values: number[]; o: number }) {
  const c = size / 8
  return (
    <Svg>
      {values.map((v, i) => (
        <rect key={i} x={x + (i % 8) * c} y={y + Math.floor(i / 8) * c} width={c * 0.88} height={c * 0.88} rx={0.3} fill={v >= 0 ? trace.data : trace.loss} opacity={o * (0.15 + 0.85 * Math.min(1, Math.abs(v) / 1.5))} />
      ))}
    </Svg>
  )
}

function blockState(t: number, b: StageProps["b"], still: boolean) {
  let v = data.vectors[0]
  const to = (next: number[], at: number) => {
    const m = move(t, at, still)
    if (m > 0) v = v.map((a, i) => lerp(a, next[i], m))
  }
  to(data.vectors[1], b.layers)
  to(data.vectors[2], b.layers + 1.2)
  to(data.vectors[1], b.small - 0.4)
  to(data.vectors[0], b.spr - 0.2)
  to(data.vectors[2], b.two - 0.2)
  // position: centre, then left for the probe, gone, back for the lens
  const left = move(t, b.small - 0.4, still)
  const x = lerp(36, 8, left)
  const size = lerp(28, 24, left)
  const o = enter(t, b.nums - 0.4, 0.5) * (1 - move(t, b.high - 0.4, still, 0.6) + move(t, b.mid - 0.4, still, 0.6)) * (1 - enter(t, b.care - 0.5, 0.5))
  return { v, x, size, o }
}

function Vector({ t, b, still }: StageProps) {
  const s = blockState(t, b, still)
  const layer = t >= b.two - 0.2 ? "两层之后" : t >= b.spr - 0.2 ? "进第 1 层之前" : t >= b.small - 0.4 ? "第 1 层之后" : t >= b.layers + 1.2 ? "第 2 层之后" : t >= b.layers ? "第 1 层之后" : "进第 1 层之前"
  return (
    <>
      <Block x={s.x} y={17} size={s.size} values={s.v} o={s.o} />
      <T x={s.x + s.size / 2} y={17 + s.size + 3.4} size={2.6} color={MUTED} o={s.o} className="tabular">
        {layer} · 64 个数
      </T>
    </>
  )
}

function One({ t, b }: StageProps) {
  if (t > b.small) return null
  return (
    <>
      <Head t={t} end={b.small} items={[[b.model, "读到每个字，模型手里有一串数"], [b.know, "里面记下了「是不是景物字」吗？"], [b.look - 0.1, "单看这些数，看不出来"]]} />
      <T x={28} y={30} size={5} weight={600} o={enter(t, b.model - 0.3)}>
        风
      </T>
      <T x={28} y={37} size={2.4} color={MUTED} o={enter(t, b.model - 0.3)}>
        春风
      </T>
      <T x={72} y={31} size={6} weight={600} color={MUTED} o={during(t, b.what - 0.2, b.small - 0.6)} scale={lerp(1.3, 1, spring(t, b.what))}>
        ？
      </T>
    </>
  )
}

function Two({ t, b }: StageProps) {
  if (t < b.small - 0.5 || t > b.mid) return null
  const probe = during(t, b.probe - 0.1, b.high - 0.6)
  const bars = enter(t, b.high - 0.2, 0.4) * (1 - enter(t, b.mid - 0.6, 0.4))
  const cut = enter(t, b.can - 0.2, 0.5)
  return (
    <>
      <Head t={t} end={b.mid} items={[[b.probe, "另外训一个很小的读数器"], [b.train2, "只训它，模型一个参数都不动"], [b.score, "在没参与拟合的诗上打分"], [b.high, "分数高，会不会只是记住了字？"], [b.rand, "对照：每个字随机发一个标签"], [b.can - 0.1, "这一截，说明不了模型的什么"]]} />
      <Term x={52} y={45} word="探针" gloss="单独训练的线性读数器" o={during(t, b.probe - 0.1, b.split - 0.4)} scale={lerp(1.15, 1, spring(t, b.probe))} />
      <Svg>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <line key={i} x1={33} y1={18.3 + i * 3} x2={52} y2={29} stroke={trace.weights} strokeWidth={0.2 + pulse(t, b.sum + i * 0.05) * 0.4} opacity={probe * enter(t, b.sum - 0.3 + i * 0.05)} />
        ))}
        <circle cx={54.5} cy={29} r={2.6} fill="none" stroke={trace.weights} strokeWidth={0.4} opacity={probe * enter(t, b.sum - 0.1)} />
      </Svg>
      <T x={54.5} y={29} size={3} weight={600} o={probe * enter(t, b.sum)}>
        Σ
      </T>
      <T x={54.5} y={35} size={2.6} color={MUTED} o={probe * enter(t, b.sum)}>
        加权相加
      </T>
      <Svg>
        <line x1={58} y1={29} x2={70} y2={23} stroke={MUTED} strokeWidth={0.25} opacity={probe * enter(t, b.split - 0.1)} />
        <line x1={58} y1={29} x2={70} y2={35} stroke={MUTED} strokeWidth={0.25} opacity={probe * enter(t, b.split - 0.1)} />
      </Svg>
      <T x={72} y={23} size={3} anchor="start" weight={600} color={trace.good} o={probe * enter(t, b.split)}>
        景物字
      </T>
      <T x={72} y={35} size={3} anchor="start" o={probe * enter(t, b.split)}>
        不是
      </T>
      <T x={54.5} y={45} size={2.8} color={MUTED} o={during(t, b.info - 0.3, b.score - 0.4)}>
        分得开：这些数里带着这项信息
      </T>
      <HBar x={36} y={21} w={44} frac={data.scenery.real} color={trace.data} name="探针，读第 1 层之后" value={FILM_NUMBERS.real} o={bars} />
      <HBar x={36} y={31} w={44} frac={data.scenery.byChar} color={cut > 0.5 ? "var(--faint-foreground)" : trace.weights} name="每个字随机给标签" value={FILM_NUMBERS.byChar} o={bars * enter(t, b.rand - 0.2)} />
      <T x={58} y={39} size={2.6} color={MUTED} o={bars * during(t, b.one - 0.2, b.can - 0.3)}>
        同一个字，永远同一个标签
      </T>
      <Svg>
        <line x1={36 + 44 * data.scenery.byChar} x2={36 + 44 * data.scenery.byChar} y1={17} y2={36} stroke={FG} strokeWidth={0.3} strokeDasharray="1 0.8" opacity={bars * cut} />
      </Svg>
      <T x={58} y={46} size={2.4} color={MUTED} o={bars}>
        「是不是景物字」，在留出的诗上；两类各一半，瞎猜约 50%
      </T>
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.mid - 0.5 || t > b.care) return null
  const out = 1 - enter(t, b.care - 0.6, 0.4)
  const cols = [
    { x: 49, name: "进第 1 层之前", at: b.feng, l: 0 },
    { x: 67, name: "第 1 层之后", at: b.two - 0.3, l: 1 },
    { x: 85, name: "两层之后", at: b.chui - 0.2, l: 2 },
  ]
  return (
    <>
      <Head t={t} end={b.care} items={[[b.mid, "中间的向量，直接接到输出层"], [b.last, "借的是最后一层的读法"], [b.spr, "开头「春风」，下一个字读成什么"]]} />
      <Term x={66} y={30} word="logit lens" gloss="中途读一次下一个字" o={during(t, b.name - 0.1, b.spr - 0.4)} />
      <Svg>
        <line x1={34} y1={29} x2={44} y2={29} stroke={MUTED} strokeWidth={0.35} opacity={out * enter(t, b.out - 0.2)} />
      </Svg>
      {cols.map((c) => {
        const o = out * enter(t, c.at, 0.4)
        const [ch, p] = data.lens[c.l][0]
        return (
          <div key={c.name}>
            <T x={c.x} y={19} size={2.4} color={MUTED} o={o}>
              {c.name}
            </T>
            <T x={c.x} y={29} size={7} weight={600} color={c.l === 2 ? trace.good : FG} o={o} scale={lerp(1.25, 1, spring(t, c.at + 0.1))}>
              {ch}
            </T>
            <T x={c.x} y={37} size={3} o={o} className="tabular">
              {pc1(p as number)}
            </T>
          </div>
        )
      })}
      <T x={66} y={47} size={2.8} color={MUTED} o={out * during(t, b.maynot - 0.2, b.feng - 0.3)}>
        中间层不一定照这个写
      </T>
      <T x={66} y={47} size={2.8} color={MUTED} o={out * enter(t, b.feng + 0.3)}>
        前两栏是我们替它读的，模型在那里并没有输出
      </T>
    </>
  )
}

function Four({ t, b }: StageProps) {
  if (t < b.care - 0.5 || t > b.you) return null
  const out = 1 - enter(t, b.you - 0.4, 0.4)
  const gone = enter(t, b.remove - 0.1, 0.5)
  return (
    <>
      <Head t={t} end={b.you} items={[[b.care, "读得出，不等于用到了"], [b.remove - 0.3, "要说用到了：去掉它，看输出变不变"], [b.someone, "有研究试过：这两件事对不上号"]]} />
      <Svg>
        <rect x={12} y={20} width={28} height={16} rx={1} fill="none" stroke={trace.data} strokeWidth={0.4} opacity={out * enter(t, b.read - 0.2)} />
        <rect x={60} y={20} width={28} height={16} rx={1} fill="none" stroke={trace.weights} strokeWidth={0.4} opacity={out * enter(t, b.used - 0.2)} />
        <rect x={18} y={31} width={16} height={3} rx={0.4} fill={trace.data} opacity={out * enter(t, b.read) * (1 - gone)} />
      </Svg>
      <T x={26} y={26} size={3.6} weight={600} o={out * enter(t, b.read - 0.2)}>
        读得出
      </T>
      <T x={74} y={28} size={3.6} weight={600} o={out * enter(t, b.used - 0.2)}>
        用到了
      </T>
      <T x={50} y={28} size={7} weight={600} color={trace.error} o={out * enter(t, b.used)} scale={lerp(1.3, 1, spring(t, b.used + 0.1))}>
        ≠
      </T>
      <T x={26} y={42} size={2.6} color={MUTED} o={out * during(t, b.remove, b.someone - 0.4)}>
        去掉这部分信息
      </T>
      <T x={74} y={42} size={2.6} color={MUTED} o={out * during(t, b.change, b.someone - 0.4)}>
        输出变了多少？
      </T>
      <T x={50} y={47} size={2.6} color={MUTED} o={out * enter(t, b.mismatch - 0.2)}>
        Elazar 等人 2020 年，在 BERT 上
      </T>
    </>
  )
}

function Five(p: StageProps) {
  const { b, t } = p
  if (t < b.you - 0.2) return null
  return (
    <Todo
      {...p}
      items={[
        { at: b.you, title: LAB1, sub: "散点图的颜色是什么？和两个对照比", subAt: b.guess - 0.2 },
        { at: b.two2 - 0.3, title: LAB2, sub: "看第一名在哪一层换人", subAt: b.more - 0.2 },
      ]}
    />
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Vector {...props} />
      <One {...props} />
      <Two {...props} />
      <Three {...props} />
      <Four {...props} />
      <Five {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "模型里存了什么", audio, timing, poster: timing.beats.chui + 0.6, Stage, chapters: CHAPTERS }

export default function ProbingFilm() {
  return <LessonFilm film={film} />
}
