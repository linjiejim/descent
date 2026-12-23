/*
 * Data and pure logic of the lesson 分词: the game's rounds, the lab's presets and the numbers the text and film
 * quote (tokenization.test.tsx recomputes every one of them from the BPE in @/engine).
 */
import { BYTE_VOCAB, BpeTrainer, greedyMerges, mergeChunks, splitChunks, tokenCount, type GreedyStep, type Symbols } from "@/engine"
import { EXTRA_REPEATS, EXTRA_TEXT } from "./tokenization-corpus"

// ── the game ─────────────────────────────────────────────────────────────────

export interface Round {
  /** Where the lines come from, shown under the corpus. */
  from: string
  lines: string[]
  /** Merges allowed. */
  k: number
}

export const ROUNDS: Round[] = [
  {
    from: "《全唐诗》里刘长卿、张籍、韦应物的诗句",
    lines: ["惆怅江南北，青山欲暮时。", "出门两相顾，青山路逶迤。", "惆怅青山路，烟霞老此人。", "高阁犹相望，青山欲暮时。"],
    k: 6,
  },
  {
    from: "本课按英文绕口令改写的两句话",
    lines: ["peter picked a pepper.", " a pepper picked by peter is pickled."],
    k: 6,
  },
  {
    from: "《全唐诗》里韦应物、王维、李白的诗句",
    lines: ["明从何处去，暗从何处来。", "君自故乡来，应知故乡事。", "不知明镜里，何处得秋霜。", "深林人不知，明月来相照。"],
    k: 4,
  },
  {
    from: "本课自己写的两句话",
    lines: ["low and slow, the slower snow.", " the lowest snow is the slowest."],
    k: 6,
  },
]

/** A line as symbol chunks: one symbol per character, merges never cross a chunk. */
export const lineChunks = (line: string): Symbols[] => splitChunks(line).map((c) => Array.from(c))

export const roundChunks = (r: Round): Symbols[] => r.lines.flatMap(lineChunks)

/** What BPE does with the round's budget. */
export const bpeSteps = (r: Round): GreedyStep[] => greedyMerges(roundChunks(r), r.k)

export function applyMerges(r: Round, merges: readonly { a: string; b: string }[]): number {
  let chunks = roundChunks(r)
  for (const m of merges) chunks = mergeChunks(chunks, m.a, m.b)
  return tokenCount(chunks)
}

/** A merge order for round 2 that beats BPE by one token: the greedy choice is not the best one there. */
export const BETTER_ROUND = 1
export const BETTER_MERGES = [
  { a: "e", b: "r" },
  { a: " ", b: "p" },
  { a: " p", b: "i" },
  { a: " pi", b: "c" },
  { a: " pic", b: "k" },
  { a: "e", b: "d" },
]

export const show = (s: string) => s.replace(/ /g, "␣").replace(/\n/g, "↵")

// ── the lab ──────────────────────────────────────────────────────────────────

export type Corpus = "poems" | "mixed"
export const CORPUS_LABEL: Record<Corpus, string> = { poems: "只用唐诗", mixed: "唐诗 + 英文和代码" }
export const POEMS_URL = "/data/corpus/tang-wujue.json"
export const MAX_MERGES = 2000
export const DEFAULT_TEXT = "床前看月光，疑是地上霜。"
export const MAX_INPUT = 200

export const PRESETS = [
  { id: "poem", label: "诗句", text: DEFAULT_TEXT },
  { id: "english", label: "英文", text: "The newest model reads a strawberry story." },
  { id: "strawberry", label: "strawberry", text: "strawberry" },
  { id: "number", label: "数字", text: "12345 + 67890 = 80235" },
  { id: "code", label: "代码", text: "for (let i = 0; i < 10; i++) { count = count + 1 }" },
  { id: "typo", label: "错别字", text: "receive recieve" },
  { id: "rare", label: "生僻字", text: "靁龘" },
] as const

export function corpusText(corpus: Corpus, poems: readonly (readonly string[])[]): string {
  const tang = poems.map((p) => p[2]).join("\n")
  return corpus === "poems" ? tang : `${tang}\n${EXTRA_TEXT.repeat(EXTRA_REPEATS)}`
}

export const newTrainer = (corpus: Corpus, poems: readonly (readonly string[])[]) => new BpeTrainer(corpusText(corpus, poems))

/** Numbers quoted in the lesson text and film; the tests recompute each. */
export const FACTS = {
  vocabStart: BYTE_VOCAB,
  vocabFull: BYTE_VOCAB + MAX_MERGES,
  poemTokens: { at0: 36, at2000: 11 },
  strawberryPoems: 10,
  strawberryMixed: 3,
  receive: 4,
  recieve: 7,
} as const

// ── what the film shows (tokenization.test.tsx recomputes these) ─────────────
export const FILM_DATA = {
  /** DEFAULT_TEXT cut by the poems tokenizer with 2000 merges. */
  line: [
    { id: 1044, text: "床" },
    { id: 490, text: "前" },
    { id: 453, text: "看" },
    { id: 319, text: "月" },
    { id: 588, text: "光" },
    { id: 259, text: "，" },
    { id: 1947, text: "疑是" },
    { id: 538, text: "地" },
    { id: 332, text: "上" },
    { id: 614, text: "霜" },
    { id: 258, text: "。" },
  ],
  chuang: { id: 1044, bytes: ["E5", "BA", "8A"] },
  rare: { text: "龘", pieces: ["E9 BE", "98"] },
  /** The film's toy corpora for learning merges; `cut` is how each cuts the new word. */
  toyA: { words: ["hop", "hope", "hoping"], cut: ["hop", "p", "e", "r"] },
  toyB: { words: ["paper", "super", "pepper"], cut: ["h", "o", "p", "per"] },
  newWord: "hopper",
  /** 8302080 + 3529456 and its sum, cut in threes from the left, and grouped from the right. */
  addition: {
    l2r: [["830", "208", "0"], ["352", "945", "6"], ["118", "315", "36"]],
    r2l: [["8", "302", "080"], ["3", "529", "456"], ["11", "831", "536"]],
  },
}
