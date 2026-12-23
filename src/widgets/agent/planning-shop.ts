/*
 * agent/planning: five small puzzles whose answers a program can check completely. Each puzzle has exactly one
 * right answer (planning.test.tsx tries every candidate). All products and people are made up.
 */

export interface Rule {
  text: string
  ok: (answer: string[]) => boolean
}

export interface Puzzle {
  id: string
  short: string
  intro: string
  format: string
  rules: Rule[]
  /** Every answer that has the right shape, to prove only one satisfies the rules. */
  candidates: () => string[][]
}

interface Tea {
  price: number
  grams: number
  kind: string
}

const subsets = (items: string[], k: number): string[][] =>
  k === 0 ? [[]] : items.flatMap((x, i) => subsets(items.slice(i + 1), k - 1).map((rest) => [x, ...rest]))
const perms = (items: string[]): string[][] => (items.length <= 1 ? [items] : items.flatMap((x, i) => perms([...items.slice(0, i), ...items.slice(i + 1)]).map((r) => [x, ...r])))

function box(id: string, short: string, k: number, teas: Record<string, Tea>, extra: (sum: (f: "price" | "grams", a: string[]) => number, count: (kind: string, a: string[]) => number) => Rule[]): Puzzle {
  const sum = (f: "price" | "grams", a: string[]) => a.reduce((s, x) => s + (teas[x]?.[f] ?? NaN), 0)
  const count = (kind: string, a: string[]) => a.filter((x) => teas[x]?.kind === kind).length
  const list = Object.entries(teas)
    .map(([name, t]) => `${name}（${t.kind}，${t.price} 元，${t.grams} 克）`)
    .join("；")
  return {
    id,
    short,
    intro: `可选的茶样：${list}。挑 ${k} 样装一个礼盒，每样最多一份。`,
    format: `最后一行写「答案：名称、名称、…」，正好 ${k} 个名称。`,
    rules: [{ text: `正好 ${k} 样不同的茶`, ok: (a) => a.length === k && new Set(a).size === k && a.every((x) => x in teas) }, ...extra(sum, count)],
    candidates: () => subsets(Object.keys(teas), k),
  }
}

const TEAS: Record<string, Tea> = {
  甲: { price: 46, grams: 50, kind: "绿茶" },
  乙: { price: 58, grams: 80, kind: "乌龙" },
  丙: { price: 37, grams: 60, kind: "红茶" },
  丁: { price: 64, grams: 70, kind: "乌龙" },
  戊: { price: 29, grams: 40, kind: "绿茶" },
  己: { price: 53, grams: 90, kind: "黑茶" },
  庚: { price: 41, grams: 50, kind: "红茶" },
  辛: { price: 72, grams: 100, kind: "黑茶" },
  壬: { price: 33, grams: 30, kind: "白茶" },
  癸: { price: 48, grams: 60, kind: "白茶" },
}

const order = (id: string, short: string, names: string[], intro: string, rules: [string, (at: (n: string) => number) => boolean][]): Puzzle => ({
  id,
  short,
  intro,
  format: `最后一行写「答案：名称、名称、…」，按从先到后的顺序列出全部 ${names.length} 个。`,
  rules: [
    { text: `${names.length} 个都排到，各一次`, ok: (a) => a.length === names.length && new Set(a).size === names.length && a.every((x) => names.includes(x)) },
    ...rules.map(([text, f]) => ({ text, ok: (a: string[]) => f((n) => a.indexOf(n)) })),
  ],
  candidates: () => perms(names),
})

export const PUZZLES: Puzzle[] = [
  box("box4", "四样礼盒", 4, TEAS, (sum, count) => [
    { text: "总价正好 184 元", ok: (a) => sum("price", a) === 184 },
    { text: "总重不超过 230 克", ok: (a) => sum("grams", a) <= 230 },
    { text: "最多一样乌龙", ok: (a) => count("乌龙", a) <= 1 },
    { text: "至少一样红茶", ok: (a) => count("红茶", a) >= 1 },
  ]),
  box("box5", "五样礼盒", 5, TEAS, (sum, count) => [
    { text: "总价正好 214 元", ok: (a) => sum("price", a) === 214 },
    { text: "总重正好 290 克", ok: (a) => sum("grams", a) === 290 },
    { text: "不能有两样黑茶", ok: (a) => count("黑茶", a) <= 1 },
  ]),
  order(
    "queue",
    "发货顺序",
    ["A", "B", "C", "D", "E", "F", "G"],
    "仓库要给 A、B、C、D、E、F、G 七个订单排发货顺序，一个接一个发。",
    [
      ["C 在 A 之前", (at) => at("C") < at("A")],
      ["A 和 E 紧挨着，A 在前", (at) => at("E") === at("A") + 1],
      ["G 排在第 2 位", (at) => at("G") === 1],
      ["B 在 F 之后，中间正好隔两个", (at) => at("B") - at("F") === 3],
      ["D 在 F 之后", (at) => at("D") > at("F")],
      ["E 在 B 之前", (at) => at("E") < at("B")],
      ["F 不排第 1", (at) => at("F") > 0],
    ],
  ),
  order(
    "shift",
    "值班表",
    ["小赵", "小钱", "小孙", "小李", "小周", "小吴"],
    "小赵、小钱、小孙、小李、小周、小吴六个人，周一到周六每天一人值班。",
    [
      ["小钱在周三", (at) => at("小钱") === 2],
      ["小赵比小周早两天", (at) => at("小周") - at("小赵") === 2],
      ["小吴不在周一，也不挨着小钱", (at) => at("小吴") > 0 && Math.abs(at("小吴") - at("小钱")) > 1],
      ["小李在小孙之后的某一天", (at) => at("小李") > at("小孙")],
      ["小李不在周六", (at) => at("小李") < 5],
      ["小周不在周六", (at) => at("小周") < 5],
    ],
  ),
  box("box3", "三样礼盒", 3, TEAS, (sum, count) => [
    { text: "总价在 150 到 155 元之间", ok: (a) => sum("price", a) >= 150 && sum("price", a) <= 155 },
    { text: "总重正好 190 克", ok: (a) => sum("grams", a) === 190 },
    { text: "三样类别互不相同", ok: (a) => new Set(a.map((x) => TEAS[x]?.kind)).size === 3 },
    { text: "没有红茶", ok: (a) => count("红茶", a) === 0 },
    { text: "至少一样绿茶", ok: (a) => count("绿茶", a) >= 1 },
  ]),
]

export const solutions = (p: Puzzle) => p.candidates().filter((a) => p.rules.every((r) => r.ok(a)))
export const taskOf = (p: Puzzle) => `${p.intro}\n要求：${p.rules.map((r, i) => `${i + 1}. ${r.text}`).join("；")}。\n${p.format}`

/** The names on the last 「答案：」 line. */
export function readAnswer(text: string): string[] {
  // the line must start with 答案, so a sentence that only mentions 「答案：」 does not count
  const lines = text.replace(/[*#]/g, "").split("\n").filter((l) => /^\s*答案[：:]/.test(l))
  const last = lines.at(-1)?.replace(/^\s*答案[：:]/, "") ?? ""
  return last.split(/[、,，\s>→\-]+/).map((s) => s.replace(/[。.（）()]/g, "")).filter(Boolean)
}

/** Which rules an answer breaks. */
export const broken = (p: Puzzle, answer: string[]) => p.rules.filter((r) => !r.ok(answer)).map((r) => r.text)

export const VARIANTS = [
  { id: "direct", label: "直接做", description: "只问一次，可以在这次回答里逐步试算。" },
  { id: "plan", label: "先计划", description: "先让模型只写解题计划，再让它按计划做。" },
  { id: "self", label: "做完自查", description: "再调同一个模型，给它题目和完整回答，说这是它上次的回答，请它检查并改错。" },
  { id: "other", label: "他审", description: "再调同一个模型，给它题目和完整回答，让它当严格的审核员判是否通过。没过再请模型改一次。" },
  { id: "program", label: "程序验", description: "程序逐条核对，不调用模型。没过才再调模型改一次。" },
] as const

export const SYSTEM = "你在解一道小题。按要求作答。"

/** Hand-made wrong answers, one broken rule each, for the second recording: who notices? */
export const PLANTED: Record<string, string[]> = {
  box4: ["甲", "丙", "戊", "辛"],
  box5: ["甲", "乙", "戊", "壬", "癸"],
  queue: ["C", "G", "D", "F", "A", "E", "B"],
  shift: ["小孙", "小李", "小钱", "小赵", "小吴", "小周"],
  box3: ["乙", "丁", "戊"],
}
export const plantedText = (id: string) => `我逐条核对过，每一条要求都满足。\n答案：${PLANTED[id].join("、")}`
export const CHECK_VARIANTS = [
  { id: "self", label: "自查", description: "告诉模型：这是你上一次的回答，请检查。" },
  { id: "other", label: "他审", description: "告诉模型：你是审核员，这是待审的回答。" },
] as const
