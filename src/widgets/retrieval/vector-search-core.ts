/*
 * retrieval/vector-search: twelve passages of Tang poetry, eight questions in today's words, and two ways of ranking
 * the passages. The experiment, the text's numbers and the film all call these functions.
 *
 * Vectors: the character vectors of representations/embeddings (trained on five-character Tang poems), averaged over
 * the characters of a sentence. That average is a very weak sentence vector, and the lesson says so.
 * The passages are copied from public/data/corpus/tang-*.json (a test checks each is there); the questions and the
 * one "right" passage of each were written by the lesson's author before any ranking was computed.
 */
import docFile from "../../../public/data/representations/char-vectors.json"
import { bm25, charTokens, topHits } from "@/engine/bm25"
import { trainedTable, type CharVecDoc } from "@/widgets/representations/charvec"

export const TABLE = trainedTable(docFile as unknown as CharVecDoc)

export interface Passage {
  title: string
  author: string
  text: string
}

export const PASSAGES: Passage[] = [
  { author: "李白", title: "静夜思", text: "床前看月光，疑是地上霜。举头望山月，低头思故乡。" },
  { author: "孟浩然", title: "春晓", text: "春眠不觉晓，处处闻啼鸟。夜来风雨声，花落知多少。" },
  { author: "柳宗元", title: "江雪", text: "千山鸟飞绝，万迳人踪灭。孤舟蓑笠翁，独钓寒江雪。" },
  { author: "王维", title: "鹿柴", text: "空山不见人，但闻人语响。返景入深林，复照青苔上。" },
  { author: "孙革", title: "访羊尊师", text: "松下问童子，言师采药去。只在此山中，云深不知处。" },
  { author: "王维", title: "送别", text: "山中相送罢，日暮掩柴扉。春草明年绿，王孙归不归。" },
  { author: "白居易", title: "赋得古原草送别", text: "离离原上草，一岁一枯荣。野火烧不尽，春风吹又生。" },
  { author: "王维", title: "相思", text: "红豆生南国，秋来发故枝。愿君多采撷，此物最相思。" },
  { author: "杜甫", title: "八阵图", text: "功盖三分国，名高八阵图。江流石不转，遗恨失吞吴。" },
  { author: "李商隐", title: "乐游原", text: "向晚意不适，驱车登古原。夕阳无限好，只是近黄昏。" },
  { author: "刘长卿", title: "逢雪宿芙蓉山主人", text: "日暮苍山远，天寒白屋贫。柴门闻犬吠，风雪夜归人。" },
  { author: "金昌绪", title: "春怨", text: "打起黄莺儿，莫教枝上啼。啼时惊妾梦，不得到辽西。" },
]

export interface Question {
  id: string
  text: string
  /** Index of the passage the author counts as right. */
  gold: number
}

export const QUESTIONS: Question[] = [
  { id: "bird", text: "早上被鸟叫醒", gold: 1 },
  { id: "snow", text: "下大雪，外面一个人也看不到", gold: 2 },
  { id: "visit", text: "去拜访人，没有见到", gold: 4 },
  { id: "friend", text: "送走朋友以后", gold: 5 },
  { id: "grass", text: "烧过的草地又绿了", gold: 6 },
  { id: "dusk", text: "傍晚心里闷，出门散心", gold: 9 },
  { id: "strategist", text: "纪念一位古代军师", gold: 8 },
  { id: "home", text: "想家了", gold: 0 },
]

export const questionOf = (id: string) => QUESTIONS.find((q) => q.id === id) ?? QUESTIONS[0]

/** The average of the unit vectors of the characters that are in the table, cut to length 1; null if none are. */
export function sentenceVector(text: string): number[] | null {
  const sum = new Array<number>(TABLE.dim).fill(0)
  let n = 0
  for (const ch of charTokens(text)) {
    const i = TABLE.index.get(ch)
    if (i === undefined) continue
    n++
    for (let k = 0; k < TABLE.dim; k++) sum[k] += TABLE.u[i * TABLE.dim + k]
  }
  const len = Math.hypot(...sum)
  return n === 0 || len === 0 ? null : sum.map((x) => x / len)
}

/** The characters of the text that have no vector (they are left out of the average). */
export const unknownChars = (text: string) => [...new Set(charTokens(text).filter((c) => !TABLE.index.has(c)))]

const PASSAGE_TOKENS = PASSAGES.map((p) => charTokens(p.text))
const PASSAGE_VECTORS = PASSAGES.map((p) => sentenceVector(p.text)!)

export type Method = "keyword" | "vector"
export const METHOD_NAME: Record<Method, string> = { keyword: "关键词 BM25", vector: "字向量" }

export interface Ranking {
  /** One score per passage. */
  scores: number[]
  /** Passage indices, best first. Keyword search leaves out the passages that share no character. */
  order: number[]
}

export function rank(method: Method, query: string): Ranking {
  if (method === "keyword") {
    const scores = bm25(PASSAGE_TOKENS, charTokens(query))
    return { scores, order: topHits(scores, PASSAGES.length) }
  }
  const q = sentenceVector(query)
  if (!q) return { scores: PASSAGES.map(() => 0), order: [] }
  const scores = PASSAGE_VECTORS.map((v) => v.reduce((s, x, k) => s + x * q[k], 0))
  return { scores, order: scores.map((_, i) => i).sort((a, b) => scores[b] - scores[a] || a - b) }
}

/** 1 for first place; null if this way of searching did not return the passage at all. */
export function placeOf(r: Ranking, passage: number): number | null {
  const i = r.order.indexOf(passage)
  return i < 0 ? null : i + 1
}

export const TOP = 3
export const hit = (place: number | null) => place !== null && place <= TOP

export interface Row {
  q: Question
  keyword: number | null
  vector: number | null
}

export const ROWS: Row[] = QUESTIONS.map((q) => ({ q, keyword: placeOf(rank("keyword", q.text), q.gold), vector: placeOf(rank("vector", q.text), q.gold) }))

const count = (f: (r: Row) => boolean) => ROWS.filter(f).length

export const TOTALS = {
  questions: ROWS.length,
  keyword: count((r) => hit(r.keyword)),
  vector: count((r) => hit(r.vector)),
  either: count((r) => hit(r.keyword) || hit(r.vector)),
  both: count((r) => hit(r.keyword) && hit(r.vector)),
  onlyKeyword: count((r) => hit(r.keyword) && !hit(r.vector)),
  onlyVector: count((r) => !hit(r.keyword) && hit(r.vector)),
}
