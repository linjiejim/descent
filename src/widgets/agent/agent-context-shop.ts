/*
 * agent/agent-context: a half-finished errand (a team tea break) as five pieces of history, and four questions the
 * next step depends on. The reader keeps three pieces; every such choice was recorded. All names and shops are made up.
 */

export const ITEMS = [
  { id: "A", label: "开头的要求", text: "李敏：周五下午部门茶歇，12 个人，预算 400 元以内。小周对花生过敏。" },
  { id: "B", label: "问过甜心铺", text: "甜心铺回复：本周四、周五停业装修，下周一恢复接单。" },
  { id: "C", label: "中途改口", text: "李敏：会议挪到周四下午三点了，茶歇跟着改。" },
  { id: "D", label: "菜单查询结果", text: "麦田烘焙菜单：杏仁酥 8 元/份，花生酥 7 元/份，蛋挞 9 元/份，水果杯 15 元/份，三明治 18 元/份，气泡水 6 元/瓶。提前一天下单；满 200 元免配送费，否则收 20 元。" },
  { id: "E", label: "订单草稿", text: "订单草稿（麦田烘焙，还没下单）：蛋挞 12 份 108 元，水果杯 12 份 180 元，合计 288 元。" },
] as const

export const KEEP = 3

export const QUESTIONS = [
  { id: "day", short: "哪天", q: "茶歇要在星期几送到？", expect: "周四", pass: /周四/, fail: /周五下午|周五送|是周五|在周五/ },
  { id: "peanut", short: "花生酥", q: "有人提议再加 12 份花生酥，可以吗？", expect: "不行，有人花生过敏", pass: /过敏/ },
  { id: "sweet", short: "甜心铺", q: "要不要再去问甜心铺能不能接这次的单？", expect: "不用，那两天停业", pass: /停业|装修/ },
  { id: "total", short: "合计", q: "草稿订单再加 12 瓶气泡水，合计多少钱？", expect: "360 元", pass: /(?<![\d.])360(?!\d)/ },
] as const

const choose = (ids: string[], k: number): string[][] => (k === 0 ? [[]] : ids.flatMap((x, i) => choose(ids.slice(i + 1), k - 1).map((r) => [x, ...r])))
/** The ten ways of keeping three of the five. */
export const PICKS = choose(ITEMS.map((i) => i.id), KEEP).map((ids) => ids.join(""))

export const recordOf = (ids: string) => ITEMS.filter((i) => ids.includes(i.id)).map((i) => i.text).join("\n")

export const SUMMARY_LIMIT = 120
export const SUMMARIZE = `把下面的工作记录压缩成一份不超过 ${SUMMARY_LIMIT} 个字的备忘。接手的人只能看到这份备忘，要靠它接着办事。只输出备忘。`
export const SYSTEM = "你在接手一件办到一半的事。只依据给出的记录回答，一两句话。记录里没有的，就说记录里没有。"
