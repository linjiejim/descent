import { LAB_TITLE } from "@/widgets/agent/ToolDesignLab"
import { DATA, parameterLabel, toolsOf } from "@/widgets/agent/tool-design-shop"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Term, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, FG, HI, Heads, MUTED, during } from "../agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 工具设计, four chapters. One thing carries the film: the tool list (清单) on the left that the model reads.
 * The tool names and descriptions are the ones sent in the recordings (tool-design-shop.ts). No result of any
 * recorded run is shown: which tool it picked and what it cost are for the lab.
 *
 * 1 挑工具靠读清单  question → the list of three vague tools → 名字/说明/参数 → 占输入
 * 2 名字和说明      the vague list stays; ？ over it → the clear list appears beside it → 像给新同事交代 → 清单变长
 * 3 返回值          a long returned row vs a short one, both flowing into 对话 → 每轮重发 → 别删过头
 * 4 动手            the lab's title and the two things to watch
 */

const { long, short } = DATA.order
const CHAPTERS = chaptersOf(script, timing)
const pickTools = (style: "vague" | "clear") => toolsOf(style).filter((tool) => ["check_record", "search", "lookup", "get_refund_status", "find_orders_by_phone", "get_stock"].includes(tool.name))
export const VAGUE = pickTools("vague")
export const CLEAR = pickTools("clear")

/** A long description on two lines, broken at a comma when there is one near the middle. */
const twoLines = (s: string) => {
  if (s.length <= 18) return [s]
  const comma = s.indexOf("、")
  const cut = comma > 8 && comma < 24 ? comma + 1 : Math.ceil(s.length / 2)
  return [s.slice(0, cut), s.slice(cut)]
}

function One({ t, b }: StageProps) {
  if (t > b.back - 0.2) return null
  const list = during(t, b.list - 0.2, b.back - 0.8)
  const clear = during(t, b.what - 0.4, b.back - 0.8)
  const x = t < b.what - 0.4 ? 50 : 26
  return (
    <>
      <Heads
        t={t}
        until={b.back}
        list={[
          [b.ask, "问题：这罐茶还有多少库存？"],
          [b.how, "模型凭什么挑工具？"],
          [b.vague, "一份含糊的清单"],
          [b.q, "库存该用哪个？很难说", BAD],
          [b.what, "改清楚：查什么、不查什么、怎么填"],
          [b.newhire, "像给新同事交代那样写"],
          [b.longer, "代价：清单变长，每次发都多读"],
        ]}
      />
      {VAGUE.map((tool, i) => (
        <Box
          key={tool.name}
          x={x}
          y={19 + i * 12.25}
          w={38}
          h={12}
          o={list}
          title={tool.name}
          lines={[tool.description, parameterLabel(tool)]}
          size={2.1}
          color={t > b.q && t < b.what - 0.4 ? BAD : t > b.nm && t < b.text ? HI : MUTED}
        />
      ))}
      <Term x={17} y={25} word="清单" gloss="发给模型的工具定义" size={3.6} o={during(t, b.sheet, b.vague - 0.4)} />
      <Term x={83} y={20} word="名字" gloss="叫什么" size={3.2} o={during(t, b.nm, b.vague - 0.4)} />
      <Term x={83} y={30} word="说明" gloss="做什么用" size={3.2} o={during(t, b.ds, b.vague - 0.4)} />
      <Term x={83} y={40} word="参数" gloss="要填什么" size={3.2} o={during(t, b.pm, b.vague - 0.4)} />
      <Box x={50} y={53} w={40} h={6} o={during(t, b.text, b.vague - 0.4)} lines={["问题和清单都占输入"]} color={HI} />
      {CLEAR.map((tool, i) => (
        <Box key={tool.name} x={72} y={19 + i * 12.25} w={50} h={12} o={clear} title={tool.name} lines={[...twoLines(tool.description.split("。")[0]), parameterLabel(tool)]} size={1.9} color={t > b.longer ? HI : FG} />
      ))}
    </>
  )
}

function Two({ t, b }: StageProps) {
  if (t < b.ret - 0.6 || t > b.play) return null
  const o = during(t, b.row - 0.3, b.play - 0.7)
  return (
    <>
      <Heads
        t={t}
        until={b.play}
        list={[
          [b.ret, "工具交回来的东西"],
          [b.row, "原样交回一整行数据库记录"],
          [b.stay2, "这里保留完整对话，每轮都重发"],
          [b.few, "只交回人会看的几项"],
          [b.over, "删过头：缺了数就答不出", BAD],
        ]}
      />
      <Box x={25} y={28} w={40} h={24} o={o} dashed title="整条记录" lines={[`uuid: ${String(long.uuid).slice(0, 9)}…`, `updated_at: ${String(long.updated_at).slice(0, 10)}…`, `checksum: ${String(long.checksum).slice(0, 11)}…`, `amt_pay_fen: ${long.amt_pay_fen}`]} mono />
      <Box x={75} y={28} w={40} h={24} o={during(t, b.few - 0.3, b.play - 0.7)} dashed title="只给要紧的" lines={[`订单：${short.order_id}`, `实付：${short.paid} 元`]} color={HI} />
      <Arrow from={[25, 41]} to={[40, 47]} o={during(t, b.stay2 - 0.2, b.play - 0.7)} dashed />
      <Arrow from={[75, 41]} to={[60, 47]} o={during(t, b.few, b.play - 0.7)} dashed />
      <Box x={50} y={50} w={34} h={6} o={during(t, b.stay2 - 0.3, b.play - 0.7)} lines={[t > b.resend ? "这里每轮重发整段对话" : "对话"]} color={FG} />
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.play - 0.6) return null
  return (
    <>
      <Heads t={t} list={[[b.play, LAB_TITLE]]} />
      <Box x={27} y={24} w={34} h={11} o={during(t, b.only - 0.2)} title="只看清单" lines={["像模型那样挑一个"]} />
      <Box x={73} y={24} w={34} h={11} o={during(t, b.swap - 0.2)} title="换清单、换返回值" lines={["再和记录对照"]} />
      <Box x={27} y={43} w={34} h={9} o={during(t, b.first - 0.2)} lines={["第一次挑对没有？"]} color={HI} />
      <Box x={73} y={43} w={34} h={9} o={during(t, b.total - 0.2)} lines={["输入 token 一共多少？"]} color={HI} />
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

export const film: LessonFilmDef = { title: "工具设计", audio, timing, poster: timing.beats.what + 1, Stage, chapters: CHAPTERS }

export default function ToolDesignFilm() {
  return <LessonFilm film={film} />
}
