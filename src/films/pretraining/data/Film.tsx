import { trace } from "@/lab/colors"
import { DATA, KIND_NAMES, type Kind } from "@/widgets/pretraining/data-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, span, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 数据, five chapters. One thing carries the film: a pile of 100 squares (示意, one square about 100 lines of the
 * lab's own pile: 30 clean, 30 repeats, 30 web debris, 10 leaked exam questions). The same squares are dealt, cleaned,
 * deduplicated, checked for exam questions, and handed to the reader.
 *
 * 1 从一大堆网页开始  the number → squares rain in under Common Crawl → FineWeb and 15 万亿 → 数据: keep or drop.
 * 2 清洗             example debris lines → the debris squares lift and slide out → 分类器 marks some clean squares
 *   → the kept squares form a bar: 配比.
 * 3 去重             the pile returns, repeats lit → the one 61-word sentence (6 万多次) → repeats fold into one →
 *   the paper's result, then the FineWeb caveat.
 * 4 考题混进来了      exam squares lit inside the pile → 污染 → the GPT-3 attempt and its filter bug.
 * 5 接下来动手做什么   the pile with its four kinds named → three switches → two readouts, empty → the bet.
 *
 * The film never says which rule helps the loss on new couplets most: that is the reader's bet.
 * Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"

/** For the tests: what the picture shows. */
export const FILM_NUMBERS = { squares: { clean: 30, dup: 30, junk: 30, exam: 10 } as Record<Kind, number>, exampleJunk: ["首页 > 诗词 > 唐诗 > 正文", "扫码关注，领取红包！", "锟斤拷锟斤拷烫烫烫"], exampleExam: DATA.sample.exam[0] }

const FILL: Record<Kind, string> = { clean: trace.good, dup: trace.second, junk: MUTED, exam: trace.error }
/** 100 squares in a fixed shuffled order, so the kinds lie mixed in the pile. */
export const SQUARES: Kind[] = Array.from({ length: 100 }, (_, i) => {
  const k = (i * 37) % 100
  return k < 30 ? "clean" : k < 60 ? "dup" : k < 90 ? "junk" : "exam"
})

interface PileProps {
  x: number
  y: number
  cell?: number
  o?: number
  /** how far each kind has left (0…1): slides right and fades */
  out?: Partial<Record<Kind, number>>
  /** kinds that stay lit; others dim */
  lit?: Kind[]
  /** 0…1 how much of the pile has arrived */
  arrive?: number
  /** 0…1 repeats fold into the first one */
  fold?: number
}

function Pile({ x, y, cell = 2.4, o = 1, out = {}, lit, arrive = 1, fold = 0 }: PileProps) {
  if (o <= 0.01) return null
  const firstDup = SQUARES.indexOf("dup")
  const at = (i: number) => ({ cx: x + (i % 10) * cell, cy: y + Math.floor(i / 10) * cell })
  return (
    <Svg>
      <g opacity={o}>
        {SQUARES.map((kind, i) => {
          const gone = out[kind] ?? 0
          const shown = enter(arrive, (i / 100) * 0.8, 0.2)
          let { cx, cy } = at(i)
          let op = shown * (1 - gone) * (lit && !lit.includes(kind) ? 0.2 : 0.9)
          if (kind === "dup" && fold > 0 && i !== firstDup) {
            const to = at(firstDup)
            cx = lerp(cx, to.cx, fold)
            cy = lerp(cy, to.cy, fold)
            op *= 1 - fold * fold
          }
          return <rect key={i} x={cx + gone * 24} y={cy - (1 - shown) * 4} width={cell * 0.84} height={cell * 0.84} rx={0.35} fill={FILL[kind]} opacity={op} />
        })}
      </g>
    </Svg>
  )
}

function Legend({ x, y, o, kinds = ["clean", "dup", "junk", "exam"] as Kind[] }: { x: number; y: number; o: number; kinds?: Kind[] }) {
  if (o <= 0.01) return null
  return (
    <>
      {kinds.map((k, i) => (
        <div key={k}>
          <Svg>
            <rect x={x} y={y + i * 4.2 - 1} width={2} height={2} rx={0.35} fill={FILL[k]} opacity={o} />
          </Svg>
          <T x={x + 3.2} y={y + i * 4.2} size={2.6} anchor="start" o={o}>
            {KIND_NAMES[k]}
          </T>
        </div>
      ))}
    </>
  )
}

function ChapterOne({ t, b }: StageProps) {
  const o = span(t, b.hook, b.junk - 0.2, 0.4, 0.3)
  const big = span(t, b.big, b.crawl - 0.1, 0.4, 0.3)
  const arrive = enter(t, b.crawl, 2.4)
  return (
    <>
      <T x={50} y={24} size={3.4} o={span(t, b.hook, b.crawl - 0.1, 0.4, 0.3)}>
        大模型预训练读的文字
      </T>
      <T x={50} y={34} size={6} weight={600} o={big} scale={lerp(0.85, 1, spring(t, b.big))}>
        按万亿个 token 数
      </T>
      <Pile x={33} y={20} o={t >= b.crawl ? o : 0} arrive={arrive} />
      <T x={50} y={11} size={3.2} weight={600} o={enter(t, b.cc) * o}>
        Common Crawl：公开的网页快照库
      </T>
      <T x={79} y={24} size={3.4} weight={600} o={enter(t, b.fine) * o}>
        FineWeb
      </T>
      <T x={79} y={30} size={4.4} weight={600} o={enter(t, b.n15) * o} scale={lerp(0.9, 1, spring(t, b.n15))}>
        约 15 万亿 token
      </T>
      <T x={79} y={35} size={2.4} color={MUTED} o={enter(t, b.n15) * o}>
        来自 Common Crawl
      </T>
      <T x={19} y={28} size={3} o={enter(t, b.keep) * o}>
        哪些留下
      </T>
      <T x={19} y={33} size={3} color={MUTED} o={enter(t, b.keep + 0.3) * o}>
        哪些丢掉
      </T>
      <Term x={50} y={49} word="数据" gloss="模型读什么，是人挑过的" o={enter(t, b.data) * o} />
    </>
  )
}

function ChapterTwo({ t, b, still }: StageProps) {
  const o = span(t, b.junk, b.dup - 0.2, 0.4, 0.3)
  if (o <= 0.01) return null
  const out = still ? (t >= b.out ? 1 : 0) : easeInOut(enter(t, b.out, 1.2))
  const names = [
    ["导航栏", b.nav],
    ["广告", b.ad],
    ["乱码", b.mess],
  ] as const
  const lines = span(t, b.junk, b.edu - 0.2, 0.4, 0.3)
  const edu = span(t, b.edu, b.mix - 0.2, 0.4, 0.3)
  const mix = enter(t, b.mix, 0.4) * o
  return (
    <>
      <Pile x={16} y={18} o={o * (1 - enter(t, b.mix, 0.5))} out={{ junk: out }} />
      {lines > 0.01 && (
        <>
          {names.map(([n, at], i) => (
            <T key={n} x={61} y={13 + i * 9} size={3.2} weight={600} anchor="start" o={enter(t, at) * lines}>
              {n}
            </T>
          ))}
          {FILM_NUMBERS.exampleJunk.map((l, i) => (
            <T key={i} x={61} y={17 + i * 9} size={2.4} color={MUTED} anchor="start" o={enter(t, names[i][1] + 0.2) * lines}>
              {l}
            </T>
          ))}
          <T x={61} y={43} size={3} anchor="start" o={enter(t, b.steps) * lines}>
            训练步数有限
          </T>
          <T x={61} y={48} size={3} anchor="start" color={MUTED} o={enter(t, b.less) * lines}>
            读这些，正文就读得少
          </T>
          <Term x={28} y={48} word="清洗" gloss="按规则和分类器挑" o={enter(t, b.clean) * lines} size={3.8} />
          <T x={50} y={11} size={2.8} color={MUTED} o={enter(t, b.rule) * lines}>
            规则和分类器
          </T>
        </>
      )}
      {edu > 0.01 && (
        <>
          <T x={70} y={20} size={3.4} weight={600} o={edu}>
            FineWeb-Edu
          </T>
          <T x={70} y={27} size={3} o={enter(t, b.clf) * edu}>
            另训一个分类器打分
          </T>
          <T x={70} y={33} size={3} color={trace.good} o={enter(t, b.value) * edu}>
            偏重有教育价值的网页
          </T>
        </>
      )}
      {mix > 0.01 && (
        <>
          <T x={50} y={13} size={3} color={MUTED} o={mix}>
            留下来的各类文字，读几遍、占多少
          </T>
          <Svg>
            <g opacity={mix}>
              <rect x={14} y={24} width={lerp(0, 36, easeInOut(enter(t, b.mix + 0.3, 0.8)))} height={5} fill={trace.good} />
              <rect x={50} y={24} width={lerp(0, 22, easeInOut(enter(t, b.mix + 0.8, 0.8)))} height={5} fill={trace.weights} />
              <rect x={72} y={24} width={lerp(0, 14, easeInOut(enter(t, b.mix + 1.3, 0.8)))} height={5} fill={trace.data} />
            </g>
          </Svg>
          <T x={50} y={34} size={2.4} color={FAINT} o={mix}>
            示意：三类来源，占比由人定
          </T>
          <Term x={50} y={43} word="配比" gloss="各类文字各占多少" o={enter(t, b.ratio) * mix} />
        </>
      )}
    </>
  )
}

function ChapterThree({ t, b, still }: StageProps) {
  const o = span(t, b.dup, b.exam - 0.2, 0.4, 0.3)
  if (o <= 0.01) return null
  const fold = still ? (t >= b.name ? 1 : 0) : easeInOut(enter(t, b.name, 1.2))
  const first = span(t, b.dup, b.deduppay - 0.2, 0.4, 0.3)
  const pay = span(t, b.deduppay, b.notmore - 0.2, 0.4, 0.3)
  const no = enter(t, b.notmore, 0.4) * o
  return (
    <>
      <Pile x={14} y={18} o={o} lit={["dup"]} fold={fold} />
      <T x={26} y={46} size={2.4} color={FAINT} o={o}>
        示意：青色是重复的副本
      </T>
      {first > 0.01 && (
        <>
          <T x={66} y={16} size={3} o={enter(t, b.copy) * first}>
            网页之间互相抄
          </T>
          <T x={66} y={24} size={2.6} color={MUTED} o={enter(t, b.n60 - 1) * first}>
            一个 61 词的英文句子
          </T>
          <T x={66} y={32} size={5.6} weight={600} o={enter(t, b.n60) * first} scale={lerp(0.85, 1, spring(t, b.n60))}>
            6 万多次
          </T>
          <T x={66} y={38} size={2.4} color={MUTED} o={enter(t, b.n60) * first}>
            语料 C4（Lee 等，2021）
          </T>
          <Term x={66} y={47} word="去重" gloss="重复的只留一份" o={enter(t, b.name) * first} size={4} />
        </>
      )}
      {pay > 0.01 && (
        <>
          <T x={66} y={18} size={2.8} color={MUTED} o={pay}>
            那篇论文的结果
          </T>
          <T x={66} y={27} size={3.4} weight={600} o={enter(t, b.tenx) * pay}>
            照背训练文本：少 10 倍
          </T>
          <T x={66} y={37} size={3} o={enter(t, b.many) * pay}>
            同一段读的遍数越多
          </T>
          <T x={66} y={43} size={3} o={enter(t, b.byheart) * pay}>
            越容易整段背下来
          </T>
        </>
      )}
      {no > 0.01 && (
        <>
          <T x={66} y={18} size={2.8} color={MUTED} o={no}>
            去得越狠，不一定越好
          </T>
          <T x={66} y={27} size={3.2} o={enter(t, b.harder) * no}>
            FineWeb 试过
          </T>
          <T x={66} y={33} size={3.2} o={enter(t, b.harder) * no}>
            跨全部快照去重
          </T>
          <T x={66} y={41} size={3.6} weight={600} color={trace.error} o={enter(t, b.nogain) * no}>
            没带来好处
          </T>
          <T x={66} y={47} size={2.4} color={MUTED} o={enter(t, b.nogain) * no}>
            在他们的小型对照模型上
          </T>
        </>
      )}
    </>
  )
}

function ChapterFour({ t, b }: StageProps) {
  const o = span(t, b.exam, b.lab - 0.2, 0.4, 0.3)
  if (o <= 0.01) return null
  const gpt = span(t, b.gpt3, b.lab - 0.2, 0.4, 0.3)
  const first = o * (1 - enter(t, b.gpt3 - 0.3, 0.3))
  return (
    <>
      <Pile x={14} y={18} o={o} lit={t >= b.leak ? ["exam"] : undefined} />
      <T x={26} y={46} size={2.4} color={FAINT} o={enter(t, b.leak) * o}>
        示意：红色是混进来的考题
      </T>
      {first > 0.01 && (
        <>
          <T x={66} y={20} size={3} color={MUTED} o={enter(t, b.leak) * first}>
            考题也在训练语料里
          </T>
          <T x={66} y={27} size={2.8} o={enter(t, b.leak + 0.4) * first}>
            {FILM_NUMBERS.exampleExam}
          </T>
          <Term x={66} y={36} word="污染" gloss="考题混进了训练语料" o={enter(t, b.cont) * first} size={4.4} color={trace.error} />
          <T x={66} y={47} size={3.2} weight={600} o={enter(t, b.memo) * first}>
            考得好，可能只是背过
          </T>
        </>
      )}
      {gpt > 0.01 && (
        <>
          <T x={66} y={18} size={3.4} weight={600} o={gpt}>
            GPT-3 的论文
          </T>
          <T x={66} y={26} size={3} o={enter(t, b.try) * gpt}>
            尝试删掉和考题重合的内容
          </T>
          <T x={66} y={36} size={3.2} color={trace.error} weight={600} o={enter(t, b.hole) * gpt} scale={lerp(0.9, 1, spring(t, b.hole))}>
            过滤程序有漏洞
          </T>
          <T x={66} y={42} size={2.8} o={enter(t, b.hole + 0.3) * gpt}>
            漏掉了一部分重合（论文自述）
          </T>
        </>
      )}
    </>
  )
}

function Chip({ x, y, w, text, o }: { x: number; y: number; w: number; text: string; o: number }) {
  if (o <= 0.01) return null
  return (
    <>
      <Svg>
        <rect x={x - w / 2} y={y - 2.6} width={w} height={5.2} rx={1.4} fill="none" stroke="var(--input)" strokeWidth={0.25} opacity={o} />
      </Svg>
      <T x={x} y={y} size={2.8} o={o}>
        {text}
      </T>
    </>
  )
}

function ChapterFive({ t, b }: StageProps) {
  const o = enter(t, b.lab, 0.4)
  return (
    <>
      <Pile x={8} y={12} o={o} />
      <T x={20} y={8} size={3} weight={600} o={enter(t, b.you) * o}>
        原始语料
      </T>
      <Legend x={9} y={40} o={enter(t, b.four) * o} />
      <T x={68} y={10} size={3.4} weight={600} o={enter(t, b.you) * o}>
        你来当数据工程师
      </T>
      {[
        ["去重", b.r1],
        ["去杂碎", b.r2],
        ["去考题", b.r3],
      ].map(([n, at], i) => (
        <Chip key={n as string} x={50 + i * 18} y={20} w={15} text={n as string} o={enter(t, at as number) * o} />
      ))}
      <T x={50} y={31} size={2.8} anchor="start" o={enter(t, b.h) * o}>
        盯住：新联句损失
      </T>
      <T x={89} y={31} size={3.6} o={enter(t, b.h) * o}>
        ？
      </T>
      <T x={50} y={38} size={2.8} anchor="start" o={enter(t, b.gap) * o}>
        考题分比新联句高多少
      </T>
      <T x={89} y={38} size={3.6} o={enter(t, b.gap) * o}>
        ？
      </T>
      <Term x={68} y={47} word="先押一个" gloss="看完片子，在下面的题里选" o={enter(t, b.pre) * o} size={3.6} />
    </>
  )
}

export function Stage(props: StageProps) {
  const { t, b } = props
  return (
    <>
      <ChapterMark t={t} chapters={CHAPTERS} />
      {t < b.junk + 0.4 && <ChapterOne {...props} />}
      {t >= b.junk - 0.2 && t < b.dup + 0.4 && <ChapterTwo {...props} />}
      {t >= b.dup - 0.2 && t < b.exam + 0.4 && <ChapterThree {...props} />}
      {t >= b.exam - 0.2 && t < b.lab + 0.4 && <ChapterFour {...props} />}
      {t >= b.lab - 0.2 && <ChapterFive {...props} />}
    </>
  )
}

export const film: LessonFilmDef = {
  title: "数据",
  audio,
  timing,
  poster: timing.beats.n15 + 1,
  Stage,
  chapters: CHAPTERS,
}

export default function DataFilm() {
  return <LessonFilm film={film} />
}
