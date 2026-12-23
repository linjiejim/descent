import { trace } from "@/lab/colors"
import { LAB_TITLE as LAB1 } from "@/widgets/inference/SamplingHandLab"
import { LAB_TITLE as LAB2 } from "@/widgets/inference/SamplingKnobLab"
import data from "@/widgets/inference/sampling-numbers.json"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 采样, five chapters. One thing carries the film: the six most likely characters after 春风, as horizontal bars.
 *
 * 1 从一张表里抽     the six bars grow in (概率表) → 吹 lights with 6.2% → the bars and the rest of the table squeeze
 *   into a ruler of length one, a marker lands on it (采样).
 * 2 温度             the ruler opens back into bars; 分数 ÷ 温度 above → bars stretch at T=0.5 (吹 51%) → flatten at
 *   T=2 (0.7%) → rank numbers beside them stay put → T→0: every bar but 吹 goes to zero.
 * 3 top-k 和 top-p   bars back at T=1; the tail label → top-k=2 cuts below the second bar → top-p=0.1: a running
 *   sum walks down the bars and stops at the fourth → at T=0.5 the same p=0.5 keeps one → survivors rescale.
 * 4 温度是创造力吗   the bars morph T=0.5 → 2 → 1 while the names stay: 形状 changes, 字 and 名次 do not.
 * 5 动手             the two experiments by their titles.
 *
 * The batch counts at temperature 2 (the prediction) are never on screen. Times come only from beats.
 */

const CHAPTERS = chaptersOf(script, timing)
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const HI = trace.data
const PICK = trace.good
const CUT = trace.error

const CHARS = data.plain.map((r) => r[0] as string)
const P1 = data.plain.map((r) => r[1] as number)
const PC = data.cold.map((r) => r[1] as number)
const PH = data.hot.map((r) => r[1] as number)
const G = [1, 0, 0, 0, 0, 0]

/** top-k = 2: what is left of the whole table is the first two, rescaled. */
const K2 = P1.map((p, i) => (i < 2 ? p / (P1[0] + P1[1]) : 0))
/** top-p = 0.1: characters from the top until their sum reaches it. */
export const TOPP = 0.1
export const TOPP_KEPT = (() => {
  let s = 0
  let n = 0
  while (s < TOPP) s += P1[n++]
  return n
})()
const RUN = P1.map((_, i) => P1.slice(0, i + 1).reduce((a, b) => a + b, 0))
const PP = P1.map((p, i) => (i < TOPP_KEPT ? p / RUN[TOPP_KEPT - 1] : 0))

const pctText = (p: number) => (p >= 0.0995 ? `${Math.round(p * 100)}%` : p > 0 ? `${(p * 100).toFixed(1)}%` : "0")

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  vocab: data.vocab,
  plain: pctText(P1[0]),
  cold: pctText(PC[0]),
  hot: pctText(PH[0]),
  top: CHARS[0],
  topPKept: TOPP_KEPT,
}

const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))

const X0 = 24
const SPAN = 48
const rowY = (i: number) => 17 + i * 5.6

/** The distribution on screen at time t, and the scale the bars are drawn with (the longest bar is 48 units). */
function state(t: number, b: StageProps["b"], still: boolean) {
  let p: number[] = P1
  let full = P1[0] // probability drawn at full width
  const to = (next: number[], scale: number, at: number, dur = 0.9) => {
    const m = move(t, at, dur, still)
    if (m <= 0) return
    p = p.map((v, i) => lerp(v, next[i], m))
    full = lerp(full, scale, m)
  }
  to(PC, PC[0], b.t05 - 0.1)
  to(PH, PC[0], b.t2 - 0.1)
  to(P1, PC[0], b.rank + 0.2)
  to(G, 1, b.t0)
  to(P1, P1[0], b.long - 0.4)
  to(K2, K2[0], b.cut + 0.1)
  to(P1, P1[0], b.pp - 0.3)
  to(PP, PP[0], b.after + 0.4)
  to(P1, PC[0], b.say - 0.4)
  to(PC, PC[0], b.form)
  to(PH, PC[0], b.names - 0.4)
  return { p, full }
}

function Bars({ t, b, still }: StageProps) {
  const { p, full } = state(t, b, still)
  const ruler = move(t, b.pick - 0.5, 0.8, still) * (1 - move(t, b.sc - 0.4, 0.8, still))
  const out = enter(t, b.role - 0.6, 0.6)
  // how many rows the current cut keeps, for the red rows
  const kCut = during(t, b.keep, b.pp - 0.6)
  const ppCut = during(t, b.stop - 0.2, b.sharp - 0.4)
  const lit = t >= b.chui - 0.1 && t < b.pick - 0.4
  return (
    <>
      {CHARS.map((ch, i) => {
        const o = enter(t, b.tbl - 0.3 + i * 0.12, 0.4) * (1 - out)
        const cutK = i >= 2 ? kCut : 0
        const cutP = i >= TOPP_KEPT ? ppCut : 0
        const cut = Math.max(cutK, cutP)
        const y = rowY(i)
        // as a ruler: the six segments end to end, the rest of the vocabulary after them
        const before = P1.slice(0, i).reduce((a, c) => a + c, 0)
        const rx = 8 + before * 84
        const x = lerp(X0, rx, ruler)
        const yy = lerp(y, 29, ruler)
        const w = lerp((p[i] / full) * SPAN, P1[i] * 84, ruler)
        const color = lit && i === 0 ? PICK : cut > 0.5 ? CUT : HI
        return (
          <div key={ch}>
            <Svg>
              <rect x={x} y={yy - 1.7} width={Math.max(0.15, w)} height={3.4} rx={0.4} fill={color} opacity={o * (1 - 0.65 * cut)} />
              {ruler > 0.5 && <line x1={x} x2={x} y1={yy - 2.4} y2={yy + 2.4} stroke="var(--background)" strokeWidth={0.2} opacity={o} />}
            </Svg>
            <T x={lerp(X0 - 3, rx + w / 2, ruler)} y={lerp(y, 25, ruler)} size={3} weight={600} color={lit && i === 0 ? PICK : FG} o={o * (i > 0 ? 1 - ruler : 1)}>
              {ch}
            </T>
            <T x={X0 + (p[i] / full) * SPAN + 1.5} y={y} size={2.6} anchor="start" color={MUTED} o={o * (1 - ruler)} className="tabular">
              {pctText(p[i])}
            </T>
          </div>
        )
      })}
      {/* the rank numbers stay put while the bars change height */}
      {CHARS.map((ch, i) => (
        <T key={`r${ch}`} x={X0 - 8} y={rowY(i)} size={2.4} color={MUTED} o={during(t, b.rank - 0.2, b.t0 - 0.4)} className="tabular">
          {i + 1}
        </T>
      ))}
    </>
  )
}

function One({ t, b, still }: StageProps) {
  if (t > b.sc + 1) return null
  const ruler = move(t, b.pick - 0.5, 0.8, still) * (1 - move(t, b.sc - 0.4, 0.8, still))
  const rest = 1 - P1.reduce((a, c) => a + c, 0)
  return (
    <>
      <T x={50} y={8} size={4} weight={600} o={during(t, b.gives - 0.2, b.tbl - 0.2)}>
        模型交上来的，不是一个字
      </T>
      <T x={50} y={8} size={3.2} o={during(t, b.tbl, b.spr - 0.2)}>
        概率表：{data.vocab} 个字，各占一份
      </T>
      <T x={50} y={8} size={3.4} weight={600} o={during(t, b.spr, b.pick - 0.3)}>
        开头「春风」，下一个字
      </T>
      <T x={50} y={51} size={2.6} color={MUTED} o={enter(t, b.p, 0.4) * (1 - enter(t, b.pick - 0.5, 0.4))} className="tabular">
        这里只画前 6 个，其余几千个字合计 {pctText(rest)}
      </T>
      {/* the ruler's rest, and the marker that picks */}
      <Svg>
        <rect x={8 + (1 - rest) * 84} y={27.3} width={rest * 84} height={3.4} rx={0.4} fill="var(--muted)" stroke={MUTED} strokeWidth={0.2} opacity={ruler} />
        <line x1={8 + 0.62 * 84} x2={8 + 0.62 * 84} y1={23} y2={35} stroke={PICK} strokeWidth={0.5} opacity={ruler * enter(t, b.pick + 0.2, 0.3)} />
      </Svg>
      <T x={8 + 0.82 * 84} y={25} size={2.6} color={MUTED} o={ruler}>
        其余的字
      </T>
      <T x={8} y={36} size={2.4} color={MUTED} o={ruler}>
        0
      </T>
      <T x={92} y={36} size={2.4} color={MUTED} o={ruler}>
        1
      </T>
      <Term x={50} y={45} word="采样" gloss="按概率从表里抽一个" o={during(t, b.samp - 0.1, b.sc - 0.5)} scale={lerp(1.15, 1, spring(t, b.samp))} />
    </>
  )
}

function Two({ t, b }: StageProps) {
  if (t < b.sc - 0.4 || t > b.long + 0.8) return null
  const head = (from: number, to: number, text: string) => (
    <T x={50} y={8} size={3.4} weight={600} o={during(t, from, to - 0.15, 0.35, 0.25)} className="tabular">
      {text}
    </T>
  )
  return (
    <>
      {head(b.sc, b.t05 - 0.3, "分数 ÷ 温度，再换算成概率")}
      {head(b.t05 - 0.2, b.t2 - 0.3, "温度 0.5：高的更高")}
      {head(b.t2 - 0.2, b.rank - 0.3, "温度 2：差距被压平")}
      {head(b.rank - 0.2, b.t0 - 0.3, "名次没变，高低差变了")}
      {head(b.t0 - 0.2, b.long - 0.3, "温度趋向 0：只剩排第一的")}
      <T x={76} y={28} size={2.6} anchor="start" color={MUTED} o={during(t, b.div, b.t05 - 0.3)}>
        分数 = 模型给
        <br />
        每个字打的分
      </T>
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.long - 0.6 || t > b.say) return null
  const head = (from: number, to: number, text: string) => (
    <T x={50} y={8} size={3.4} weight={600} o={during(t, from, to - 0.15, 0.35, 0.25)} className="tabular">
      {text}
    </T>
  )
  return (
    <>
      {head(b.long, b.k - 0.3, "长尾：后面还有几千个小概率的字")}
      {head(b.k - 0.2, b.pp - 0.3, "top-k = 2：只留前 2 个")}
      {head(b.pp - 0.2, b.sharp - 0.3, `top-p = ${TOPP}：从高往低加，够了就停`)}
      {head(b.sharp - 0.2, b.after - 0.3, "同样的 top-p，分布越尖留下的越少")}
      {head(b.after - 0.2, b.say - 0.4, "剩下的按比例放大到 100%")}
      <T x={50} y={52} size={2.6} color={MUTED} o={during(t, b.many, b.k - 0.3)}>
        画面只画得下前 6 个
      </T>
      {/* the running sum beside the bars */}
      {RUN.slice(0, TOPP_KEPT).map((s, i) => (
        <T key={i} x={89} y={rowY(i)} size={2.6} color={MUTED} o={enter(t, b.add - 0.2 + i * 0.3, 0.3) * (1 - enter(t, b.sharp - 0.4, 0.4))} className="tabular">
          累计 {(s * 100).toFixed(1)}%
        </T>
      ))}
      {/* the same p on a sharper table: only one character is needed */}
      <T x={89} y={rowY(2)} size={2.4} color={PICK} o={during(t, b.few - 0.3, b.after - 0.3)} className="tabular">
        温度 0.5 时
        <br />
        同样 {TOPP}，只留 1 个
      </T>
    </>
  )
}

function Four({ t, b }: StageProps) {
  if (t < b.say - 0.5 || t > b.role) return null
  return (
    <>
      <T x={50} y={8} size={3.4} weight={600} o={during(t, b.say - 0.2, b.form - 0.6)}>
        「温度就是创造力」？
      </T>
      <T x={50} y={8} size={3.4} weight={600} o={during(t, b.form - 0.1, b.cold - 0.6)}>
        改的是形状，字和名次还是原来的
      </T>
      <T x={50} y={8} size={3.4} weight={600} o={during(t, b.cold - 0.1, b.role - 0.5)}>
        温度高，冷门字抽得更多
      </T>
      <T x={50} y={52} size={2.8} color={MUTED} o={during(t, b.good - 0.2, b.role - 0.5)}>
        新鲜不等于写得好
      </T>
    </>
  )
}

function Five({ t, b }: StageProps) {
  if (t < b.role - 0.6) return null
  const item = (n: string, y: number, text: string, o: number, size = 3.4) => (
    <T x={12} y={y} size={size} anchor="start" weight={600} o={o}>
      <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
        {n}
      </span>
      {text}
    </T>
  )
  return (
    <>
      {item("1", 13, LAB1, enter(t, b.role - 0.3, 0.4))}
      <T x={17} y={20} size={2.8} anchor="start" o={enter(t, b.ruler - 0.2, 0.4)}>
        看尺子，说出抽中了哪个字
      </T>
      {item("2", 31, LAB2, enter(t, b.three - 0.3, 0.4))}
      <T x={17} y={38} size={2.8} anchor="start" o={enter(t, b.fifty - 0.2, 0.4)}>
        温度、top-k、top-p，批量写 50 首
      </T>
      <T x={17} y={46} size={2.8} anchor="start" color={HI} weight={600} o={enter(t, b.two - 0.2, 0.4)}>
        盯住两个数：
      </T>
      <T x={40} y={46} size={2.8} anchor="start" color={HI} weight={600} o={enter(t, b.diff - 0.2, 0.4)}>
        不一样的几首
      </T>
      <T x={66} y={46} size={2.8} anchor="start" color={HI} weight={600} o={enter(t, b.form2 - 0.2, 0.4)}>
        合格式的几首
      </T>
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Bars {...props} />
      <One {...props} />
      <Two {...props} />
      <Three {...props} />
      <Four {...props} />
      <Five {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = {
  title: "采样",
  audio,
  timing,
  poster: timing.beats.up + 0.6,
  Stage,
  chapters: CHAPTERS,
}

export default function SamplingFilm() {
  return <LessonFilm film={film} />
}
