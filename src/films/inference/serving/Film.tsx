import { trace } from "@/lab/colors"
import { LAB_TITLE, POLICY_LABEL } from "@/widgets/inference/ServingLab"
import { runContinuous, runStatic, type Req, type Served } from "@/widgets/inference/serving-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, enter, lerp, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 从权重到服务, five chapters. One picture carries it: a timeline with one row per place on the machine and a bar per
 * request.
 *
 * 1 从权重到服务      a weights file → a service box that takes requests; four requests become one batch.
 * 2 静态批处理        a small queue (lengths 6, 2, 2, 2, two places) run batch by batch: the short one's place stays
 *   empty, the new ones wait.
 * 3 连续批处理        the same four requests with continuous batching: the place is refilled after each step.
 * 4 吞吐和首字等待    the two rulers; then the cache blocks.
 * 5 动手              the lab's title and the two numbers to compare.
 *
 * The bars are computed by the lab's own scheduler. The queue the lab opens with, and its scores, are not shown.
 * Times come only from beats.
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
const HI = trace.data
const OK = trace.good
const NO = trace.error
const COLORS = [trace.data, trace.good, trace.weights, trace.second]

/** Four requests arriving together, on a machine with two places. */
export const FILM_QUEUE: Req[] = [6, 2, 2, 2].map((len, id) => ({ id, arrive: 0, len }))
const PLACES = 2
const STATIC = runStatic(FILM_QUEUE, "eager", PLACES)
const CONT = runContinuous(FILM_QUEUE, PLACES)
export const FILM_NUMBERS = { staticEnd: STATIC.end, contEnd: CONT.end }

const during = (t: number, a: number, z: number, fin = 0.4, fout = 0.35) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))

const X0 = 18
const WIDTH = 68
const SCALE = Math.max(STATIC.end, CONT.end)
const xOf = (ms: number) => X0 + (ms / SCALE) * WIDTH

/** The bars of a schedule, revealed up to time `upto` (ms). */
function Gantt({ served, y, upto, o, label }: { served: Served; y: number; upto: number; o: number; label: string }) {
  return (
    <>
      <T x={X0 - 1.5} y={y + 4} size={2.4} color={MUTED} o={o} anchor="end">
        {label}
      </T>
      <Svg>
        {[0, 1].map((p) => (
          <rect key={p} x={X0} y={y + p * 5} width={WIDTH} height={4} rx={0.6} fill="var(--muted)" opacity={o * 0.6} />
        ))}
        {served.spans.map((s) => {
          const w = xOf(Math.min(s.end, upto)) - xOf(s.start)
          return w > 0 ? <rect key={s.id} x={xOf(s.start)} y={y + s.place * 5} width={Math.max(0, w - 0.3)} height={4} rx={0.6} fill={COLORS[s.id]} opacity={o * 0.85} /> : null
        })}
      </Svg>
      {served.spans.map((s) => (
        <T key={s.id} x={xOf(s.start) + 2.2} y={y + s.place * 5 + 2} size={2.2} o={o * (upto > s.start + 60 ? 1 : 0)}>
          {s.id + 1}
        </T>
      ))}
    </>
  )
}

function Words({ t, b }: StageProps) {
  const head = (a: number, z: number, text: string, color?: string) => (
    <T x={50} y={8} size={3.2} weight={600} color={color} o={during(t, a, z - 0.15, 0.3, 0.2)}>
      {text}
    </T>
  )
  return (
    <>
      {head(b.file, b.req, "权重只是一个文件")}
      {head(b.req, b.each, "服务：收请求、跑模型、发回字")}
      {head(b.each, b.glue, "每走一步，读一遍权重")}
      {head(b.glue, b.big, "拼成一批，读一次大家用")}
      {head(b.big, b.plain, "本实验里，批越大，每一步越慢")}
      {head(b.plain, b.together, "静态批处理")}
      {head(b.together, b.how_long, "一起开始，整批交付完整结果")}
      {head(b.how_long, b.short, "最长的那个决定这批要多久")}
      {head(b.short, b.newreq, "短的写完了，位置还被占着", NO)}
      {head(b.newreq, b.other, "新来的只能排队")}
      {head(b.other, b.onestep, "连续批处理")}
      {head(b.onestep, b.back, "每走一步，重新安排一次")}
      {head(b.back, b.fill, "写完的立刻返回，让出位置", OK)}
      {head(b.fill, b.mix, "排队的马上补进来", OK)}
      {head(b.mix, b.rulers, "短的先写完，有人排队就能补位")}
      {head(b.rulers, b.large, "两把尺子")}
      {head(b.large, b.limit, "本实验满员时，批越大，总吞吐越高")}
      {head(b.limit, b.split, "能放几个，还受缓存内存限制")}
      {head(b.split, b.yourturn, "缓存分成小块，少浪费内存")}
      {head(b.yourturn, b.versus, "下面换你当排班员")}
      {head(b.versus, timing.duration + 1, "和连续批比")}
    </>
  )
}

function Intro({ t, b }: StageProps) {
  if (t > b.plain) return null
  const out = 1 - enter(t, b.plain - 0.45, 0.45)
  return (
    <>
      <Svg>
        <rect x={12} y={25} width={16} height={14} rx={1.5} fill="var(--muted)" opacity={out * enter(t, b.file - 0.3, 0.4)} />
        <rect x={44} y={22} width={22} height={20} rx={2} fill={`color-mix(in srgb, ${HI} 18%, transparent)`} stroke={HI} strokeWidth={0.3} opacity={out * enter(t, b.serve - 0.2, 0.4)} />
        <path d="M29 32 L43 32" stroke={MUTED} strokeWidth={0.3} fill="none" opacity={out * enter(t, b.serve, 0.3)} />
      </Svg>
      <T x={20} y={32} size={2.8} weight={600} o={out * enter(t, b.file - 0.2, 0.4)}>
        权重文件
      </T>
      <T x={55} y={32} size={3.4} weight={600} o={out * enter(t, b.serve, 0.4)}>
        服务
      </T>
      {[0, 1, 2, 3].map((i) => (
        <div key={i}>
          <Svg>
            <rect x={76} y={20 + i * 8} width={14} height={5} rx={1} fill={COLORS[i]} opacity={out * enter(t, b.req + i * 0.2, 0.3) * 0.8} />
          </Svg>
          <T x={83} y={22.5 + i * 8} size={2.3} o={out * enter(t, b.req + i * 0.2, 0.3)}>
            请求 {i + 1}
          </T>
        </div>
      ))}
      <Svg>
        <rect x={74} y={18} width={18} height={33} rx={2} fill="none" stroke={OK} strokeWidth={0.4} opacity={out * enter(t, b.glue, 0.4)} />
      </Svg>
      <T x={83} y={54} size={2.6} color={OK} o={out * enter(t, b.glue, 0.4)}>
        一批
      </T>
      <T x={55} y={50} size={2.6} color={MUTED} o={out * during(t, b.each, b.plain)}>
        每一步读一遍全部权重
      </T>
    </>
  )
}

/** Chapters 2 and 3: the same queue, two schedulers. */
function Schedules({ t, b }: StageProps) {
  if (t < b.plain - 0.2 || t > b.rulers) return null
  const o = enter(t, b.plain, 0.4) * (1 - enter(t, b.rulers - 0.45, 0.45))
  const staticUpto = STATIC.end * Math.min(1, Math.max(0, (t - b.together) / (b.other - b.together)))
  const contUpto = CONT.end * Math.min(1, Math.max(0, (t - b.onestep) / (b.mix - b.onestep)))
  return (
    <>
      <T x={50} y={40} size={2.8} weight={600} o={o * during(t, b.name1, b.together)}>
        静态批可以逐字发，整批一起结束
      </T>
      <Gantt served={STATIC} y={20} upto={t >= b.together ? staticUpto : 0} o={o} label="静态批" />
      <T x={52} y={34} size={2.3} color={MUTED} o={o * enter(t, b.together, 0.4)}>
        {FILM_QUEUE.length} 个请求，长度 {FILM_QUEUE.map((q) => q.len).join("、")}，同时放 {PLACES} 个
      </T>
      <T x={xOf(STATIC.spans.find((s) => s.id === 1)!.end) + 14} y={27} size={2.4} color={NO} o={o * during(t, b.held, b.other)}>
        空着，但占住
      </T>
      <Gantt served={CONT} y={40} upto={t >= b.onestep ? contUpto : 0} o={o * enter(t, b.other, 0.4)} label="连续批" />
      <T x={xOf(CONT.end)} y={53} size={2.6} color={OK} weight={600} anchor="end" o={o * enter(t, b.gain, 0.4)}>
        这次早 {STATIC.end - CONT.end} ms 做完
      </T>
    </>
  )
}

function Rulers({ t, b }: StageProps) {
  if (t < b.rulers - 0.2 || t > b.limit) return null
  const o = enter(t, b.rulers, 0.4) * (1 - enter(t, b.limit - 0.45, 0.45))
  return (
    <>
      <Term x={28} y={24} word="吞吐" gloss="每秒写出多少个 token" o={o * enter(t, b.thr - 0.2, 0.35)} scale={lerp(1.15, 1, spring(t, b.thr))} />
      <Term x={72} y={24} word="首字等待" gloss="发请求到看到首个 token" o={o * enter(t, b.ttft - 0.2, 0.35)} scale={lerp(1.15, 1, spring(t, b.ttft))} />
      <T x={28} y={41} size={3} color={OK} weight={600} o={o * enter(t, b.large, 0.35)}>
        总吞吐更高
      </T>
      <T x={72} y={41} size={3} color={NO} weight={600} o={o * enter(t, b.everyone, 0.35)}>
        单个请求生成更慢
      </T>
    </>
  )
}

function Memory({ t, b }: StageProps) {
  if (t < b.limit - 0.2 || t > b.yourturn) return null
  const o = enter(t, b.limit, 0.4) * (1 - enter(t, b.yourturn - 0.45, 0.45))
  const split = enter(t, b.split, 0.6)
  return (
    <>
      <T x={90} y={53} size={2.2} color={MUTED} o={o}>
        示意
      </T>
      <T x={50} y={19} size={2.6} o={o}>
        内存里的缓存
      </T>
      <Svg>
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <rect x={14} y={25 + i * 8} width={72} height={5} rx={0.6} fill="var(--muted)" opacity={o * (1 - split)} />
            <rect x={14} y={25 + i * 8} width={[24, 44, 18][i]} height={5} rx={0.6} fill={COLORS[i]} opacity={o * (1 - split) * 0.85} />
          </g>
        ))}
        {Array.from({ length: 27 }, (_, k) => {
          const owner = k < 6 ? 0 : k < 17 ? 1 : k < 22 ? 2 : -1
          return <rect key={k} x={14 + (k % 9) * 8} y={25 + Math.floor(k / 9) * 8} width={7.4} height={5} rx={0.5} fill={owner < 0 ? "var(--muted)" : COLORS[owner]} opacity={o * split * 0.85} />
        })}
      </Svg>
      <T x={50} y={51} size={2.6} color={MUTED} o={o * (1 - split)}>
        按最长预留，用不满就浪费
      </T>
      <T x={50} y={51} size={2.6} color={OK} o={o * split * enter(t, b.waste, 0.3)}>
        按需要一块一块地给，省下的放更多请求
      </T>
    </>
  )
}

function Last({ t, b }: StageProps) {
  if (t < b.yourturn - 0.3) return null
  return (
    <>
      <T x={50} y={20} size={3.8} weight={600} o={enter(t, b.yourturn - 0.2, 0.4)}>
        {LAB_TITLE}
      </T>
      <T x={50} y={30} size={3} o={enter(t, b.when - 0.2, 0.4)}>
        决定什么时候开一批
      </T>
      <T x={50} y={39} size={3} color={HI} o={enter(t, b.versus - 0.2, 0.4)}>
        和「{POLICY_LABEL.continuous}」比
      </T>
      <T x={32} y={48} size={3.2} weight={600} o={enter(t, b.versus, 0.4)}>
        吞吐
      </T>
      <T x={68} y={48} size={3.2} weight={600} o={enter(t, b.cmp2, 0.4)}>
        首字等待
      </T>
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Intro {...props} />
      <Schedules {...props} />
      <Rulers {...props} />
      <Memory {...props} />
      <Last {...props} />
      <Words {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = {
  title: "从权重到服务",
  audio,
  timing,
  poster: timing.beats.fill + 1,
  Stage,
  chapters: CHAPTERS,
}

export default function ServingFilm() {
  return <LessonFilm film={film} />
}
