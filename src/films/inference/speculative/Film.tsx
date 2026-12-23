import { useEffect, useState } from "react"
import { loadWeights, rng } from "@/engine"
import { loadPlayModel } from "@/widgets/start/play-model"
import { fetchDraft } from "@/widgets/inference/SpeculativeDraft"
import { gptDrafter, keepChance, percent, round, type Guess } from "@/widgets/inference/speculative-core"
import { trace } from "@/lab/colors"
import { CHECK_TITLE, RULE_LABEL } from "@/widgets/inference/SpeculativeCheckLab"
import { OPENING, STEP_TITLE } from "@/widgets/inference/SpeculativeStepLab"
import numbers from "@/widgets/inference/speculative-numbers.json"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, enter, lerp, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 投机解码, six chapters. One picture carries it: a row of character boxes (the text) and a box for each guess that
 * turns green (kept) or red (refused).
 *
 * 1 普通解码   one large model block, one character per run, three runs in a row.
 * 2 先让草稿猜       a small block proposes three characters; one run of the large block sees all of them.
 * 3 接受还是拒绝     a real round (speculative-numbers.json → example): p and q bars for each guess, kept / refused /
 *                    void, then the replacement; a panel for the all-kept case.
 * 4 分布为什么不变   one character's two bars: min(p, q) from keeping, the excess of p from refilling; they make p.
 * 5 省多少看草稿     the measured characters per run for the two drafters.
 * 6 动手             the two experiments' titles.
 *
 * What refusing and then drawing from p does (the lab's prediction) is never shown. Times come only from beats.
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
const HI = trace.data
const OK = trace.good
const NO = trace.error

const EX = numbers.example
const gpt3 = numbers.speed.find((r) => r.drafter === "gpt" && r.k === 3)!
const table3 = numbers.speed.find((r) => r.drafter === "table" && r.k === 3)!
export const FILM_NUMBERS = {
  kept: EX.guesses[0],
  refused: EX.guesses[1],
  void: EX.dropped[0],
  extra: EX.extra,
  gpt: gpt3.perCall,
  table: table3.perCall,
}

const during = (t: number, a: number, z: number, fin = 0.4, fout = 0.35) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
// The archived p and q were rounded separately. Replay the seed once, before displaying either.
async function replay() {
  const [play, buf] = await Promise.all([loadPlayModel(), fetchDraft()])
  const ids = [play.nl, ...play.tok.encode(OPENING)]
  return round(play.model, gptDrafter(loadWeights(buf).model), ids, EX.guesses.length + EX.dropped.length, rng(EX.seed)).guesses
}

function Box({ x, y, ch, o, color = MUTED, w = 9, fill = 0 }: { x: number; y: number; ch: string; o: number; color?: string; w?: number; fill?: number }) {
  return (
    <>
      <Svg>
        <rect x={x - w / 2} y={y - 4} width={w} height={8} rx={1} fill={fill ? `color-mix(in srgb, ${color} ${fill}%, transparent)` : "none"} stroke={color} strokeWidth={0.25} opacity={o} />
      </Svg>
      <T x={x} y={y} size={3.6} weight={600} o={o}>
        {ch}
      </T>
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
      {head(b.write, b.every, "普通解码：大模型跑一次，出一个字")}
      {head(b.every, b.more, "每跑一次，读一遍全部权重")}
      {head(b.more, b.small, "一次多看几个位置，往往只多花一点时间")}
      {head(b.small, b.once, "很小的草稿模型先猜几个字")}
      {head(b.once, b.two, "大模型跑一次，看完所有猜字")}
      {head(b.two, b.ge, "比两个概率：大模型的 p，草稿的 q")}
      {head(b.ge, b.less, "p ≥ q：直接收下", OK)}
      {head(b.less, b.no, "p < q：按 p/q 的机会收下")}
      {head(b.no, b.extra, "一拒绝，后面的猜字作废", NO)}
      {head(b.extra, b.allk, "从 p 超出 q 的部分里补一个")}
      {head(b.allk, b.paths, "全收下了：多送一个", OK)}
      {head(b.paths, b.kept, "一个字的两条来路：收下，或补上")}
      {head(b.kept, b.filled, "收下的部分 = p 和 q 里较小的")}
      {head(b.filled, b.total, "补上的部分 = p 超出 q 的那块")}
      {head(b.total, b.dist, "两块加起来，正好是 p", OK)}
      {head(b.dist, b.notword, "分布和逐字生成一样", OK)}
      {head(b.notword, b.save, "分布一样，不是每次的字都一样")}
      {head(b.save, b.bad, "省多少看草稿猜得准不准")}
      {head(b.bad, b.walk, "猜得差，经常被拒，省不了几次")}
      {head(b.walk, b.change, "下面一轮一轮走")}
      {head(b.change, timing.duration + 1, "再换掉拒绝的规则")}
    </>
  )
}

/** Chapters 1 and 2: who runs, and how many characters come out. */
function Models({ t, b }: StageProps) {
  if (t > b.two) return null
  const out = 1 - enter(t, b.two - 0.45, 0.45)
  return (
    <>
      <Svg>
        <rect x={52} y={22} width={28} height={16} rx={2} fill={`color-mix(in srgb, ${HI} 18%, transparent)`} stroke={HI} strokeWidth={0.3} opacity={out * enter(t, b.write - 0.3, 0.4)} />
        <rect x={14} y={25} width={18} height={10} rx={1.5} fill={`color-mix(in srgb, ${OK} 18%, transparent)`} stroke={OK} strokeWidth={0.3} opacity={out * enter(t, b.small - 0.2, 0.4)} />
      </Svg>
      <T x={66} y={30} size={3.4} weight={600} o={out * enter(t, b.write - 0.2, 0.4)}>
        大模型
      </T>
      <T x={23} y={30} size={2.8} weight={600} o={out * enter(t, b.small, 0.4)}>
        草稿模型
      </T>
      {["风", "吹", "柳"].map((c, i) => (
        <Box key={i} x={30 + i * 10} y={47} ch={c} o={out * during(t, b.one + i * 0.9, b.small - 0.4)} color={HI} fill={18} />
      ))}
      <T x={74} y={47} size={2.4} color={MUTED} o={out * during(t, b.one, b.small - 0.4)}>
        跑一次，一个字
      </T>
      <T x={74} y={43} size={2.6} color={MUTED} o={out * during(t, b.weights, b.small - 0.4)}>
        每次读一遍全部权重
      </T>
      {[...EX.guesses.map((g) => g.ch), ...EX.dropped].map((c, i) => (
        <Box key={`g${i}`} x={24 + i * 10} y={47} ch={c} o={out * enter(t, b.guess + i * 0.25, 0.3)} color={OK} fill={enter(t, b.all, 0.4) * 20} />
      ))}
      <T x={78} y={47} size={2.6} color={MUTED} o={out * enter(t, b.all, 0.35)}>
        一次看三个
      </T>
      <Svg>
        <path d="M34 30 L50 30" stroke={MUTED} strokeWidth={0.3} fill="none" opacity={out * enter(t, b.guess, 0.3)} />
        <path d="M48 28 L50.5 30 L48 32" stroke={MUTED} strokeWidth={0.3} fill="none" opacity={out * enter(t, b.guess, 0.3)} />
      </Svg>
    </>
  )
}

function Bar({ x, y, v, max, o, color, label }: { x: number; y: number; v: number; max: number; o: number; color: string; label: string }) {
  return (
    <>
      <Svg>
        <rect x={x} y={y - 1.4} width={Math.max(0.4, (v / max) * 34)} height={2.8} rx={0.4} fill={color} opacity={o * 0.85} />
      </Svg>
      <T x={x - 1} y={y} size={2.4} o={o} anchor="end">
        {label}
      </T>
      <T x={x + Math.max(0.4, (v / max) * 34) + 1} y={y} size={2.4} o={o} anchor="start">
        {percent(v, 4)}
      </T>
    </>
  )
}

/** Chapter 3: one real round. */
function Judge({ t, b }: StageProps) {
  const [guesses, setGuesses] = useState<Guess[] | null>()
  useEffect(() => {
    let live = true
    replay().then((g) => live && setGuesses(g), () => live && setGuesses(null))
    return () => { live = false }
  }, [])
  if (t < b.two - 0.3 || t > b.allk) return null
  const o = enter(t, b.two - 0.2, 0.4) * (1 - enter(t, b.allk - 0.45, 0.45))
  if (!guesses) return <T x={50} y={30} size={3} o={o}>{guesses === null ? "模型未载入，无法显示这一轮的概率" : "正在计算这一轮的概率…"}</T>
  const [g1, g2] = guesses
  const max1 = Math.max(g1.p, g1.q)
  const max2 = Math.max(g2.p, g2.q)
  const second = enter(t, b.less - 0.3, 0.4) * o
  return (
    <>
      <Box x={16} y={20} ch={EX.guesses[0].ch} o={o} color={t >= b.take ? OK : MUTED} fill={t >= b.take ? 22 : 0} />
      <Bar x={30} y={18} v={g1.p} max={max1} o={o * enter(t, b.bars - 0.2, 0.3)} color={HI} label="p" />
      <Bar x={30} y={22.5} v={g1.q} max={max1} o={o * enter(t, b.bars, 0.3)} color={OK} label="q" />
      <Box x={16} y={32} ch={EX.guesses[1].ch} o={second} color={t >= b.no ? NO : MUTED} fill={t >= b.no ? 22 : 0} />
      <Bar x={30} y={30} v={g2.p} max={max2} o={second} color={HI} label="p" />
      <Bar x={30} y={34.5} v={g2.q} max={max2} o={second} color={OK} label="q" />
      <T x={87} y={32} size={2.6} weight={600} o={o * enter(t, b.ratio, 0.35)}>
        p/q ≈ {percent(keepChance(g2))}
      </T>
      <T x={87} y={39} size={2.4} color={MUTED} o={o * enter(t, b.dice - 0.2, 0.35)}>
        随机数 {g2.u.toFixed(2)}
      </T>
      <Box x={16} y={45} ch={EX.dropped[0]} o={o * enter(t, b.void - 0.3, 0.35)} color={MUTED} />
      <T x={28} y={45} size={2.6} color={MUTED} anchor="start" o={o * enter(t, b.void, 0.35)}>
        后面的猜字作废
      </T>
      <Box x={66} y={45} ch={EX.extra} o={o * enter(t, b.fill - 0.2, 0.35)} color={HI} fill={25} />
      <T x={74} y={45} size={2.6} anchor="start" o={o * enter(t, b.fill, 0.35)}>
        大模型补
      </T>
    </>
  )
}

function Bonus({ t, b }: StageProps) {
  if (t < b.allk - 0.3 || t > b.paths) return null
  const o = enter(t, b.allk - 0.2, 0.4) * (1 - enter(t, b.paths - 0.45, 0.45))
  return (
    <>
      {["猜 1", "猜 2", "猜 3"].map((c, i) => (
        <Box key={c} x={24 + i * 13} y={28} ch="✓" o={o * enter(t, b.allk - 0.1 + i * 0.15, 0.3)} color={OK} fill={22} />
      ))}
      <Box x={70} y={28} ch="+1" o={o * enter(t, b.gift, 0.35)} color={HI} fill={25} />
      <T x={50} y={43} size={3} o={o * enter(t, b.gift + 0.4, 0.35)}>
        这一轮 4 个字，大模型只跑 1 次
      </T>
    </>
  )
}

/** Chapter 4: one character, p against q (a made-up pair, marked). */
function Sum({ t, b }: StageProps) {
  if (t < b.paths - 0.3 || t > b.save) return null
  const o = enter(t, b.paths - 0.2, 0.4) * (1 - enter(t, b.save - 0.45, 0.45))
  const P = 56
  const Q = 34
  return (
    <>
      <T x={90} y={53} size={2.2} color={MUTED} o={o}>
        示意
      </T>
      <Svg>
        <rect x={20} y={20} width={P} height={6} fill="none" stroke={HI} strokeWidth={0.35} opacity={o} />
        <rect x={20} y={30} width={Q} height={6} fill="none" stroke={OK} strokeWidth={0.35} opacity={o} />
        <rect x={20} y={41} width={Q} height={6} fill={`color-mix(in srgb, ${OK} 55%, transparent)`} opacity={o * enter(t, b.kept, 0.4)} />
        <rect x={20 + Q} y={41} width={P - Q} height={6} fill={`color-mix(in srgb, ${HI} 55%, transparent)`} opacity={o * enter(t, b.filled, 0.4)} />
        <rect x={20} y={41} width={P} height={6} fill="none" stroke={HI} strokeWidth={0.5} opacity={o * enter(t, b.total, 0.4)} />
      </Svg>
      <T x={16} y={23} size={3} weight={600} o={o}>
        p
      </T>
      <T x={16} y={33} size={3} weight={600} o={o}>
        q
      </T>
      <T x={37} y={50} size={2.4} o={o * enter(t, b.mini, 0.35)}>
        收下的：较小的那个
      </T>
      <T x={65} y={50} size={2.4} o={o * enter(t, b.above, 0.35)}>
        补上的：超出的那块
      </T>
      <T x={84} y={44} size={3.2} weight={600} color={HI} o={o * enter(t, b.isp, 0.35)}>
        = p
      </T>
    </>
  )
}

function Price({ t, b }: StageProps) {
  if (t < b.save - 0.3 || t > b.walk) return null
  const o = enter(t, b.save - 0.2, 0.4) * (1 - enter(t, b.walk - 0.45, 0.45))
  const rows = [
    { label: "小模型当草稿", v: FILM_NUMBERS.gpt, at: b.acc, color: OK, y: 25 },
    { label: "查表当草稿", v: FILM_NUMBERS.table, at: b.few - 0.4, color: NO, y: 37 },
  ]
  return (
    <>
      {rows.map((r) => (
        <div key={r.label}>
          <T x={28} y={r.y} size={2.8} o={o * enter(t, r.at, 0.35)} anchor="end">
            {r.label}
          </T>
          <Svg>
            <rect x={30} y={r.y - 2.4} width={r.v * 18} height={4.8} rx={0.6} fill={r.color} opacity={o * enter(t, r.at, 0.35) * 0.75} />
          </Svg>
          <T x={32 + r.v * 18} y={r.y} size={3} weight={600} anchor="start" o={o * enter(t, r.at + 0.2, 0.35)}>
            {r.v} 字/次
          </T>
        </div>
      ))}
      <T x={50} y={48} size={2.4} color={MUTED} o={o * enter(t, b.acc, 0.35)}>
        每次平均写入字数（含换行，每轮猜 3 个，各写 200 首）
      </T>
    </>
  )
}

function Last({ t, b }: StageProps) {
  if (t < b.walk - 0.3) return null
  return (
    <>
      <T x={50} y={20} size={3.6} weight={600} o={enter(t, b.walk - 0.2, 0.4)}>
        {STEP_TITLE}
      </T>
      <Term x={50} y={33} word={CHECK_TITLE} size={3.6} o={enter(t, b.change - 0.2, 0.4)} scale={lerp(1.1, 1, spring(t, b.change))} />
      <T x={50} y={46} size={3.2} o={enter(t, b.check - 0.2, 0.4)}>
        先用「{RULE_LABEL.paper}」，再换别的
      </T>
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Models {...props} />
      <Judge {...props} />
      <Bonus {...props} />
      <Sum {...props} />
      <Price {...props} />
      <Last {...props} />
      <Words {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = {
  title: "投机解码",
  audio,
  timing,
  poster: timing.beats.fill + 0.8,
  Stage,
  chapters: CHAPTERS,
}

export default function SpeculativeFilm() {
  return <LessonFilm film={film} />
}
