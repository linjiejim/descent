import { GPT } from "../../engine/gpt.ts"
import { rng } from "../../engine/rng.ts"
import { CharTokenizer } from "../../engine/tokenizer.ts"
import type { PlayModel } from "../start/play-model.ts"

/*
 * The lesson tokens/embedding-table: everything its two experiments, its film data and its tests compute, from the
 * small poem GPT of start/play (public/data/start/tang-wujue-gpt.bin). One character is one token there, and the
 * token table `wte` is used twice: rows are looked up at the input, and every row is dotted with the last hidden
 * state at the output.
 */

/** The course's example sentence (《全唐诗》 version). */
export const SENTENCE = "床前看月光，疑是地上霜。"
/** What the second experiment asks the model to continue: the sentence without its last two tokens. */
export const PREFIX = "床前看月光，疑是地上"
/** Held-out poems of start/play's training run (scripts/data/start/train-play.ts): they never update a parameter. */
const PLAY_SEED = 1
const PLAY_HELD_OUT = 366
/** The guessing game draws its characters from those the model trained on at least this often. */
export const POOL_MIN = 100
export const FIRST_ROUND = "月"
export const PICKS = 3
export const CHOICES = 6
/** The distractors are frequent partners of the character that rank below this in the table. */
export const FAR_RANK = 30

const MARK = /[，。\n]/

export interface Table {
  V: number
  C: number
  /** the rows, V×C */
  data: Float32Array
  chars: string[]
  id: Map<string, number>
  norm: Float32Array
}

export function makeTable(data: Float32Array, chars: string[]): Table {
  const V = chars.length
  const C = data.length / V
  const norm = new Float32Array(V)
  for (let i = 0; i < V; i++) norm[i] = Math.hypot(...data.subarray(i * C, i * C + C))
  return { V, C, data, chars, id: new Map(chars.map((c, i) => [c, i])), norm }
}

export const rowOf = (t: Table, i: number): Float32Array => t.data.subarray(i * t.C, i * t.C + t.C)

export function cosine(t: Table, i: number, j: number): number {
  let s = 0
  for (let k = 0; k < t.C; k++) s += t.data[i * t.C + k] * t.data[j * t.C + k]
  return s / (t.norm[i] * t.norm[j])
}

export interface Neighbor {
  id: number
  ch: string
  cos: number
}

/** Every other character (punctuation and the newline left out), nearest row first. */
export function ranking(t: Table, i: number): Neighbor[] {
  const out: Neighbor[] = []
  for (let j = 0; j < t.V; j++) if (j !== i && !MARK.test(t.chars[j])) out.push({ id: j, ch: t.chars[j], cos: cosine(t, i, j) })
  return out.sort((a, b) => b.cos - a.cos || a.id - b.id)
}

export interface Counts {
  /** times each character is in the poems the model trained on (held-out poems not counted) */
  train: Map<string, number>
  /** for each character, how often each other one stands right next to it in a line of those poems */
  next: Map<string, Map<string, number>>
}

export function countChars(play: PlayModel): Counts {
  const order = rng(PLAY_SEED).shuffle(play.corpus.poems.map((_, i) => i))
  const train = new Map<string, number>()
  const next = new Map<string, Map<string, number>>()
  const pair = (a: string, b: string) => {
    const m = next.get(a) ?? new Map<string, number>()
    next.set(a, m.set(b, (m.get(b) ?? 0) + 1))
  }
  for (const i of order.slice(0, order.length - PLAY_HELD_OUT)) {
    const chars = Array.from(play.corpus.poems[i][2])
    chars.forEach((c, k) => {
      train.set(c, (train.get(c) ?? 0) + 1)
      const d = chars[k + 1]
      if (d && !MARK.test(c) && !MARK.test(d) && c !== d) {
        pair(c, d)
        pair(d, c)
      }
    })
  }
  return { train, next }
}

export interface Lesson {
  table: Table
  /** the table as it was before the first training step: the engine's initial weights from the same seed */
  initial: Table
  counts: Counts
  /** characters the game draws from */
  pool: string[]
}

export function makeLesson(play: PlayModel): Lesson {
  const chars = play.tok.chars
  const table = makeTable(play.model.wte.data, chars)
  // GPTTrainer's first random stream builds the model (src/engine/train.ts)
  const initial = makeTable(new GPT(play.model.config, rng(PLAY_SEED).fork()).wte.data, chars)
  const counts = countChars(play)
  const pool = chars.filter((c) => !MARK.test(c) && (counts.train.get(c) ?? 0) >= POOL_MIN)
  return { table, initial, counts, pool }
}

export interface Candidate {
  ch: string
  /** 1 = the nearest row */
  rank: number
  cos: number
  /** times it stands next to the asked character in the training poems */
  beside: number
}

export interface Round {
  ch: string
  /** six characters in the order the page shows them */
  choices: Candidate[]
  /** the three nearest rows */
  answer: string[]
}

/** A round of the guessing game: the three nearest rows, and three frequent partners that are far in the table. */
export function makeRound(l: Lesson, ch: string): Round {
  const i = l.table.id.get(ch)!
  const all = ranking(l.table, i)
  const rank = new Map(all.map((n, k) => [n.ch, k + 1]))
  const beside = l.counts.next.get(ch) ?? new Map<string, number>()
  const cand = (c: string): Candidate => ({ ch: c, rank: rank.get(c)!, cos: cosine(l.table, i, l.table.id.get(c)!), beside: beside.get(c) ?? 0 })
  const answer = all.slice(0, PICKS).map((n) => n.ch)
  const far = [...beside.entries()]
    .filter(([c]) => (rank.get(c) ?? 0) > FAR_RANK)
    .sort((a, b) => b[1] - a[1] || l.table.id.get(a[0])! - l.table.id.get(b[0])!)
    .map(([c]) => c)
    .slice(0, CHOICES - PICKS)
  // a rare character may have too few partners: fill with characters drawn from the pool
  const r = rng(i + 1)
  while (far.length < CHOICES - PICKS) {
    const c = r.choice(l.pool)
    if (c !== ch && !far.includes(c) && rank.get(c)! > FAR_RANK) far.push(c)
  }
  return { ch, choices: r.shuffle([...answer, ...far]).map(cand), answer }
}

/** The character of round n (0-based): 「月」 first, then the pool in a seeded order. */
export function roundChar(l: Lesson, n: number): string {
  const order = [FIRST_ROUND, ...rng(7).shuffle(l.pool.filter((c) => c !== FIRST_ROUND))]
  return order[n % order.length]
}

export const hits = (round: Round, picked: readonly string[]) => picked.filter((c) => round.answer.includes(c)).length

/* ---------- the second experiment: renumbering ---------- */

/** perm[old id] = new id. Punctuation gets a new number like every other token. */
export function permutation(V: number, seed: number): Int32Array {
  return Int32Array.from(rng(seed).shuffle(Array.from({ length: V }, (_, i) => i)))
}

export type Numbering = "original" | "moved" | "ids-only"

/** A second model to move rows into, built once. */
const SPARE = new WeakMap<PlayModel, GPT>()

/** The model and vocabulary under a numbering: "moved" renumbers and moves the rows, "ids-only" only renumbers. */
export function renumber(play: PlayModel, numbering: Numbering, seed: number): { model: GPT; tok: CharTokenizer; perm: Int32Array } {
  const V = play.tok.vocabSize
  const C = play.model.config.nEmbd
  if (numbering === "original") return { model: play.model, tok: play.tok, perm: Int32Array.from({ length: V }, (_, i) => i) }
  const perm = permutation(V, seed)
  const chars = new Array<string>(V)
  play.tok.chars.forEach((c, i) => (chars[perm[i]] = c))
  const tok = new CharTokenizer(chars)
  if (numbering === "ids-only") return { model: play.model, tok, perm }
  let model = SPARE.get(play)
  if (!model) SPARE.set(play, (model = new GPT(play.model.config, rng(0))))
  const state = play.model.stateDict()
  const old = state["transformer.wte.weight"]
  const moved = new Float32Array(old.length)
  for (let i = 0; i < V; i++) moved.set(old.subarray(i * C, i * C + C), perm[i] * C)
  model.loadStateDict({ ...state, "transformer.wte.weight": moved })
  return { model, tok, perm }
}

export interface Scored {
  ch: string
  id: number
  /** the last hidden state dotted with this token's row */
  score: number
  p: number
}

export interface Run {
  /** the numbers the model is fed: newline, then the prefix */
  ids: number[]
  top: Scored[]
  /** how many tokens' scores differ from the original numbering's score for the same character */
  changed: number
  /** the greedy continuation of the prefix */
  text: string
}

const TOP = 5
export const CONTINUE = 6

/** Feed the prefix under a numbering and read what comes out, character by character. */
export function run(play: PlayModel, numbering: Numbering, seed: number): Run {
  const { model, tok } = renumber(play, numbering, seed)
  const nl = tok.encode("\n")[0]
  const ids = [nl, ...tok.encode(PREFIX)]
  const logits = model.nextTokenLogits(ids)
  const probs = model.nextTokenProbs(ids)
  const base = play.model.nextTokenLogits([play.nl, ...play.tok.encode(PREFIX)])
  let changed = 0
  for (let i = 0; i < play.tok.vocabSize; i++) if (logits[tok.encode(play.tok.chars[i])[0]] !== base[i]) changed++
  const top = Array.from({ length: logits.length }, (_, i) => i)
    .sort((a, b) => logits[b] - logits[a] || a - b)
    .slice(0, TOP)
    .map((id) => ({ ch: tok.chars[id], id, score: logits[id], p: probs[id] }))
  const ctx = [...ids]
  for (let k = 0; k < CONTINUE; k++) {
    const l = model.nextTokenLogits(ctx)
    let best = 0
    for (let i = 1; i < l.length; i++) if (l[i] > l[best]) best = i
    if (best === nl) break
    ctx.push(best)
  }
  return { ids, top, changed, text: tok.decode(ctx.slice(ids.length)) }
}
