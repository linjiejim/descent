import { rng } from "../../engine/rng.ts"
import type { Corpus, PlayModel } from "../start/play-model.ts"

/*
 * Everything the lesson pretraining/next-token computes, in one place: the guessing game, the six kinds of blank
 * and what the small 唐诗 GPT (public/data/start/tang-wujue-gpt.bin) scores on each. The page, the numbers script
 * (scripts/data/pretraining/next-token-numbers.ts), the film and the tests all call these functions.
 */

/** The split scripts/data/start/train-play.ts made: poems shuffled with seed 1, the last 366 never trained on. */
export const SPLIT_SEED = 1
export const HELD_OUT = 366

export function split(count: number): { train: number[]; held: number[] } {
  const order = rng(SPLIT_SEED).shuffle(Array.from({ length: count }, (_, i) => i))
  return { train: order.slice(0, -HELD_OUT), held: order.slice(-HELD_OUT) }
}

/** A quatrain has 24 characters: four lines of five, each followed by a comma or full stop. */
export const POEM_CHARS = 24
export const isMark = (ch: string): boolean => ch === "，" || ch === "。"

/** Counts over the training poems only, each read as newline + poem + newline. */
export interface TrainCounts {
  tokens: number
  uni: Map<string, number>
  /** how often the pair "ab" stands side by side */
  pair: Map<string, number>
  /** how often a character is followed by anything */
  lead: Map<string, number>
  /** Han characters, most frequent first (ties: by code point) */
  ranked: string[]
  rank: Map<string, number>
}

const inc = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1)

export function trainCounts(corpus: Corpus): TrainCounts {
  const uni = new Map<string, number>()
  const pair = new Map<string, number>()
  const lead = new Map<string, number>()
  let tokens = 0
  for (const i of split(corpus.poems.length).train) {
    const text = ["\n", ...Array.from(corpus.poems[i][2]), "\n"]
    for (let k = 1; k < text.length; k++) {
      tokens++
      inc(uni, text[k])
      inc(pair, text[k - 1] + text[k])
      inc(lead, text[k - 1])
    }
  }
  const ranked = [...uni.keys()].filter((ch) => ch !== "\n" && !isMark(ch)).sort((a, b) => uni.get(b)! - uni.get(a)! || (a < b ? -1 : 1))
  return { tokens, uni, pair, lead, ranked, rank: new Map(ranked.map((ch, i) => [ch, i])) }
}

/* ---------- six kinds of blank ---------- */

export type Kind = "mark" | "rhyme" | "pair" | "fixed" | "first" | "other"

/** Small closed groups of characters for the pair rule. */
export const GROUPS = ["一二三四五六七八九十百千万两双孤独", "东西南北中上下内外前后", "红白青黄绿碧翠朱丹紫苍黑玄素", "春夏秋冬朝暮晨夕夜晓昼", "天地山水江河风月云雨日花鸟"]

/** A pair counts as a fixed collocation when the training poems have it this often, and this large a share of the time. */
export const FIXED_MIN = 10
export const FIXED_SHARE = 0.1

export interface KindInfo {
  kind: Kind
  name: string
  /** how the program decides it, as the page says it */
  rule: string
  /** what a guesser would have to know */
  needs: string
}

/** In the order the rules are tried: a blank belongs to the first one that fits. */
export const KINDS: KindInfo[] = [
  { kind: "mark", name: "标点", rule: "正确答案是逗号或句号", needs: "格式：一行几个字，该停在哪" },
  { kind: "rhyme", name: "第四句末字", rule: "第四行的第五个字", needs: "韵脚：要和第二句末字押韵，还要接得上意思" },
  { kind: "pair", name: "上下句同类字", rule: "第二、四行里，和上一行同一个位置的字同属一类（数字、方位、颜色、时令、景物），又不是同一个字", needs: "对仗：回头看上一句同一个位置" },
  { kind: "fixed", name: "固定搭配", rule: `不在句首，训练诗里「前一个字 + 它」出现 ${FIXED_MIN} 次以上，且占前一个字后面的 ${FIXED_SHARE * 100}% 以上`, needs: "搭配：哪两个字常连着" },
  { kind: "first", name: "句首", rule: "每行的第一个字，已经算进「上下句同类字」的除外", needs: "起头：全诗第一个字只能靠常见的开头猜，后几行还能看上一句" },
  { kind: "other", name: "其他字", rule: "上面几类之外的字", needs: "内容：这首诗在写什么" },
]

/** The kind of the character at position k of a quatrain (0 to 23). */
export function kindOf(chars: readonly string[], k: number, counts: TrainCounts): Kind {
  const ch = chars[k]
  if (isMark(ch)) return "mark"
  if (k === 22) return "rhyme"
  const line = Math.floor(k / 6)
  if (line === 1 || line === 3) {
    const above = chars[k - 6]
    if (above !== ch && GROUPS.some((g) => g.includes(ch) && g.includes(above))) return "pair"
  }
  if (k % 6 === 0) return "first"
  const prev = chars[k - 1]
  const n = counts.pair.get(prev + ch) ?? 0
  if (n >= FIXED_MIN && n / counts.lead.get(prev)! >= FIXED_SHARE) return "fixed"
  return "other"
}

/* ---------- the model on every position of the held-out poems ---------- */

/** The share of the guess that is spread evenly before scoring, so that no guess ever costs infinitely much. */
export const FLOOR = 0.01

export interface KindScore {
  n: number
  /** mean −log2 of the model's probability for the true character, over the whole vocabulary */
  bits: number
  /** the same for a guesser who only knows how often each character appears in training (with FLOOR spread over the vocabulary) */
  freqBits: number
  /** share of blanks where the model's most likely character is the true one */
  top1: number
}

export interface Example {
  /** the whole poem */
  text: string
  k: number
  /** probability of the true character */
  p: number
  top: [string, number][]
}

export interface Evaluation {
  poems: number
  vocab: number
  all: KindScore
  kinds: Record<Kind, KindScore>
  /** the first EXAMPLES blanks of each kind, in held-out order */
  examples: Record<Kind, Example[]>
}

export const EXAMPLES = 12

export function evaluate(play: PlayModel, corpusPoems: Corpus["poems"]): Evaluation {
  const counts = trainCounts({ count: corpusPoems.length, poems: corpusPoems })
  const V = play.tok.vocabSize
  const { held } = split(corpusPoems.length)
  const empty = (): KindScore => ({ n: 0, bits: 0, freqBits: 0, top1: 0 })
  const all = empty()
  const kinds = Object.fromEntries(KINDS.map((k) => [k.kind, empty()])) as Record<Kind, KindScore>
  const examples = Object.fromEntries(KINDS.map((k) => [k.kind, [] as Example[]])) as Record<Kind, Example[]>
  for (const i of held) {
    const chars = Array.from(corpusPoems[i][2])
    const ids = [play.nl, ...play.tok.encode(corpusPoems[i][2])]
    // one forward pass scores all 24 blanks: position k sees only the characters before blank k
    const logits = play.model.forward(ids.slice(0, POEM_CHARS), 1, POEM_CHARS).logits.data
    for (let k = 0; k < POEM_CHARS; k++) {
      const row = logits.subarray(k * V, (k + 1) * V)
      let max = -Infinity
      let best = 0
      for (let v = 0; v < V; v++) if (row[v] > max) [max, best] = [row[v], v]
      let z = 0
      for (let v = 0; v < V; v++) z += Math.exp(row[v] - max)
      const truth = ids[k + 1]
      const logP = row[truth] - max - Math.log(z)
      const kind = kindOf(chars, k, counts)
      const freq = ((counts.uni.get(chars[k]) ?? 0) / counts.tokens) * (1 - FLOOR) + FLOOR / V
      for (const s of [all, kinds[kind]]) {
        s.n++
        s.bits -= logP / Math.LN2
        s.freqBits -= Math.log2(freq)
        if (best === truth) s.top1++
      }
      if (examples[kind].length < EXAMPLES) {
        const probs = Array.from(row, (x) => Math.exp(x - max) / z)
        const top = probs
          .map((p, v) => [p, v] as const)
          .sort((a, b) => b[0] - a[0] || a[1] - b[1])
          .slice(0, 3)
          .map(([p, v]) => [play.tok.chars[v], p] as [string, number])
        examples[kind].push({ text: corpusPoems[i][2], k, p: Math.exp(logP), top })
      }
    }
  }
  for (const s of [all, ...Object.values(kinds)]) {
    s.bits /= s.n
    s.freqBits /= s.n
    s.top1 /= s.n
  }
  return { poems: held.length, vocab: V, all, kinds, examples }
}

/* ---------- the game ---------- */

/** The blanks of one round: end of line 1, inside line 2, end of line 2, inside line 4, end of line 4. */
export const ASKED = [4, 7, 10, 19, 22]
export const CHOICES = 6
/** A round only uses poems whose asked characters are all among this many most frequent ones. */
export const COMMON = 600
/**
 * The choices all come from one block of this many characters in the frequency ranking. The blocks are fixed, cut
 * without looking at the answer: six characters from around the true one would give it away (it has to be near the middle).
 */
export const BLOCK = 50

/** Order the rounds come in. */
export const GAME_SEED = 3

/** Held-out poems a round can use, in the order the rounds come in. */
export function gamePoems(poems: Corpus["poems"], counts: TrainCounts): number[] {
  const usable = split(poems.length).held.filter((i) => {
    const chars = Array.from(poems[i][2])
    return ASKED.every((k) => (counts.rank.get(chars[k]) ?? Infinity) < COMMON)
  })
  return rng(GAME_SEED).shuffle(usable)
}

/** The six choices for one blank: the true character and five about as common, shuffled; the same every time. */
export function choices(poems: Corpus["poems"], counts: TrainCounts, poem: number, k: number): string[] {
  const truth = Array.from(poems[poem][2])[k]
  const r = counts.rank.get(truth)!
  const lo = Math.floor(r / BLOCK) * BLOCK
  const pool = counts.ranked.slice(lo, lo + BLOCK).filter((ch) => ch !== truth)
  const random = rng(poem * 100 + k)
  const wrong = random.shuffle([...pool]).slice(0, CHOICES - 1)
  return random.shuffle([truth, ...wrong])
}

/** Shares (any non-negative numbers) as probabilities; nothing placed anywhere means all six alike. */
export function fromShares(shares: readonly number[]): number[] {
  const total = shares.reduce((a, b) => a + b, 0)
  return shares.map((s) => (total > 0 ? s / total : 1 / shares.length))
}

/** The model's probabilities for the choices, scaled up so the six add to 1: what it says knowing the answer is one of them. */
export function modelGuess(play: PlayModel, poem: string, k: number, options: readonly string[]): number[] {
  const ids = [play.nl, ...play.tok.encode(Array.from(poem).slice(0, k).join(""))]
  const probs = play.model.nextTokenProbs(ids)
  return fromShares(options.map((ch) => probs[play.tok.encode(ch)[0]]))
}

/** Bits a guess over the choices costs when `truth` is the right one. Never infinite: FLOOR is spread evenly first. */
export function guessBits(guess: readonly number[], truth: number): number {
  return -Math.log2(guess[truth] * (1 - FLOOR) + FLOOR / guess.length)
}
export const UNIFORM_BITS = Math.log2(CHOICES)
export const WORST_BITS = -Math.log2(FLOOR / CHOICES)

/* ---------- the same opening, different next characters ---------- */

export interface Continuations {
  opening: string
  poems: number
  next: [string, number][]
  /** the lowest average loss, in bits, anyone who sees only the opening can reach on these poems */
  floorBits: number
}

export function continuations(poems: Corpus["poems"], opening: string): Continuations {
  const counts = new Map<string, number>()
  let n = 0
  for (const i of split(poems.length).train) {
    if (!poems[i][2].startsWith(opening)) continue
    n++
    inc(counts, poems[i][2][opening.length])
  }
  const next = [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
  return { opening, poems: n, next, floorBits: -next.reduce((s, [, c]) => s + (c / n) * Math.log2(c / n), 0) }
}
