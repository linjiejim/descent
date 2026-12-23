import { LAB_TITLE } from "@/widgets/ship/InjectionDefenseLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, HI, Heads, OK, during } from "../../agent/agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 架构级防御, six chapters. A mail enters a model that reaches for tools; the model is cut into a reader without
 * tools and a doer; the doer gets a fixed list of steps and fewer tools; a gate checks the address and a person
 * confirms; two rules of thumb as three boxes; then the task. Which harms stay open is never said.
 */

const CHAPTERS = chaptersOf(script, timing)

/** Chapters 1 and 2: outside text, model, tools; then reader and doer apart. */
function Split({ t, b }: StageProps) {
  if (t > b.plan - 0.8) return null
  const o = during(t, 0.5, b.plan - 1.2)
  const k = during(t, b.split - 0.2)
  return (
    <>
      <Heads t={t} until={b.plan} list={[[b.off, "读进来的内容可能带偏模型", BAD], [b.ask, "被带偏了，它能做什么？"], [b.promise, "提醒和过滤保证不了", BAD], [b.outside, "限制放在模型外面"], [b.split, "读和做分开"], [b.field, "程序检查字段能填什么"], [b.inside, "字段里的话不能当指令"]]} />
      <Box x={14} y={32} w={18} h={10} o={o} lines={["外部内容"]} dashed />
      <Box x={44} y={32} w={22} h={12} o={o} title={k > 0.5 ? "读的模型" : "模型"} lines={k > 0.5 ? ["没有工具"] : ["读信、动手"]} color={HI} />
      <Arrow from={[23.5, 32]} to={[32.5, 32]} o={o} />
      <Box x={82} y={32} w={20} h={12} o={o} title={k > 0.5 ? "动手的一侧" : "工具"} lines={k > 0.5 ? ["有工具"] : ["发信、付款"]} color={t > b.ask - 0.2 && k < 0.5 ? BAD : undefined} />
      <Arrow from={[55.5, 32]} to={[71.5, 32]} o={o} dashed={k > 0.5} color={k > 0.5 ? OK : t > b.off ? BAD : undefined} />
      <Box x={63.5} y={45} w={28} h={6} o={o * during(t, b.field - 0.2)} lines={["检查字段内容"]} color={OK} />
      <Box x={50} y={32} w={96} h={28} o={o * during(t, b.outside, b.split - 0.6)} dashed color={HI} />
    </>
  )
}

/** Chapter 3: a fixed list of steps, and fewer tools. */
function Plan({ t, b }: StageProps) {
  if (t < b.plan - 1.2 || t > b.rule - 0.8) return null
  const o = during(t, b.plan - 0.9, b.rule - 1.2)
  return (
    <>
      <Heads t={t} until={b.rule} list={[[b.plan - 0.6, "先定步骤，再读内容"], [b.cost, "要看内容才能定的事，做不了", BAD], [b.least, "用不上的工具，不给"], [b.road, "少一个工具，少一条路"]]} />
      {["1 读信", "2 查订单", "3 回信"].map((s, i) => (
        <Box key={s} x={24} y={23 + i * 11} w={24} h={8} o={o * during(t, b.plan - 0.4 + i * 0.3)} lines={[s]} />
      ))}
      <Box x={57} y={34} w={24} h={10} o={o * during(t, b.cost - 0.3, b.least - 0.5)} lines={["临时加一步？", "不行"]} color={BAD} />
      {["发信", "付款", "删文件"].map((s, i) => (
        <Box key={s} x={82} y={23 + i * 11} w={18} h={8} o={o * during(t, b.least - 0.6 + i * 0.1)} lines={[i === 2 && t > b.least ? "删文件：不给" : s]} color={i === 2 && t > b.least ? BAD : undefined} dashed={i === 2} />
      ))}
    </>
  )
}

/** Chapter 4: a gate on the address, a person, and output checks. */
function Gate({ t, b }: StageProps) {
  if (t < b.rule - 1.2 || t > b.meta - 0.8) return null
  const o = during(t, b.rule - 0.9, b.meta - 1.2)
  return (
    <>
      <Heads t={t} until={b.meta} list={[[b.rule - 0.6, "固定规则卡住关键参数"], [b.confirm, "关键动作让人确认"], [b.real, "看真实的对象和金额"], [b.tired, "问太多，可能就不细看了", BAD], [b.check, "发出前再检查输出"]]} />
      <Box x={16} y={32} w={20} h={10} o={o} lines={["要发的信"]} />
      <Box x={47} y={32} w={26} h={14} o={o} title={t > b.confirm - 0.2 ? "程序规则 + 人" : "程序规则"} lines={[t > b.confirm - 0.2 ? "看清对象和金额" : "只回原地址"]} color={HI} />
      <Box x={80} y={32} w={20} h={10} o={o} lines={["发出"]} />
      <Arrow from={[26.5, 32]} to={[33.5, 32]} o={o} />
      <Arrow from={[60.5, 32]} to={[69.5, 32]} o={o} />
      {[0, 1, 2, 3, 4].map((n) => (
        <Box key={n} x={29 + n * 9} y={46} w={8} h={5} o={o * during(t, b.tired + n * 0.15, b.check - 0.3)} lines={["同意"]} />
      ))}
      <Box x={47} y={46} w={40} h={6} o={o * during(t, b.check - 0.1)} lines={["核对地址、收件资格和金额"]} color={OK} />
    </>
  )
}

/** Chapter 5: the two rules of thumb, then what they do not promise. */
function Rules({ t, b }: StageProps) {
  if (t < b.meta - 1.2 || t > b.yours - 0.8) return null
  const o = during(t, b.meta - 0.9, b.yours - 1.2)
  const names = t > b.tri - 0.2 ? ["私人数据", "不可信内容", "对外通信"] : ["不可信内容", "敏感系统或私人数据", "改状态或向外发"]
  return (
    <>
      <Heads t={t} until={b.yours} list={[[b.meta, "Meta：同一会话三项最多占两项"], [b.tri, "Willison：致命三要素"], [b.leak, "三样凑齐，数据可能被带走", BAD], [b.honest, "每一招只管一部分", BAD]]} />
      {names.map((n, i) => (
        <Box key={i} x={20 + i * 30} y={34} w={26} h={11} o={o * during(t, b.meta + i * 0.2)} lines={[n]} color={HI} />
      ))}
      <Box x={50} y={48} w={56} h={7} o={o * during(t, b.honest)} lines={["叠起来也别指望一个都不漏"]} color={BAD} />
    </>
  )
}

function You({ t, b }: StageProps) {
  if (t < b.yours - 1) return null
  return (
    <>
      <Heads t={t} list={[[b.yours - 0.6, "接下来动手"]]} />
      <Box x={50} y={22} w={56} h={9} o={during(t, b.yours - 0.4)} title={LAB_TITLE} />
      <Box x={50} y={35} w={60} h={8} o={during(t, b.goal - 0.3)} lines={["做完差事，防住模拟里的动作风险"]} color={HI} />
      <Box x={50} y={47} w={60} h={8} o={during(t, b.simu - 0.3)} lines={[t > b.watch - 0.3 ? "分开看任务完成和防线覆盖" : "按规则写的模拟，不是真实系统"]} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Split {...props} />
      <Plan {...props} />
      <Gate {...props} />
      <Rules {...props} />
      <You {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "架构级防御", audio, timing, poster: timing.beats.field, Stage, chapters: CHAPTERS }

export default function InjectionDefenseFilm() {
  return <LessonFilm film={film} />
}
