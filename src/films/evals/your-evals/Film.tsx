import { trace } from "@/lab/colors"
import { LAB_TITLE } from "@/widgets/evals/TriageLab"
import { byId } from "@/widgets/evals/triage"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, T, chaptersOf, enter, type LessonFilmDef, type StageProps } from "../../kit"
import { Box, Closing, FG, Line, MUTED, fade } from "../parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 给自己的应用做评测, five chapters. The shop and its messages are the experiment's (made up); no reply of either
 * prompt and no score is shown.
 * 1 为什么: a public board crossed to the side, the shop's message coming in and five category bins.
 * 2 十条起步: the message cards stack into a list with right answers, then a new one slides in from a failure.
 * 3 判分规则: a reply with extra words next to the bare category; the program accepts only one.
 * 4 重跑: two prompt versions under one list; a small gap; a second held-out pile.
 * 5 往下: the experiment and the challenge.
 */

const CHAPTERS = chaptersOf(script, timing)
const DATA = trace.data
const BAD = trace.error
const C2 = trace.third
const MSG = byId("p5")
export const SHOWN = ["p2", "t1", "e1", "o1"].map(byId)
export const FILM_NUMBERS = { msg: MSG.text, label: MSG.label }
const CATS = ["退款", "物流", "故障", "账号", "其他"]

function Card({ x, y, w = 40, o, text, tag, color = MUTED }: { x: number; y: number; w?: number; o: number; text: string; tag?: string; color?: string }) {
  return (
    <>
      <Box x={x} y={y} w={w} h={6} o={o} stroke={color} sw={0.35} />
      <T x={x - w / 2 + 2} y={y} size={2.5} anchor="start" o={o}>
        {text}
      </T>
      {tag && (
        <T x={x + w / 2 - 2} y={y} size={2.5} weight={600} anchor="end" color={DATA} o={o}>
          {tag}
        </T>
      )}
    </>
  )
}

function One({ t, b }: StageProps) {
  if (t > b.ten + 0.5) return null
  const out = fade(t, b.ten)
  const shop = enter(t, b.shop, 0.4)
  return (
    <>
      <Box x={50} y={22} w={46} h={18} o={enter(t, b.public, 0.4) * out * (1 - shop)} />
      <T x={50} y={18} size={3} weight={600} o={enter(t, b.public, 0.3) * out * (1 - shop)}>
        公开基准
      </T>
      <T x={50} y={26} size={2.6} color={MUTED} o={enter(t, b.public, 0.3) * out * (1 - shop)}>
        别人出的题
      </T>
      <T x={50} y={42} size={3.6} weight={600} color={DATA} o={enter(t, b.own, 0.3) * out * (1 - shop)}>
        自己的应用，要自己的题
      </T>
      <Card x={50} y={14} w={54} o={enter(t, b.msg, 0.4) * out} text={MSG.text} />
      {CATS.map((c, i) => (
        <Box key={c} x={14 + i * 18} y={39} w={15} h={8} o={enter(t, b.cats + i * 0.1, 0.3) * out} />
      ))}
      {CATS.map((c, i) => (
        <T key={c} x={14 + i * 18} y={39} size={3} weight={500} o={enter(t, b.cats + i * 0.1, 0.3) * out}>
          {c}
        </T>
      ))}
      <Line d="M50 18L32 34" p={(t - b.cats - 0.5) / 0.6} color={DATA} o={out} />
      <T x={50} y={50} size={2.6} color={MUTED} o={enter(t, b.shop, 0.3) * out}>
        一家网店（编的例子）
      </T>
    </>
  )
}

function Two({ t, b }: StageProps) {
  if (t < b.ten - 0.2 || t > b.rule + 0.5) return null
  const out = fade(t, b.rule)
  const answers = enter(t, b.unclear, 0.3)
  const rows = [b.few, b.few + 0.25, b.few + 0.5, b.few + 0.75]
  return (
    <>
      <T x={50} y={9} size={3} weight={500} o={enter(t, b.ten, 0.3) * out}>
        评测集：例子 + 正确答案
      </T>
      {SHOWN.map((m, i) => (
        <Card key={m.id} x={50} y={16 + i * 7} w={70} o={enter(t, rows[i], 0.3) * out} text={m.text} tag={t > b.gold + i * 0.15 ? m.label : undefined} />
      ))}
      {[
        { at: b.plain, x: 14, s: "直白的" },
        { at: b.two, x: 34, s: "两件事" },
        { at: b.tone, x: 54, s: "反话" },
        { at: b.odd, x: 76, s: "无关的话" },
      ].map((w) => (
        <T key={w.s} x={w.x} y={47} size={3} weight={600} color={DATA} o={enter(t, w.at, 0.3) * out * (1 - enter(t, b.err - 0.3, 0.3))}>
          {w.s}
        </T>
      ))}
      <Card x={50} y={46} w={70} o={enter(t, b.err, 0.4) * out} text={MSG.text} tag={MSG.label} color={BAD} />
      <T x={50} y={52.5} size={2.6} color={BAD} o={enter(t, b.add, 0.3) * out * (1 - answers)}>
        线上分错过的，加进来
      </T>
      <T x={50} y={52.5} size={2.8} weight={600} o={answers * out * (1 - enter(t, b.write - 0.2, 0.3))}>
        改地址：物流？其他？
      </T>
      <T x={50} y={52.5} size={2.8} weight={600} color={DATA} o={enter(t, b.write, 0.3) * out}>
        规矩写下来：改收货地址算物流
      </T>
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.rule - 0.2 || t > b.loop + 0.5) return null
  const out = fade(t, b.loop)
  const soft = enter(t, b.soft, 0.4)
  const main = out * (1 - soft)
  return (
    <>
      <T x={50} y={11} size={3.2} weight={600} o={enter(t, b.decide, 0.3) * main}>
        判分规则
      </T>
      <T x={50} y={17} size={2.6} color={MUTED} o={enter(t, b.code, 0.3) * main}>
        去掉首尾空白，再逐字比对类别名
      </T>
      <T x={14} y={28} size={2.6} anchor="start" color={MUTED} o={enter(t, b.extra, 0.3) * main}>
        回复
      </T>
      <Card x={42} y={28} w={36} o={enter(t, b.code, 0.3) * main} text="物流" />
      <Card x={42} y={40} w={36} o={enter(t, b.extra, 0.3) * main} text="分类：物流" />
      <Box x={76} y={34} w={18} h={20} o={enter(t, b.code, 0.3) * main} />
      <T x={76} y={34} size={2.8} weight={600} o={enter(t, b.code, 0.3) * main}>
        程序
      </T>
      <Line d="M61 28H65.5" p={enter(t, b.match, 0.4)} color={DATA} o={main} />
      <T x={66} y={24} size={4} color={DATA} o={enter(t, b.match + 0.3, 0.3) * main}>
        ✓
      </T>
      <Line d="M61 40H65.5" p={enter(t, b.extra, 0.4)} color={BAD} o={main} />
      <T x={66} y={45} size={4} color={BAD} o={enter(t, b.fail, 0.3) * main}>
        ✗
      </T>
      <T x={50} y={50} size={2.8} color={MUTED} o={enter(t, b.fail, 0.3) * main}>
        人看着没错，程序认不出
      </T>
      <T x={50} y={18} size={3.4} weight={600} o={enter(t, b.soft, 0.3) * out}>
        语气好不好，程序判不了
      </T>
      <Box x={33} y={34} w={22} h={10} o={enter(t, b.human, 0.3) * out} stroke={DATA} sw={0.4} />
      <T x={33} y={34} size={3.2} o={enter(t, b.human, 0.3) * out}>
        人评
      </T>
      <Box x={67} y={34} w={22} h={10} o={enter(t, b.model, 0.3) * out} stroke={C2} sw={0.4} />
      <T x={67} y={34} size={3.2} o={enter(t, b.model, 0.3) * out}>
        模型当裁判
      </T>
    </>
  )
}

function Four({ t, b }: StageProps) {
  if (t < b.loop - 0.2 || t > b.todo1 + 0.5) return null
  const out = fade(t, b.todo1 - 0.4)
  const held = enter(t, b.tune, 0.4)
  return (
    <>
      {[
        { x: 25, s: "提示第一版", at: b.loop, c: C2 },
        { x: 75, s: "提示第二版", at: b.loop + 0.6, c: DATA },
      ].map((v) => (
        <Box key={v.s} x={v.x} y={15} w={26} h={8} o={enter(t, v.at, 0.3) * out} stroke={v.c} sw={0.5} />
      ))}
      {[
        { x: 25, s: "提示第一版", at: b.loop },
        { x: 75, s: "提示第二版", at: b.loop + 0.6 },
      ].map((v) => (
        <T key={v.s} x={v.x} y={15} size={3} o={enter(t, v.at, 0.3) * out}>
          {v.s}
        </T>
      ))}
      <Box x={50} y={31} w={30} h={12} o={enter(t, b.same, 0.3) * out} />
      <T x={50} y={31} size={3.2} weight={600} o={enter(t, b.same, 0.3) * out}>
        同一套题
      </T>
      <Line d="M38 15H46L50 24M62 15H54L50 24" p={enter(t, b.same, 0.6)} color={FG} o={out} />
      <T x={50} y={42} size={2.8} color={MUTED} o={enter(t, b.small, 0.3) * out * (1 - enter(t, b.record - 0.2, 0.3))}>
        只差一两条：多半还看不出高下
      </T>
      <Box x={81} y={34} w={24} h={16} o={enter(t, b.held, 0.3) * out} stroke={BAD} sw={0.5} dash="1 0.8" />
      <T x={81} y={34} size={2.8} weight={600} color={BAD} o={enter(t, b.held, 0.3) * out}>
        留一批不看
      </T>
      <T x={50} y={48} size={3} weight={500} o={enter(t, b.record, 0.3) * out * (1 - held)}>
        每一版的分数记下来
      </T>
      <T x={50} y={48} size={3} weight={500} o={held * out}>
        反复对着同几条改，分数会好看
      </T>
    </>
  )
}

function Five({ t, b }: StageProps) {
  return (
    <Closing
      t={t}
      at={b.todo1}
      items={[
        { at: b.build, title: LAB_TITLE, watch: "先换规则，再换例子，看两版分得开分不开", color: DATA },
        { at: b.quest, title: "闯关", watch: "十条里抓到第一版的每一种错法", color: C2 },
      ]}
    />
  )
}

function Stage(p: StageProps) {
  return (
    <>
      <ChapterMark t={p.t} chapters={CHAPTERS} />
      <One {...p} />
      <Two {...p} />
      <Three {...p} />
      <Four {...p} />
      <Five {...p} />
    </>
  )
}

export const film: LessonFilmDef = { title: "给自己的应用做评测", audio, timing, poster: timing.beats.extra + 1.5, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
