import { LAB_TITLE } from "@/widgets/context/WindowLab"
import { SIZE } from "@/widgets/context/window-core"
import { QUESTION } from "@/widgets/context/window-shop"
import { trace } from "@/lab/colors"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, glide, type LessonFilmDef, type StageProps } from "../../kit"
import { BAD, Box, FG, HI, Heads, MUTED, during } from "../../agent/agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 上下文窗口, four chapters. One thing carries the film: the blocks of one request, stacked in a column.
 * No recorded reply is shown: what happens after the first round is dropped is for the prediction and the lab.
 *
 * 1 一次请求里有什么  the question alone → the other blocks arrive above it one by one → bracket 这次的输入
 * 2 窗口有上限      the column moves left, turns into one horizontal bar under a limit line → reply takes room
 * 3 装不下          the bar grows past the line → 报错 / 删旧 → who decides
 * 4 动手            the lab's title and the goal
 */

const CHAPTERS = chaptersOf(script, timing)
const sum = SIZE.rounds.reduce((a, b) => a + b, 0)
const docs = Object.values(SIZE.docs).reduce((a, b) => a + b, 0)
/** The blocks as sent, top to bottom, with the measured sizes. */
export const BLOCKS = [
  { key: "sys", label: "系统提示", n: SIZE.system, color: trace.data },
  { key: "tool", label: "工具定义", n: SIZE.tools, color: trace.second },
  { key: "hist", label: "历史对话", n: sum, color: trace.third },
  { key: "doc", label: "资料", n: docs, color: trace.fourth },
  { key: "ask", label: "这次的问题", n: SIZE.question, color: trace.weights },
] as const

function One({ t, b }: StageProps) {
  if (t > b.cap + 0.2) return null
  const out = 1 - during(t, b.cap - 0.3)
  return (
    <>
      <Heads
        t={t}
        until={b.cap}
        list={[
          [b.ask, "顾客只问了一句"],
          [b.more, "发给模型的远不止这一句"],
          [b.idle, "工具没用上，定义也占地方"],
          [b.grow, "带着历史：聊得越久，输入越长"],
          [b.all, "这些合起来才是这次的输入"],
          [b.only, "没放进这次输入的，这次用不上", BAD],
          [b.store, "有的接口替你存对话，要用仍得放进输入"],
          [b.screen, "界面上翻得到的，模型未必看得到"],
        ]}
      />
      {BLOCKS.map((x, i) => {
        const at = x.key === "ask" ? 0.6 : b[x.key]
        const o = during(t, at - 0.15) * out
        const y = 20 + i * 6.6
        return (
          <Box key={x.key} x={50} y={y + (1 - during(t, at - 0.15, Infinity, 0.6)) * 2} w={56} h={5.6} o={o} color={t > b.all && t < b.only ? HI : x.color} lines={[x.key === "ask" ? QUESTION : `${x.label}　${x.n} token`]} size={2.4} />
        )
      })}
      <Term x={11} y={32} word="系统提示" gloss="程序给模型的总说明" size={3} o={during(t, b.sys, b.only - 0.4)} />
      <Term x={89} y={32} word="工具定义" gloss="名字、说明、参数" size={3} o={during(t, b.tool, b.only - 0.4)} />
    </>
  )
}

/** The request as one bar: the limit line, then the reply's room. */
function Two({ t, b }: StageProps) {
  if (t < b.cap - 0.5 || t > b.play) return null
  const o = during(t, b.cap - 0.3, b.play - 0.6)
  const total = BLOCKS.reduce((s, x) => s + x.n, 0)
  const LIMIT_X = 80
  const unit = (62 / total) * (1 + 0.28 * glide(t, b.q - 0.2, 0, 1, 1))
  const reply = 9 * during(t, b.out, b.q - 0.2) + 6 * during(t, b.full, b.q - 0.2)
  let x = 8
  const dropped = t > b.drop
  return (
    <>
      <Heads
        t={t}
        until={b.play}
        list={[
          [b.cap, "这份输入不能无限长"],
          [b.win, "上下文窗口决定总长度上限"],
          [b.share, "占得多的，可能不是你打的话"],
          [b.out, "回答也算在窗口里"],
          [b.full, "塞得太满，回答没地方写", BAD],
          [b.save, "要给回答留出地方"],
          [b.q, "装不下时会怎样？"],
          [b.err, "有的接口直接报错", BAD],
          [b.drop, "有的程序删旧对话或做摘要"],
          [b.who, "丢哪一块，写程序的人定"],
          [b.early, "开头交代的事，在最早几轮里"],
          [b.risk, "丢掉的要紧话，这次看不到", BAD],
          [b.check, "回答不对劲，先查模型实际收到什么"],
        ]}
      />
      <Svg>
        {BLOCKS.map((blk) => {
          const w = blk.n * unit * (blk.key === "hist" && dropped ? 1 - 0.7 * glide(t, b.drop, 0, 1, 0.8) : 1)
          const at = x
          x += w
          return <rect key={blk.key} x={at} y={25} width={Math.max(0, w - 0.3)} height={8} fill={blk.color} opacity={o * (t > b.err && t < b.drop ? 0.35 : 0.85)} />
        })}
        <rect x={x} y={25} width={reply} height={8} fill="none" stroke={FG} strokeWidth={0.3} strokeDasharray="0.9 0.7" opacity={o * during(t, b.out, b.q - 0.2)} />
        <path d={`M${LIMIT_X} 20V39`} stroke={t > b.full ? BAD : FG} strokeWidth={0.5} opacity={o * during(t, b.win)} />
      </Svg>
      <T x={LIMIT_X} y={17.5} size={2.6} o={o * during(t, b.win)}>
        窗口上限
      </T>
      <Term x={33} y={45} word="上下文窗口" gloss="输入和回答的总上限" size={3.4} o={during(t, b.win, b.full - 0.4)} />
      <T x={66} y={45} size={2.8} color={MUTED} o={during(t, b.tk, b.full - 0.4)}>
        按 token 数，不按字数
      </T>
      <Box x={50} y={46} w={40} h={6} o={during(t, b.cut, b.q - 0.3)} lines={["回答可能断在半句"]} color={BAD} />
      <Box x={30} y={46} w={32} h={6} o={during(t, b.err, b.who - 0.4)} lines={["报错：这次没有回答"]} color={BAD} />
      <Box x={70} y={46} w={32} h={6} o={during(t, b.drop, b.who - 0.4)} lines={[t > b.sum ? "删旧，或缩成摘要" : "删掉旧对话"]} color={HI} />
      <Box x={50} y={46} w={44} h={6} o={during(t, b.who, b.play - 0.7)} lines={[t > b.risk ? "比如第一句里说的忌口" : "这条规则写在程序里"]} color={t > b.risk ? BAD : HI} />
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.play - 0.5) return null
  return (
    <>
      <Heads t={t} list={[[b.play, LAB_TITLE]]} />
      <Box x={27} y={28} w={36} h={12} o={during(t, b.play)} title="往请求里放东西" lines={["看每一块占多少 token"]} />
      <Box x={73} y={28} w={36} h={12} o={during(t, b.keep - 0.3)} title="小上限下的目标" lines={["留住顾客的忌口"]} color={HI} />
      <Box x={73} y={44} w={36} h={7} o={during(t, b.lim - 0.2)} lines={["加上回答预留，别超"]} color={HI} />
      <Box x={27} y={44} w={36} h={7} o={during(t, b.two - 0.2)} lines={["再对两份真实记录"]} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <One {...props} />
      <Two {...props} />
      <Three {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "上下文窗口", audio, timing, poster: timing.beats.all + 1, Stage, chapters: CHAPTERS }

export default function WindowFilm() {
  return <LessonFilm film={film} />
}
