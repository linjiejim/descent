/*
 * 「用你的模型写一首」 of pretraining/train-gpt: the reader gives the first one to five characters, the model writes on
 * until two newlines or the token limit. Nothing is filtered or repaired: what the model draws is what is shown. No DOM, no React.
 */
import type { GPT } from "../../engine/gpt.ts"
import { rng } from "../../engine/rng.ts"
import type { CharTokenizer } from "../../engine/tokenizer.ts"
import { noGrad } from "../../engine/tensor.ts"

export const MAX_OPENING = 5
/** It stops at the second newline; a model that writes none is stopped after this many tokens. */
export const MAX_WRITTEN = 40

export interface Opening {
  text: string
  /** why the model cannot start from it, in words; null when it can */
  problem: string | null
}

export function readOpening(tok: CharTokenizer, raw: string): Opening {
  const text = raw.replace(/\s/g, "")
  const chars = Array.from(text)
  if (!chars.length) return { text, problem: `先写 1 到 ${MAX_OPENING} 个字。` }
  if (/[，。]/.test(text)) return { text, problem: "开头只填汉字，逗号「，」和句号「。」留给模型写。" }
  if (chars.length > MAX_OPENING) return { text, problem: `最多 ${MAX_OPENING} 个字，现在是 ${chars.length} 个。` }
  const unknown = [...new Set(chars.filter((c) => !tok.has(c)))]
  if (unknown.length) return { text, problem: `「${unknown.join("」「")}」不在它认得的字里，换一个字。` }
  return { text, problem: null }
}

/**
 * The tokens written after a newline and `opening`, one at a time, from the random stream `seed`. Ends before the
 * second newline is yielded. The return value says whether the model got there by itself.
 */
export function* poemTokens(model: GPT, tok: CharTokenizer, opening: string, seed: number): Generator<string, boolean> {
  const r = rng(seed)
  const ids = tok.encode("\n" + opening)
  const newline = ids[0]
  let lines = 0
  for (let i = 0; i < MAX_WRITTEN; i++) {
    const next = noGrad(() => model.generate(ids, 1, r))[0]
    ids.push(next)
    if (next === newline && ++lines === 2) return true
    yield tok.decode([next])
  }
  return false
}

export interface Poem {
  /** the opening and everything written, newlines included */
  text: string
  /** false when it was stopped at MAX_WRITTEN tokens */
  ended: boolean
}

export function writePoem(model: GPT, tok: CharTokenizer, opening: string, seed: number): Poem {
  const gen = poemTokens(model, tok, opening, seed)
  let text = opening
  for (;;) {
    const step = gen.next()
    if (step.done) return { text, ended: step.value }
    text += step.value
  }
}

/** The couplets of a written text, each split after every comma and full stop. */
export function poemLines(text: string): string[][] {
  return text
    .split("\n")
    .filter(Boolean)
    .map((c) => c.match(/[^，。]*[，。]|[^，。]+$/g) ?? [c])
}
