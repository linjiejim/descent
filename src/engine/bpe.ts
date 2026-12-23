/**
 * Byte pair encoding (BPE), the tokenizer the lesson 分词 runs in the browser.
 *
 * Two pieces:
 *  - a small generic BPE over symbol strings (pairStats / mergeChunk), used by the "play the tokenizer" game,
 *    where the symbols are characters;
 *  - BpeTrainer, byte-level like GPT-2: the vocabulary starts as the 256 byte values and each merge adds one
 *    token (id 256 + k). Encoding replays the first k merges in the order they were learned.
 *
 * Text is first cut into chunks (words, numbers, punctuation, spaces) by GPT-2's pattern; merges never cross a
 * chunk border (openai/gpt-2 src/encoder.py, self.pat).
 */

/** GPT-2's pre-split: a word or number keeps the space before it. */
const CHUNK = /'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu

export function splitChunks(text: string): string[] {
  return text.match(CHUNK) ?? []
}

// ── generic BPE over symbols (the game) ──────────────────────────────────────

/** A chunk as the list of symbols it is currently made of. */
export type Symbols = string[]

export interface PairStat {
  a: string
  b: string
  /** How many times the pair could be replaced, counted left to right without overlap. */
  count: number
}

const SEP = "\u0000"
export const pairKey = (a: string, b: string) => a + SEP + b

/** Every adjacent pair inside the chunks with its count, in order of first appearance. */
export function pairStats(chunks: readonly Symbols[]): PairStat[] {
  const stats = new Map<string, PairStat>()
  const lastEnd = new Map<string, number>()
  let pos = 0
  for (const chunk of chunks) {
    for (let i = 0; i + 1 < chunk.length; i++) {
      const key = pairKey(chunk[i], chunk[i + 1])
      let s = stats.get(key)
      if (!s) stats.set(key, (s = { a: chunk[i], b: chunk[i + 1], count: 0 }))
      const at = pos + i
      if ((lastEnd.get(key) ?? -1) < at) {
        s.count++
        lastEnd.set(key, at + 1)
      }
    }
    pos += chunk.length + 1
  }
  return [...stats.values()]
}

/** Replace every `a b` in the chunk by `ab`, left to right. */
export function mergeChunk(chunk: Symbols, a: string, b: string): Symbols {
  const out: Symbols = []
  for (let i = 0; i < chunk.length; i++) {
    if (i + 1 < chunk.length && chunk[i] === a && chunk[i + 1] === b) {
      out.push(a + b)
      i++
    } else out.push(chunk[i])
  }
  return out
}

export const mergeChunks = (chunks: readonly Symbols[], a: string, b: string): Symbols[] => chunks.map((c) => mergeChunk(c, a, b))

export const tokenCount = (chunks: readonly Symbols[]) => chunks.reduce((n, c) => n + c.length, 0)

/** The pair BPE merges next: the most frequent; on a tie, the one that appears first. Null when nothing repeats at all. */
export function bestPair(chunks: readonly Symbols[]): PairStat | null {
  let best: PairStat | null = null
  for (const s of pairStats(chunks)) if (!best || s.count > best.count) best = s
  return best
}

export interface GreedyStep extends PairStat {
  /** Tokens left after this merge. */
  left: number
}

/** `k` rounds of BPE on the chunks. */
export function greedyMerges(chunks: readonly Symbols[], k: number): GreedyStep[] {
  let cur: readonly Symbols[] = chunks
  const steps: GreedyStep[] = []
  for (let i = 0; i < k; i++) {
    const best = bestPair(cur)
    if (!best) break
    cur = mergeChunks(cur, best.a, best.b)
    steps.push({ ...best, left: tokenCount(cur) })
  }
  return steps
}

// ── byte-level BPE (the lab) ─────────────────────────────────────────────────

export const BYTE_VOCAB = 256

export interface Merge {
  left: number
  right: number
  /** Occurrences of the pair in the training text when it was chosen. */
  count: number
}

const encoder = new TextEncoder()
export const utf8 = (s: string): number[] => Array.from(encoder.encode(s))

const BASE = 1 << 20
const keyOf = (a: number, b: number) => a * BASE + b

function mergeIds(ids: number[], a: number, b: number, id: number): number[] {
  const out: number[] = []
  for (let i = 0; i < ids.length; i++) {
    if (i + 1 < ids.length && ids[i] === a && ids[i + 1] === b) {
      out.push(id)
      i++
    } else out.push(ids[i])
  }
  return out
}

/**
 * Learns merges from a text, a few at a time (`step`), so a page can train in slices without freezing.
 * Identical chunks are counted once and weighted; a merge only revisits the chunks that hold its pair.
 * Ties go to the pair with the smaller ids, so the same text always gives the same vocabulary.
 */
export class BpeTrainer {
  readonly merges: Merge[] = []
  private readonly words: number[][] = []
  private readonly freq: number[] = []
  private readonly counts = new Map<number, number>()
  private readonly where = new Map<number, Set<number>>()

  constructor(text: string) {
    const uniq = new Map<string, number>()
    for (const c of splitChunks(text)) uniq.set(c, (uniq.get(c) ?? 0) + 1)
    for (const [chunk, n] of uniq) {
      this.words.push(utf8(chunk))
      this.freq.push(n)
      this.count(this.words.length - 1, 1)
    }
  }

  private count(w: number, sign: 1 | -1) {
    const ids = this.words[w]
    const f = sign * this.freq[w]
    for (let i = 0; i + 1 < ids.length; i++) {
      const k = keyOf(ids[i], ids[i + 1])
      const n = (this.counts.get(k) ?? 0) + f
      if (n <= 0) this.counts.delete(k)
      else this.counts.set(k, n)
      if (sign === 1) {
        let set = this.where.get(k)
        if (!set) this.where.set(k, (set = new Set()))
        set.add(w)
      }
    }
  }

  /** Learn up to `n` more merges. Returns false once no pair occurs twice. */
  step(n = 1): boolean {
    for (let s = 0; s < n; s++) {
      let best = -1
      let top = 1
      for (const [k, c] of this.counts) if (c > top || (c === top && best >= 0 && k < best)) ((best = k), (top = c))
      if (best < 0) return false
      const a = Math.floor(best / BASE)
      const b = best % BASE
      const id = BYTE_VOCAB + this.merges.length
      this.merges.push({ left: a, right: b, count: top })
      const touched = [...(this.where.get(best) ?? [])]
      this.where.delete(best)
      for (const w of touched) {
        this.count(w, -1)
        this.words[w] = mergeIds(this.words[w], a, b, id)
        this.count(w, 1)
      }
    }
    return true
  }
}

/** Encoder/decoder for a list of learned merges. */
export class Bpe {
  readonly merges: readonly Merge[]
  private readonly rank = new Map<number, number>()
  private readonly bytes: number[][]

  constructor(merges: readonly Merge[]) {
    this.merges = merges
    this.bytes = Array.from({ length: BYTE_VOCAB }, (_, b) => [b])
    merges.forEach((m, i) => {
      this.rank.set(keyOf(m.left, m.right), i)
      this.bytes.push([...this.bytes[m.left], ...this.bytes[m.right]])
    })
  }

  /** 256 byte tokens plus one per merge. */
  get vocabSize(): number {
    return BYTE_VOCAB + this.merges.length
  }

  /** Ids for `text`, using only the first `k` merges. */
  encode(text: string, k = this.merges.length): number[] {
    const out: number[] = []
    for (const chunk of splitChunks(text)) {
      let ids = utf8(chunk)
      for (;;) {
        let best = k
        let at = -1
        for (let i = 0; i + 1 < ids.length; i++) {
          const r = this.rank.get(keyOf(ids[i], ids[i + 1]))
          if (r !== undefined && r < best) ((best = r), (at = i))
        }
        if (at < 0) break
        const m = this.merges[best]
        ids = mergeIds(ids, m.left, m.right, BYTE_VOCAB + best)
      }
      out.push(...ids)
    }
    return out
  }

  tokenBytes(id: number): number[] {
    return this.bytes[id]
  }

  decode(ids: readonly number[]): string {
    return new TextDecoder().decode(new Uint8Array(ids.flatMap((i) => this.bytes[i])))
  }
}

export interface TokenView {
  id: number
  bytes: number[]
  /** The token's text, when its bytes are whole characters. */
  text: string | null
}

/** A token as a reader can see it: text if its bytes spell whole characters, otherwise the raw bytes. */
export function viewToken(bpe: Bpe, id: number): TokenView {
  const bytes = bpe.tokenBytes(id)
  let text: string | null
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes))
  } catch {
    text = null
  }
  return { id, bytes, text }
}

export const hex = (b: number) => b.toString(16).toUpperCase().padStart(2, "0")
