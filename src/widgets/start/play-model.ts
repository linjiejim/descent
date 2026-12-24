import type { GPT } from "../../engine/gpt.ts"
import { rng, type Rng } from "../../engine/rng.ts"
import { loadWeights } from "../../engine/serialize.ts"
import type { CharTokenizer } from "../../engine/tokenizer.ts"

/*
 * The model of 「先玩五分钟」 and everything the page does with it, in one place: the two experiments, the numbers
 * the text quotes (scripts/data/start/numbers-play.ts → play-numbers.ts) and the tests all call these functions.
 *
 * The model is a character-level GPT trained by scripts/data/start/train-play.ts on the five-character quatrains of
 * 《全唐诗》 (public/data/corpus/tang-wujue.json), every poem followed by a newline. So a newline before the reader's
 * opening says "a poem starts here", and a newline coming out of the model says "this poem is over".
 */

export const WEIGHTS_URL = "/data/start/tang-wujue-gpt.bin"
export const CORPUS_URL = "/data/corpus/tang-wujue.json"
export const NL = "\n"
/** 五言绝句: four lines of five characters, a comma or full stop after each: 24 characters. */
export const QUATRAIN = /^[^，。\n]{5}，[^，。\n]{5}。[^，。\n]{5}，[^，。\n]{5}。$/
/** How long a poem (opening + what the model adds) may grow before the page stops it: 24 and some slack. */
export const MAX_POEM = 30
/** Longest opening the reader can type. */
export const MAX_OPENING = 10

export type PoemRef = [author: string, title: string, text: string]

export interface Corpus {
  count: number
  poems: PoemRef[]
}

/** Every line of the corpus (five characters between two marks), with the poems it is in. */
export interface CorpusIndex {
  count: number
  poems: PoemRef[]
  lines: Map<string, number[]>
}

/** The model alone, without the poems it was trained on: all it takes to say what comes next (the home page). */
export interface PlayCore {
  model: GPT
  tok: CharTokenizer
  /** id of the newline */
  nl: number
  meta: Record<string, unknown>
  params: number
}

export interface PlayModel extends PlayCore {
  corpus: CorpusIndex
}

export function indexCorpus(corpus: Corpus): CorpusIndex {
  const lines = new Map<string, number[]>()
  corpus.poems.forEach(([, , text], i) => {
    for (const seg of text.split(/[，。]/)) {
      if (!seg) continue
      const at = lines.get(seg)
      if (!at) lines.set(seg, [i])
      else if (at[at.length - 1] !== i) at.push(i)
    }
  })
  return { count: corpus.count, poems: corpus.poems, lines }
}

/** Build the model from the weights file, as fetched or read from disk. */
export function makePlayCore(weights: ArrayBuffer): PlayCore {
  const { model, tokenizer, header } = loadWeights(weights)
  if (!tokenizer) throw new Error("the weights file has no vocabulary")
  if (!tokenizer.has(NL)) throw new Error("the vocabulary has no newline")
  const params = [...model.parameters()].reduce((n, p) => n + p.size, 0)
  return { model, tok: tokenizer, nl: tokenizer.encode(NL)[0], meta: header.meta ?? {}, params }
}

/** Build the page's model from the weights file and the corpus (both as fetched or read from disk). */
export function makePlayModel(weights: ArrayBuffer, corpus: Corpus): PlayModel {
  return { ...makePlayCore(weights), corpus: indexCorpus(corpus) }
}

let core: Promise<PlayCore> | null = null
let loading: Promise<PlayModel> | null = null

/** Fetch the weights once for the whole visit: the home page's model is the one the first lesson goes on with. */
export function loadPlayCore(): Promise<PlayCore> {
  core ??= fetch(WEIGHTS_URL)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${WEIGHTS_URL}: ${r.status}`))))
    .then(makePlayCore)
  core.catch(() => (core = null))
  return core
}

/** Fetch the weights and the corpus once for the whole page. */
export function loadPlayModel(): Promise<PlayModel> {
  loading ??= Promise.all([loadPlayCore(), fetch(CORPUS_URL).then((r) => (r.ok ? (r.json() as Promise<Corpus>) : Promise.reject(new Error(`${CORPUS_URL}: ${r.status}`))))]).then(([c, corpus]) => ({ ...c, corpus: indexCorpus(corpus) }))
  loading.catch(() => (loading = null))
  return loading
}

/** What the reader typed, as the model can read it: characters it doesn't know are dropped (and listed). */
export function readOpening(play: PlayModel, raw: string): { ids: number[]; text: string; dropped: string[] } {
  const ids: number[] = []
  const dropped: string[] = []
  for (const ch of Array.from(raw)) {
    if (/\s/.test(ch)) continue
    if (ch !== NL && play.tok.has(ch)) ids.push(play.tok.encode(ch)[0])
    else if (!dropped.includes(ch)) dropped.push(ch)
  }
  const kept = ids.slice(0, MAX_OPENING)
  return { ids: kept, text: play.tok.decode(kept), dropped }
}

/** What the model reads: a newline (a poem starts here), the opening, and what has been added so far. */
export function context(play: PlayCore, ids: readonly number[]): number[] {
  return [play.nl, ...ids]
}

/** Probability of every character coming next, temperature 1: the model's own numbers, nothing filtered. */
export function nextProbs(play: PlayCore, ids: readonly number[]): Float32Array {
  return play.model.nextTokenProbs(context(play, ids))
}

export interface Candidate {
  id: number
  ch: string
  p: number
}

/** The k most likely next characters, most likely first (ties: lower id first). */
export function topCandidates(play: PlayCore, probs: ArrayLike<number>, k: number): Candidate[] {
  const order = Array.from({ length: probs.length }, (_, i) => i).sort((a, b) => probs[b] - probs[a] || a - b)
  return order.slice(0, k).map((id) => ({ id, ch: play.tok.chars[id], p: probs[id] }))
}

export type PickMode = "sample" | "greedy"

/** One character: the most likely one, or one drawn with its probability. */
export function pick(probs: ArrayLike<number>, mode: PickMode, r: Rng): number {
  if (mode === "sample") return r.categorical(probs)
  let best = 0
  for (let i = 1; i < probs.length; i++) if (probs[i] > probs[best]) best = i
  return best
}

/** Whether the poem so far can take another character: no newline yet, shorter than MAX_POEM. */
export function canGrow(play: PlayModel, ids: readonly number[]): boolean {
  return ids.length < MAX_POEM && ids[ids.length - 1] !== play.nl
}

/** Keep adding characters to `ids` until the model ends the poem (a newline) or it reaches MAX_POEM. */
export function finishPoem(play: PlayModel, ids: readonly number[], mode: PickMode, r: Rng): number[] {
  const out = [...ids]
  while (canGrow(play, out)) out.push(pick(nextProbs(play, out), mode, r))
  return out
}

/** `n` poems from the same opening; poem i draws from its own stream, rng(seed) forked i + 1 times. */
export function manyPoems(play: PlayModel, opening: readonly number[], n: number, seed: number, mode: PickMode): number[][] {
  const root = rng(seed)
  return Array.from({ length: n }, () => finishPoem(play, opening, mode, root.fork()))
}

/** Text of a poem without its closing newline. */
export function poemText(play: PlayModel, ids: readonly number[]): { text: string; ended: boolean } {
  const ended = ids[ids.length - 1] === play.nl
  return { text: play.tok.decode(ended ? ids.slice(0, -1) : ids), ended }
}

export interface Line {
  text: string
  /** where in the poem text it starts and ends (the mark excluded) */
  start: number
  end: number
  /** ended by a comma or full stop */
  closed: boolean
  /** poems of the corpus with this exact line (closed lines only) */
  found: number[]
}

/** The poem cut at its commas and full stops; each closed line looked up in the corpus. */
export function lines(play: PlayModel, text: string): Line[] {
  const chars = Array.from(text)
  const out: Line[] = []
  let start = 0
  chars.forEach((ch, i) => {
    if (ch !== "，" && ch !== "。") return
    const t = chars.slice(start, i).join("")
    // two marks in a row leave nothing between them: not a line
    if (t) out.push({ text: t, start, end: i, closed: true, found: play.corpus.lines.get(t) ?? [] })
    start = i + 1
  })
  if (start < chars.length) out.push({ text: chars.slice(start).join(""), start, end: chars.length, closed: false, found: [] })
  return out
}

/** Closed lines with at least one added character before the closing punctuation. */
export function modelLines(play: PlayModel, text: string, openingLength: number): Line[] {
  return lines(play, text).filter((l) => l.closed && l.end > openingLength)
}

/** Whether a run of characters appears anywhere in the corpus (in one poem). */
export function inCorpus(play: PlayModel, s: string): boolean {
  return play.corpus.poems.some((p) => p[2].includes(s))
}

/** A poem of the corpus as the page names it: 作者《题目》. */
export function poemName(play: PlayModel, i: number): string {
  const [author, title] = play.corpus.poems[i]
  return `${author}《${title}》`
}

/** How the page writes a character in the bars and the text: the newline is a word. */
export function charLabel(ch: string): string {
  return ch === NL ? "换行" : ch
}

/** Poems in the second experiment. */
export const ROWS = 10

export interface TenSummary {
  /** how many different poems */
  distinct: number
  /** closed lines with a character the model chose */
  lines: number
  /** of those, found word for word in the corpus */
  found: number
  /** poems the model ended with a newline */
  ended: number
}

export function tenSummary(play: PlayModel, poems: number[][], openingLength: number): TenSummary {
  const texts = poems.map((p) => poemText(play, p))
  const ls = texts.flatMap((t) => modelLines(play, t.text, openingLength))
  return {
    distinct: new Set(texts.map((t) => t.text)).size,
    lines: ls.length,
    found: ls.filter((l) => l.found.length > 0).length,
    ended: texts.filter((t) => t.ended).length,
  }
}
