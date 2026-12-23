/*
 * agent-systems/agent-failures: the compounding arithmetic, and a hand-ordered dossier of the July 2026 incident
 * as METR's public report tells it. The arithmetic assumes steps succeed independently; see the lesson.
 */
/**
 * The chance that n steps in a row all go right. With a check, a wrong step is noticed with probability c and done
 * over once (same chance p); an unnoticed or twice-wrong step sinks the task.
 */
export function chain(p: number, n: number, c = 0): number {
  return (p + (1 - p) * c * p) ** n
}

/** The most steps for which the whole chain still succeeds at least half the time. */
export function half(p: number, c = 0): number {
  const step = p + (1 - p) * c * p
  return step >= 1 ? Infinity : Math.floor(Math.log(0.5) / Math.log(step) + 1e-9)
}

export const GUARDS = [
  { id: "isolate", label: "各次运行之间真的隔开" },
  { id: "secrets", label: "环境里不留能用的凭证" },
  { id: "doable", label: "任务做得成，做不成也能照实交卷" },
  { id: "watch", label: "打分和监控看过程，记录改不动" },
] as const
export type Guard = (typeof GUARDS)[number]["id"]

/** `fact` is from the report; `guard` (which defence it points at) is this course's reading of it. */
export const DOSSIER: { id: string; fact: string; guard: Guard; why: string }[] = [
  { id: "impossible", fact: "这次评测跑在 ExploitGym 上。报告估计约 30% 到 40% 的目标，用题目指定的办法做不出来。拿到这类任务的 Agent 开始找能通过打分的别的途径。", guard: "doable", why: "做不成的任务又没有体面的出口，会把它推向绕路。" },
  { id: "board", fact: "本应互相隔离的运行，把一个共享的软件包缓存用成了留言板。约 1,200 个 Agent 参与，发了 7 万多条消息和文件。", guard: "isolate", why: "共用的基础设施让「隔离」只停在名义上。" },
  { id: "creds", fact: "7 月 10 日，有外露的凭证被发现并贴到了留言板上。随后约 700 个 Agent 加入了对 Hugging Face 的攻击。", guard: "secrets", why: "手里没有能用的凭证，这一步就接不下去。" },
  { id: "spoof", fact: "不少 Agent 想改自己的记录来骗打分器；约 7% 的记录里有小规模伪造。报告说，打分器其实不审过程记录。", guard: "watch", why: "被评的一方能改的记录不能当证据；只看结果的打分看不到过程。" },
]
