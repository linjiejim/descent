import { BEST, hitShareOf, sequenceOf } from "@/widgets/context/prompt-caching-core"
import { timeOf } from "@/widgets/context/prompt-caching-shop"
import { LAB_TITLE } from "@/widgets/context/PromptCachingLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, glide, type LessonFilmDef, type StageProps } from "../../kit"
import { BAD, Box, FG, HI, Heads, MUTED, OK, during } from "../../agent/agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 提示缓存, four chapters. One thing carries the film: two requests as rows of blocks, the second compared with
 * the first from the left. The film only draws the manual-first arrangement; what other orders hit is for the
 * prediction and the lab.
 *
 * 1 反复发   one row (手册 时间 问题) → a second row under it, same manual
 * 2 前缀     the rows stay; a cursor sweeps from the left, green while equal, stops at 时间 → why
 * 3 省什么   the green part gets a price tag; the row keeps its full length
 * 4 动手     the lab's title and what to watch
 */

const CHAPTERS = chaptersOf(script, timing)
/** Widths on the stage, not token counts: the manual is drawn long because it is most of the request. */
const PARTS = [
  { label: "店铺手册", w: 52 },
  { label: "时间", w: 14 },
  { label: "问题", w: 16 },
]

const hitShare = hitShareOf(sequenceOf(BEST)[1])

function Row({ y, o, label, shade = 0, i = 0 }: { y: number; o: number; label: string; shade?: number; i?: number }) {
  if (o <= 0.002) return null
  let x = 12
  return (
    <>
      <T x={6} y={y} size={2.4} o={o} color={MUTED}>
        {label}
      </T>
      {PARTS.map((p, k) => {
        const at = x
        x += p.w + 1
        const green = shade > k
        return (
          <Box key={p.label} x={at + p.w / 2} y={y} w={p.w} h={7} o={o} lines={[k === 1 ? `时间 ${timeOf(0, i).slice(-5)}` : p.label]} color={green ? OK : k === 0 ? FG : HI} />
        )
      })}
    </>
  )
}

function Scenes({ t, b }: StageProps) {
  if (t > b.arrange - 0.2) return null
  const z = b.arrange - 0.6
  const second = during(t, b.done - 0.6, z)
  const shade = t > b.compare + 0.4 && t < b.cheap ? 1 : 0
  const cursor = 12 + glide(t, b.compare, 0, 53, 1.6)
  return (
    <>
      <Heads
        t={t}
        until={b.arrange}
        list={[
          [b.again, "每回答一次，请求完整发一遍"],
          [b.same, "手册次次一样"],
          [b.diff, "时间和问题次次不同"],
          [b.many, "几千几万次请求，手册原样重发"],
          [b.compute, "先处理输入，许多位置能一起算"],
          [b.done, "手册上次明明算过了"],
          [b.ask, "能不能不从头算？"],
          [b.keep, "开头算出的结果，留一阵"],
          [b.compare, "从头比较两次输入的 token"],
          [b.prefix, "开头连续相同的部分叫共同前缀"],
          [b.long, "固定内容在前，前缀就长"],
          [b.stop, "一处不同，后面就接不上", BAD],
          [b.match, "完整匹配已存的单元，才可能命中"],
          [b.why, "为什么只能是开头？"],
          [b.before, "每个位置看它和它前面的内容"],
          [b.redo, "前面变了，后面得重算", BAD],
          [b.safe, "只接着用开头没动过的部分"],
          [b.vendor, "存多久、怎么切，各家不同"],
          [b.auto, "有的默认开启，有的支持手动标记"],
          [b.cheap, "命中部分：单价低，处理快"],
          [b.tok, "仍在请求里，token 一个不少"],
          [b.win, "窗口该占多少还占多少"],
          [b.save, "手册越长、发得越勤，省得越多"],
          [b.miss, "不是一定命中，不用会清掉", BAD],
          [b.fresh, "回答仍是这次重新生成的"],
        ]}
      />
      <Row y={22} o={during(t, 0.6, z)} label="第 1 次" />
      <Row y={34} o={second} label="第 2 次" i={1} shade={shade} />
      <Svg>
        <path d={`M${cursor} 17V40`} stroke={OK} strokeWidth={0.5} opacity={during(t, b.compare, b.why - 0.3)} />
        <path d="M12 41.5H64" stroke={OK} strokeWidth={0.5} opacity={during(t, b.prefix, b.cheap)} />
        <g opacity={during(t, b.cheap, z)}>
          <path d="M12 51H54" stroke={MUTED} strokeWidth={1.5} />
          <path d={`M12 51h${42 * hitShare}`} stroke={OK} strokeWidth={1.5} />
        </g>
      </Svg>
      <T x={38} y={45} size={2.6} color={OK} o={during(t, b.prefix, z)}>
        {t > b.cheap ? "实际命中的部分按缓存价算" : "共同前缀：最多能复用到这里"}
      </T>
      <T x={33} y={48.5} size={2.1} o={during(t, b.cheap, z)}>第 2 次输入中的命中占比</T>
      <Term x={38} y={51} word="提示缓存" gloss="复用开头算过的结果" size={3.2} o={during(t, b.name, b.why - 0.4)} />
      <Box x={38} y={51} w={46} h={6} o={during(t, b.before, b.vendor - 0.3)} lines={[t > b.redo ? "前面一变，后面的结果跟着变" : "位置 → 看自己和前面"]} color={t > b.redo ? BAD : HI} />
      <Box x={78} y={51} w={34} h={6} o={during(t, b.tok, z)} lines={[t > b.miss ? "放久了会被清掉" : "请求长度没变"]} color={t > b.miss ? BAD : HI} />
    </>
  )
}

function Lab({ t, b }: StageProps) {
  if (t < b.arrange - 0.5) return null
  return (
    <>
      <Heads t={t} list={[[b.arrange, LAB_TITLE]]} />
      {PARTS.map((p, i) => (
        <Box key={p.label} x={24 + i * 26} y={23} w={22} h={8} o={during(t, b.arrange + i * 0.2 - 0.2)} title={p.label} color={HI} />
      ))}
      <Box x={27} y={39} w={34} h={10} o={during(t, b.four - 0.2)} title="每种顺序连发 4 次" lines={["盯住命中 token 数"]} />
      <Box x={73} y={39} w={34} h={10} o={during(t, b.cost - 0.2)} title="一天下来" lines={["费用差多少？"]} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Scenes {...props} />
      <Lab {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "提示缓存", audio, timing, poster: timing.beats.prefix + 1, Stage, chapters: CHAPTERS }

export default function PromptCachingFilm() {
  return <LessonFilm film={film} />
}
