import { LAB_TITLE } from "@/widgets/agent/PermissionsLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, HI, Heads, during } from "../agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 权限与隔离, five chapters. An agent box with arrows reaching out; a fence drawn around it (files, network) and three
 * things not to hold at once; a gate that asks a person; a key held by a proxy. No setting of the lab's answer is
 * listed together and none of the lab's counts appears.
 */

const CHAPTERS = chaptersOf(script, timing)

function Reach({ t, b }: StageProps) {
  if (t > b.bname - 0.3) return null
  const o = during(t, b.act - 1, b.bname - 0.7)
  return (
    <>
      <Heads t={t} until={b.bname} list={[[b.act, "模型提出调用，程序执行"], [b.err, "会看错认错，也可能被带偏", BAD], [b.far, "出错时，它够得着什么？"], [b.broad, "权越宽，出错波及越广", BAD], [b.talk, "只在提示里嘱咐：挡不住", BAD], [b.outside, "限制放在模型外面"], [b.gates, "三道：沙箱、审批、凭证"]]} />
      <Box x={50} y={33} w={20} h={10} o={o} title="Agent" />
      {[["文件", 16, 24], ["钱", 84, 24], ["网络", 16, 44], ["邮件", 84, 44]].map(([n, x, y], i) => (
        <Box key={n} x={x as number} y={y as number} w={14} h={6} o={o * during(t, b.act + i * 0.15)} lines={[n as string]} dashed />
      ))}
      {[[39, 30, 24, 25], [61, 30, 76, 25], [39, 36, 24, 43], [61, 36, 76, 43]].map(([x1, y1, x2, y2], i) => (
        <Arrow key={i} from={[x1, y1]} to={[x2, y2]} o={o * during(t, b.far)} color={t > b.err ? BAD : undefined} />
      ))}
      <Box x={50} y={33} w={34} h={18} o={o * during(t, b.outside)} color={HI} dashed />
    </>
  )
}

function Sandbox({ t, b }: StageProps) {
  if (t < b.bname - 0.8 || t > b.three - 0.5) return null
  const o = during(t, b.bname - 0.4, b.three - 1)
  return (
    <>
      <Heads t={t} until={b.three} list={[[b.bname, "沙箱：划出能碰的范围"], [b.folder, "文件：只给用得上的文件夹"], [b.list, "网络：只放行名单里的地址"], [b.short, "名单要短：名单里照样收得到"], [b.miss, "缺一头，另一头容易被绕过", BAD]]} />
      <Box x={50} y={34} w={76} h={30} o={o} dashed color={HI} />
      <Box x={50} y={34} w={18} h={9} o={o} title="Agent" />
      <Box x={26} y={34} w={20} h={11} o={o * during(t, b.folder - 0.2)} title="文件" lines={["任务文件夹"]} />
      <Box x={74} y={34} w={20} h={11} o={o * during(t, b.list - 0.2)} title="网络" lines={["名单里的地址"]} />
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.three - 0.9 || t > b.aname - 0.3) return null
  const o = during(t, b.three - 0.5, b.aname - 0.8)
  return (
    <>
      <Heads t={t} until={b.aname} list={[[b.three, "Meta 建议，同一会话三项最多占两项"], [b.guard, "三样都要：得有人或别的检查把关", BAD]]} />
      <Box x={20} y={32} w={24} h={12} o={o * during(t, b.three)} lines={[t > b.a - 0.2 ? "读不可信内容" : "第一样"]} color={t > b.a - 0.2 ? HI : undefined} />
      <Box x={50} y={32} w={24} h={12} o={o * during(t, b.three + 0.2)} lines={t > b.b - 0.2 ? ["接触敏感系统", "或私人数据"] : ["第二样"]} color={t > b.b - 0.2 ? HI : undefined} />
      <Box x={80} y={32} w={24} h={12} o={o * during(t, b.three + 0.4)} lines={[t > b.c - 0.6 ? "改状态或向外发" : "第三样"]} color={t > b.c - 0.6 ? HI : undefined} />
      <Box x={50} y={47} w={36} h={7} o={o * during(t, b.guard)} lines={["人，或别的可靠检查"]} />
    </>
  )
}

function Ask({ t, b }: StageProps) {
  if (t < b.aname - 0.8 || t > b.cname - 0.3) return null
  const o = during(t, b.aname - 0.4, b.cname - 0.8)
  return (
    <>
      <Heads t={t} until={b.cname} list={[[b.aname, "审批：先问过人"], [b.yes, "一家的数据：提示大多被点同意"], [b.blur, "问得太多，就不细看了", BAD], [b.hardundo, "把提问留给难撤回的动作"], [b.ro, "只读的事，少问几次"]]} />
      <Box x={18} y={32} w={18} h={9} o={o} title="Agent" />
      <Box x={50} y={32} w={22} h={12} o={o} title="审批" lines={["同意？"]} color={HI} />
      <Box x={82} y={32} w={18} h={9} o={o} title="动作" />
      <Arrow from={[27.5, 32]} to={[38.5, 32]} o={o} />
      <Arrow from={[61.5, 32]} to={[72.5, 32]} o={o} />
      {[0, 1, 2, 3, 4].map((n) => (
        <Box key={n} x={32 + n * 9} y={46} w={8} h={5} o={o * during(t, b.yes + n * 0.15, b.hardundo - 0.3)} lines={["同意"]} />
      ))}
      <Box x={50} y={46} w={40} h={6} o={o * during(t, b.hardundo)} lines={["付款、发信：问"]} />
    </>
  )
}

function Key({ t, b }: StageProps) {
  if (t < b.cname - 0.8 || t > b.yours - 0.3) return null
  const o = during(t, b.cname - 0.4, b.yours - 0.8)
  return (
    <>
      <Heads t={t} until={b.yours} list={[[b.cname, "凭证：它用什么身份办事"], [b.pkeep, "代理保管密钥，经过时才加上"], [b.nokey, "办得成事，拿不到密钥"], [b.small, "凭证本身也只给够用的权限"], [b.cost, "收得太紧，活也干不完", BAD]]} />
      <Box x={18} y={33} w={18} h={10} o={o} title="Agent" lines={[t > b.nokey ? "没有密钥" : "请求"]} />
      <Box x={50} y={33} w={22} h={13} o={o * during(t, b.pkeep - 0.3)} title="代理" lines={["密钥在这里"]} color={HI} />
      <Box x={82} y={33} w={18} h={10} o={o} title="服务" />
      <Arrow from={[27.5, 33]} to={[38.5, 33]} o={o * during(t, b.pkeep)} />
      <Arrow from={[61.5, 33]} to={[72.5, 33]} o={o * during(t, b.pkeep + 0.4)} />
    </>
  )
}

function You({ t, b }: StageProps) {
  if (t < b.yours - 0.7) return null
  return (
    <>
      <Heads t={t} list={[[b.yours, "接下来动手"]]} />
      <Box x={50} y={21} w={56} h={9} o={during(t, b.yours)} title={LAB_TITLE} lines={t > b.simu ? ["模拟中每次审批都同意"] : []} />
      <Box x={50} y={34} w={56} h={7} o={during(t, b.four - 0.2)} lines={[t > b.stuck ? "哪件卡住了？卡在哪一步？" : "放它跑四件差事"]} />
      <Box x={50} y={47} w={60} h={7} o={during(t, b.both2 - 0.4)} lines={["做完了吗？出错时够得着什么？"]} color={HI} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Reach {...props} />
      <Sandbox {...props} />
      <Three {...props} />
      <Ask {...props} />
      <Key {...props} />
      <You {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "权限与隔离", audio, timing, poster: timing.beats.c, Stage, chapters: CHAPTERS }

export default function PermissionsFilm() {
  return <LessonFilm film={film} />
}
