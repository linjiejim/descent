/*
 * context/context-rot: a made-up warehouse log at three lengths, five generated logs per length. The lines that matter are
 * the same at every length; distractors and target positions vary. The recording script sends them, the lab shows
 * excerpts and the recorded answers.
 */
import { rng } from "../../engine/rng.ts"

export type Task = "find" | "sum"
export type Size = "short" | "medium" | "long"

export const SIZES: { id: Size; label: string; lines: number }[] = [
  { id: "short", label: "短", lines: 50 },
  { id: "medium", label: "中", lines: 500 },
  { id: "long", label: "长", lines: 2500 },
]
export const SEEDS = [1, 2, 3, 4, 5]

/** The one sentence the first question needs. */
export const KEY_LINE = "仓库后门的备用钥匙放在三号货架顶层的蓝色铁盒里。"
/** The five lines the second question needs: 6 − 2 + 5 − 3 + 1 = 7. */
export const EVENTS = ["张敏借走了 6 个托盘。", "张敏归还了 2 个托盘。", "张敏借走了 5 个托盘。", "张敏归还了 3 个托盘。", "张敏借走了 1 个托盘。"]

export const TASKS: { id: Task; label: string; question: string; gold: string }[] = [
  { id: "find", label: "找一句话", question: "仓库后门的备用钥匙放在哪里？只回答位置。", gold: "三号货架顶层的蓝色铁盒" },
  { id: "sum", label: "找五条再加减", question: "按这份记录，张敏现在还有几个托盘没归还？只回答一个数字。", gold: "7" },
]

const PEOPLE = ["李强", "王芳", "刘洋", "陈静", "张敏华", "张明", "赵磊", "周婷", "吴刚", "郑丽"]
const THINGS = ["托盘", "周转箱", "手推车", "防潮垫"]
const NOTES = [
  "叉车电量已检查。",
  "东侧卷帘门今天开合正常。",
  "二号货架贴了新标签。",
  "下午到了一车纸箱，已清点入库。",
  "地面湿滑处已放置提示牌。",
  "打包台补充了胶带和气泡膜。",
  "夜班交接时灯已全部关闭。",
  "灭火器压力表读数正常。",
]

/** The log of one (size, seed): filler and other people's borrowing, with the needed lines spread through it. */
export function logOf(size: Size, seed: number, task: Task) {
  const n = SIZES.find((s) => s.id === size)!.lines
  const r = rng(seed * 1000 + n)
  const needed = task === "find" ? [KEY_LINE] : EVENTS
  const other = () =>
    r.next() < 0.5 ? NOTES[r.int(NOTES.length)] : `${PEOPLE[r.int(PEOPLE.length)]}${r.next() < 0.6 ? "借走" : "归还"}了 ${1 + r.int(8)} 个${THINGS[r.int(THINGS.length)]}。`
  const lines = Array.from({ length: n - needed.length }, other)
  // one needed line in each of equal stretches of the log, so they are spread out in every log
  const stretch = Math.floor(lines.length / needed.length)
  for (let k = needed.length - 1; k >= 0; k--) lines.splice(k * stretch + r.int(stretch), 0, needed[k])
  return lines.map((l, i) => `${i + 1}. ${l}`).join("\n")
}

export const SYSTEM = "下面是一份仓库记录和一个问题。只根据记录回答。"
export const messageOf = (size: Size, seed: number, task: Task) => `仓库记录：\n${logOf(size, seed, task)}\n\n问题：${TASKS.find((t) => t.id === task)!.question}`
export const idOf = (task: Task, size: Size, seed: number) => `${task}-${size}-${seed}`
