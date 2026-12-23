import { trace } from "@/lab/colors"
import { LAB_TITLE, MODE_LABEL } from "@/widgets/inference/KvCacheLab"
import { LINE } from "@/widgets/inference/kv-cache-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, enter, lerp, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 推理为什么贵, five chapters. One thing carries the film: the lab's grid, a row for each step, a column for each
 * position (换行 床 前 看 月 光); a cell is 算 (computed at that step) or 存 (kept from before).
 *
 * 1 一个字一个字地写   the column headers appear → rows are added one by one, all 算 → the count 21.
 * 2 前面的数会变吗     the grid slides left; arrows from each character back to the ones before it → earlier cells
 *   marked 不变.
 * 3 KV 缓存            cells that were already computed turn from 算 into 存; the term; the count 6; 结果完全一样.
 * 4 代价是内存         a bar beside the grid grows with every position: the cache.
 * 5 动手               the experiment's title and the two things to watch.
 *
 * The lab's ratio at 32 tokens (the prediction) is never shown. Times come only from beats.
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
const HI = trace.data
const OK = trace.good
const NAMES = ["换行", ...Array.from(LINE)]
const N = NAMES.length

export const FILM_NUMBERS = { steps: N, full: (N * (N + 1)) / 2, cached: N }

const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))

const colX = (i: number) => 24 + i * 9
const rowY = (i: number) => 18 + i * 5.2

function Grid({ t, b }: StageProps) {
  if (t > b.walk + 0.2) return null
  const out = 1 - enter(t, b.walk - 0.5, 0.5)
  // when each row first appears
  const rowAt = (r: number) => (r < 1 ? b.line - 0.2 : r < 3 ? b.stepw + (r - 1) * 0.8 : b.more - 0.6 + (r - 3) * 0.7)
  const cached = t >= b.only1 - 0.2
  return (
    <>
      {NAMES.map((c, i) => (
        <T key={i} x={colX(i)} y={13} size={3} weight={600} o={enter(t, b.line - 0.5 + i * 0.1, 0.3) * out}>
          {c}
        </T>
      ))}
      {NAMES.map((_, r) => (
        <div key={r}>
          <T x={16} y={rowY(r)} size={2.4} color={MUTED} o={enter(t, rowAt(r), 0.3) * out}>
            第 {r + 1} 步
          </T>
          {Array.from({ length: r + 1 }, (_, c) => {
            const o = enter(t, rowAt(r) + c * 0.05, 0.3) * out
            const kept = cached && c < r
            const unchanged = t >= b.fixed - 0.3 && !cached && c < r
            const fill = kept ? "var(--muted)" : unchanged ? `color-mix(in srgb, ${OK} 25%, transparent)` : `color-mix(in srgb, ${HI} 40%, transparent)`
            const word = kept ? "存" : unchanged ? "不变" : "算"
            return (
              <div key={c}>
                <Svg>
                  <rect x={colX(c) - 3.8} y={rowY(r) - 2.3} width={7.6} height={4.6} rx={0.6} fill={fill} stroke={MUTED} strokeWidth={0.12} opacity={o} />
                </Svg>
                <T x={colX(c)} y={rowY(r)} size={2.4} o={o} color={kept ? MUTED : undefined}>
                  {word}
                </T>
              </div>
            )
          })}
        </div>
      ))}
    </>
  )
}

function Words({ t, b }: StageProps) {
  const head = (a: number, z: number, text: string, color?: string) => (
    <T x={50} y={6.5} size={3.2} weight={600} color={color} o={during(t, a, z - 0.15, 0.35, 0.25)}>
      {text}
    </T>
  )
  return (
    <>
      {head(b.write, b.before, "模型写字，一个一个写")}
      {head(b.before, b.line, "写下一个字前，先读进前面的内容")}
      {head(b.line, b.first1, `把「${LINE}」逐字喂给小模型`)}
      {head(b.first1, b.naive, "第一步读换行，第二步多读「床」")}
      {head(b.naive, b.sent, "最笨的做法：每一步从头算")}
      {head(b.sent, b.six, "句子越长，前面这一堆越大")}
      {head(b.six, b.oldq, "走完 6 步，算了几次位置？")}
      {head(b.oldq, b.sees, "旧位置的结果，会变吗？")}
      {head(b.sees, b.add1, "每个位置只看自己和前面的字")}
      {head(b.add1, b.once1, "添新字，前面的数一个也不变", OK)}
      {head(b.once1, b.keys, "不变的东西，算一次就够")}
      {head(b.keys, b.nottext, "旧位置只要留下键和值")}
      {head(b.nottext, b.newstep, "缓存里存的是数，不是文字")}
      {head(b.newstep, b.q1, "新的一步，只算新的那个位置")}
      {head(b.q1, b.six3, "新位置的查询，去对所有的键，包括自己的")}
      {head(b.six3, b.result, "走完 6 步：只算了 6 次位置")}
      {head(b.result, b.cost, "结果和从头重算完全一样", OK)}
      {head(b.cost, b.each, "代价：内存")}
      {head(b.each, b.longer, "每多一个字，每层多存一份键和值")}
      {head(b.longer, b.talk, "上下文越长，缓存越大")}
      {head(b.talk, b.llm, "对话越长，要留的缓存越多")}
      {head(b.llm, b.study, "缓存要一遍遍从内存读出来")}
      {head(b.study, b.walk, "论文：批量大、上下文长时，读缓存可能比读权重费时")}
      <T x={84} y={30} size={5} weight={600} o={during(t, b.n21, b.oldq - 0.2)} color={HI}>
        21 次
      </T>
      <T x={84} y={36} size={2.4} color={MUTED} o={during(t, b.n21, b.oldq - 0.2)}>
        1+2+3+4+5+6
      </T>
      <T x={84} y={30} size={5} weight={600} o={during(t, b.n6, b.result - 0.2)} color={OK}>
        6 次
      </T>
      <Term x={84} y={30} word="KV 缓存" gloss="存下键和值，以后直接用" o={during(t, b.word - 0.2, b.newstep - 0.2)} scale={lerp(1.15, 1, spring(t, b.word))} />
      {/* arrows: each position looks back only */}
      <Svg>
        {[1, 2, 3, 4].map((i) => (
          <path key={i} d={`M${colX(i)} 10.6 C ${colX(i) - 2} 8.4, ${colX(i - 1) + 2} 8.4, ${colX(i - 1)} 10.6`} fill="none" stroke={HI} strokeWidth={0.35} opacity={during(t, b.sees + i * 0.15, b.once1 - 0.3)} />
        ))}
      </Svg>
      {/* the cache grows with the positions */}
      {NAMES.map((_, i) => (
        <Svg key={i}>
          <rect x={80 + (i % 2) * 5} y={42 - Math.floor(i / 2) * 6} width={4.4} height={5} rx={0.5} fill={`color-mix(in srgb, ${HI} 45%, transparent)`} opacity={enter(t, b.plus + i * 0.25, 0.3) * (1 - enter(t, b.walk - 0.5, 0.4))} />
        </Svg>
      ))}
      <T x={84.5} y={50} size={2.4} color={MUTED} o={enter(t, b.plus, 0.4) * (1 - enter(t, b.walk - 0.5, 0.4))}>
        缓存（键和值）
      </T>
    </>
  )
}

function Last({ t, b }: StageProps) {
  if (t < b.walk - 0.6) return null
  return (
    <>
      <T x={50} y={13} size={3.6} weight={600} o={enter(t, b.walk - 0.3, 0.4)}>
        {LAB_TITLE}
      </T>
      <T x={32} y={25} size={3.2} o={enter(t, b.swap - 0.3, 0.4)}>
        {MODE_LABEL.full}
      </T>
      <T x={68} y={25} size={3.2} o={enter(t, b.swap, 0.4)}>
        {MODE_LABEL.cached}
      </T>
      <T x={50} y={38} size={3} color={HI} weight={600} o={enter(t, b.madd - 0.2, 0.4)}>
        盯住：这一步的乘加
      </T>
      <T x={50} y={45} size={3} color={OK} weight={600} o={enter(t, b.eq - 0.2, 0.4)}>
        和：两种算法结果是否相同
      </T>
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Grid {...props} />
      <Words {...props} />
      <Last {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = {
  title: "推理为什么贵",
  audio,
  timing,
  poster: timing.beats.n6 + 0.6,
  Stage,
  chapters: CHAPTERS,
}

export default function KvCacheFilm() {
  return <LessonFilm film={film} />
}
