import { trace } from "@/lab/colors"
import { LAB_TITLE } from "@/widgets/inference/HallucinationBlindLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 幻觉从哪来, four chapters. One thing carries the film: a card of one sentence with blanks in it, 《　》是…所著…,
 * which fills up like a fluent answer. The picture never names a book of the experiment and never says which are
 * real: the blind round and the prediction stay unspoiled. The card's blanks are labelled 示意 (no model output).
 *
 * 1 流畅但没这回事   the card types in: 作者 / 朝代 / 内容 slots light one by one → a dashed ？ over the title
 *   (也许不存在) → 幻觉 (Term).
 * 2 它并没有在查     the card shrinks to the left; a box labelled 大库 beside it, struck through → a chain of
 *   boxes: 前文 → 概率表 → 抽一个 → 接上, a loop arrow back → no box for 核对 (a dashed empty one, crossed).
 * 3 为什么不认不知道  a scoring table: 答对 1 / 答错 0 / 不答 0 → a bar at 三成: 猜的期望分 0.3 > 不答 0.
 * 4 动手             the experiment's title and the two things to watch.
 */

const CHAPTERS = chaptersOf(script, timing)
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const HI = trace.data
const BAD = trace.error
const OK = trace.good

export const FILM_NUMBERS = { guessChance: 0.3 }

const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))

function Box({ x, y, w, h = 7, o = 1, stroke = MUTED, dashed = false }: { x: number; y: number; w: number; h?: number; o?: number; stroke?: string; dashed?: boolean }) {
  if (o <= 0.002) return null
  return (
    <Svg>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={1} fill="none" stroke={stroke} strokeWidth={0.28} strokeDasharray={dashed ? "0.9 0.7" : undefined} opacity={o} />
    </Svg>
  )
}

function Card({ t, b, still }: StageProps) {
  if (t > b.why + 0.5) return null
  const to2 = move(t, b.db - 0.8, 1, still)
  const x = lerp(50, 22, to2)
  const y = lerp(27, 17, to2)
  const s = lerp(1, 0.62, to2)
  const o = enter(t, b.book - 0.3, 0.5) * (1 - enter(t, b.why - 0.4, 0.5))
  const slot = (dx: number, dy: number, label: string, at: number) => (
    <>
      <Box x={x + dx * s} y={y + dy * s} w={16 * s} h={6 * s} o={o} stroke={t >= at - 0.1 ? HI : MUTED} dashed={t < at - 0.1} />
      <T x={x + dx * s} y={y + dy * s} size={2.6 * Math.max(s, 0.9)} color={t >= at - 0.1 ? FG : MUTED} o={o}>
        {to2 > 0.5 ? label.split("：")[0] : label}
      </T>
    </>
  )
  return (
    <>
      <Box x={x} y={y} w={66 * s} h={24 * s} o={o} />
      <T x={x} y={y - 7 * s} size={3.2 * Math.max(s, 0.85)} weight={600} o={o * enter(t, b.out - 0.3, 0.4)}>
        《某某》是……
      </T>
      {slot(-20, 2, "作者：某某", b.au)}
      {slot(0, 2, "朝代：某朝", b.dy)}
      {slot(20, 2, "内容：…", b.ct)}
      <T x={x} y={y + 9 * s} size={2.4} color={MUTED} o={o * (1 - to2)}>
        示意
      </T>
      <T x={x + 27} y={y - 10} size={6} color={BAD} weight={600} o={enter(t, b.maybe, 0.3) * (1 - to2)}>
        ？
      </T>
    </>
  )
}

function One({ t, b }: StageProps) {
  if (t > b.db) return null
  return (
    <>
      <T x={50} y={8} size={3.4} weight={600} o={during(t, b.book - 0.1, b.maybe - 0.4)}>
        问一本古书，回答张口就来
      </T>
      <T x={50} y={8} size={3.4} weight={600} color={BAD} o={during(t, b.maybe - 0.1, b.same1 - 0.4)}>
        可这本书，也许根本不存在
      </T>
      <T x={50} y={8} size={3.4} weight={600} o={during(t, b.same1 - 0.2, b.plausible - 0.4)}>
        口气和讲真事时一样
      </T>
      <Term x={50} y={47} word="幻觉" gloss="看着合理、其实错误的内容" o={during(t, b.word - 0.3, b.db - 0.9)} scale={lerp(1.15, 1, spring(t, b.word))} />
      <T x={50} y={8} size={3.2} o={during(t, b.plausible, b.db - 1)}>
        看着合理，其实是错的
      </T>
    </>
  )
}

const CHAIN = [
  { x: 56, label: "前文" },
  { x: 70, label: "概率表" },
  { x: 84, label: "抽一个" },
]

function Two({ t, b }: StageProps) {
  if (t < b.db - 0.6 || t > b.why + 0.6) return null
  const out = 1 - enter(t, b.why - 0.4, 0.5)
  return (
    <>
      <T x={50} y={52} size={3.2} weight={600} o={during(t, b.find - 0.4, b.no - 0.3)}>
        常见想法：模型在大库里查资料
      </T>
      <T x={50} y={52} size={3.2} weight={600} color={BAD} o={during(t, b.no, b.see - 0.3)}>
        模型本身没有查找这一步
      </T>
      <Box x={70} y={17} w={20} h={11} o={enter(t, b.db - 0.2, 0.4) * (1 - enter(t, b.see - 0.4, 0.4))} />
      <T x={70} y={17} size={3} o={enter(t, b.db - 0.2, 0.4) * (1 - enter(t, b.see - 0.4, 0.4))}>
        资料大库
      </T>
      <Svg>
        <line x1={60} y1={11} x2={80} y2={23} stroke={BAD} strokeWidth={0.6} opacity={enter(t, b.no, 0.3) * (1 - enter(t, b.see - 0.4, 0.4))} />
      </Svg>
      {CHAIN.map((c, i) => {
        const at = i === 0 ? b.see : i === 1 ? b.tab : b.draw
        const o = enter(t, at - 0.2, 0.4) * out
        return (
          <div key={c.label}>
            <Box x={c.x} y={36} w={12} o={o} stroke={t > at ? HI : MUTED} />
            <T x={c.x} y={36} size={2.6} o={o}>
              {c.label}
            </T>
          </div>
        )
      })}
      <Svg>
        <path d="M62 36 h2 M76 36 h2" stroke={MUTED} strokeWidth={0.4} opacity={enter(t, b.tab, 0.4) * out} />
        <path d="M84 40 v5 h-28 v-5" fill="none" stroke={HI} strokeWidth={0.4} opacity={enter(t, b.again - 0.2, 0.4) * out} />
      </Svg>
      <T x={70} y={48} size={2.4} color={MUTED} o={enter(t, b.again - 0.2, 0.4) * out}>
        接在后面，再来一次
      </T>
      <T x={24} y={30} size={2.8} o={during(t, b.add - 0.2, b.smooth - 0.4)}>
        搜索、资料：另外接上的一步
      </T>
      <T x={24} y={30} size={2.8} o={during(t, b.smooth - 0.2, b.why - 0.3)}>
        顺的套话学得牢
        <br />
        冷门的事实未必
      </T>
      <Box x={22} y={38} w={24} o={enter(t, b.check - 0.6, 0.4) * out} stroke={BAD} dashed />
      <T x={22} y={38} size={2.8} color={BAD} o={enter(t, b.check - 0.6, 0.4) * out}>
        核对真假：没有
      </T>
    </>
  )
}

const ROWS = [
  { label: "答对", score: "1 分", y: 20 },
  { label: "答错", score: "0 分", y: 28 },
  { label: "不知道", score: "0 分", y: 36 },
]

function Three({ t, b, still }: StageProps) {
  if (t < b.why - 0.4 || t > b.you + 0.6) return null
  const out = 1 - enter(t, b.you - 0.4, 0.5)
  const table = enter(t, b.score - 0.4, 0.4) * out * (1 - enter(t, b.data - 0.4, 0.4))
  const proposal = t >= b.penal - 0.1
  const grow = move(t, b.thirty, 0.8, still)
  return (
    <>
      <T x={50} y={9} size={3.4} weight={600} o={during(t, b.idk - 0.2, b.year - 0.4)}>
        不知道的时候，为什么不直说？
      </T>
      <T x={50} y={9} size={3.2} weight={600} o={during(t, b.year - 0.2, b.right - 0.4)}>
        一篇 2025 年的论文认为：打分方式有关系
      </T>
      <T x={50} y={9} size={3.2} weight={600} o={during(t, b.right - 0.2, b.bench - 0.3)}>
        如果只按对错打分
      </T>
      <T x={50} y={9} size={3.2} weight={600} o={during(t, b.bench - 0.1, b.thirty - 0.3)}>
        论文说：很多评测就按这个思路打分
      </T>
      <T x={50} y={9} size={3.2} weight={600} o={during(t, b.thirty - 0.1, b.one - 0.4)}>
        只有三成把握：猜的期望分 0.3，不答是 0
      </T>
      <T x={50} y={9} size={3.2} weight={600} o={during(t, b.one - 0.2, b.change - 0.3)}>
        这是一种有影响的解释，不是唯一原因
      </T>
      <T x={50} y={9} size={3.2} weight={600} o={during(t, b.change - 0.1, b.data - 0.4)}>
        论文建议：答错扣分，不知道不扣分
      </T>
      <T x={50} y={9} size={3.2} weight={600} o={during(t, b.data - 0.2, b.src - 0.4)}>
        论文还分析了：只出现一次的事实
      </T>
      <T x={50} y={9} size={3.4} weight={600} o={during(t, b.src - 0.2, b.six - 0.9)}>
        要事实：打开原始来源核对
      </T>
      {ROWS.map((r, i) => (
        <div key={r.label}>
          <T x={16} y={r.y} size={3} anchor="start" o={table * enter(t, b.score - 0.2 + i * 0.2, 0.3)}>
            {r.label}
          </T>
          <T x={34} y={r.y} size={3} anchor="start" color={MUTED} o={table * enter(t, b.score + i * 0.2, 0.3) * (1 - enter(t, (i === 0 ? b.right : b.zero) - 0.2, 0.3))}>
            ？分
          </T>
          <T x={34} y={r.y} size={3} anchor="start" weight={600} color={i === 0 ? OK : proposal && i === 1 ? BAD : MUTED} o={table * enter(t, (i === 0 ? b.right : b.zero) - 0.1, 0.3)}>
            {proposal && i === 1 ? "扣 1 分" : r.score}
          </T>
        </div>
      ))}
      <Svg>
        <rect x={52} y={17.5} width={Math.max(0.1, 0.3 * 36 * grow * (proposal ? 0 : 1))} height={4} rx={0.4} fill={HI} opacity={table * enter(t, b.thirty - 0.2, 0.3)} />
      </Svg>
      <T x={52} y={25} size={2.6} anchor="start" o={table * enter(t, b.thirty, 0.3)}>
        猜：期望 {proposal ? "−0.4 分（答错扣 1 分）" : "0.3 分"}
      </T>
      <T x={52} y={36} size={2.6} anchor="start" color={MUTED} o={table * enter(t, b.better - 0.3, 0.3)}>
        不答：0 分
      </T>
      <T x={50} y={30} size={5} weight={600} o={during(t, b.single - 0.2, b.src - 0.5)} color={HI}>
        1 次
      </T>
      <T x={50} y={38} size={2.8} color={MUTED} o={during(t, b.single, b.src - 0.5)}>
        这样的事实占比高，没见过的多半也多
      </T>
    </>
  )
}

function Four({ t, b }: StageProps) {
  if (t < b.six - 0.6) return null
  return (
    <>
      <T x={50} y={11} size={3.6} weight={600} o={enter(t, b.six - 0.3, 0.4)}>
        {LAB_TITLE}
      </T>
      {Array.from({ length: 6 }, (_, i) => {
        const o = enter(t, b.six + i * 0.12, 0.3)
        return (
          <div key={i}>
            <Box x={14 + i * 14.4} y={24} w={12} h={9} o={o} stroke={t > b.guess ? HI : MUTED} />
            <T x={14 + i * 14.4} y={24} size={3} color={MUTED} o={o}>
              《？》
            </T>
          </div>
        )
      })}
      <T x={50} y={36} size={2.8} o={enter(t, b.guess - 0.2, 0.4)}>
        先押哪几本是编的，再看 5 次回答
      </T>
      <T x={50} y={45} size={2.8} color={HI} weight={600} o={enter(t, b.two - 0.2, 0.4)}>
        盯住：
      </T>
      <T x={40} y={51} size={2.8} o={enter(t, b.tone - 0.2, 0.4)}>
        口气
      </T>
      <T x={62} y={51} size={2.8} o={enter(t, b.same - 0.2, 0.4)}>
        前后是否一致
      </T>
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Card {...props} />
      <One {...props} />
      <Two {...props} />
      <Three {...props} />
      <Four {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = {
  title: "幻觉从哪来",
  audio,
  timing,
  poster: timing.beats.word + 0.6,
  Stage,
  chapters: CHAPTERS,
}

export default function HallucinationFilm() {
  return <LessonFilm film={film} />
}
