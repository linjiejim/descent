import type { Corpus, PlayModel } from "../start/play-model.ts"
import { ASKED, choices, continuations, evaluate, gamePoems, guessBits, modelGuess, split, trainCounts, type Evaluation } from "./next-token-core.ts"

/** The opening of the question about floors, and the poem the film reads (both from the training poems). */
export const OPENING = "今日"
export const FILM_POEM = 705

export interface FilmBlank {
  k: number
  ch: string
  /** probability the model gives the true character, whole vocabulary */
  p: number
  top: [string, number][]
}

export interface Numbers {
  trainPoems: number
  evaluation: Evaluation
  /** the game over every poem it can use: how the model does */
  game: { poems: number; blanks: number; modelBits: number; modelHits: number }
  opening: ReturnType<typeof continuations>
  film: { author: string; title: string; text: string; inTraining: boolean; blanks: FilmBlank[]; /** bits of each of the 24 blanks */ bits: number[]; mean: number; guxiang: number }
}

export function computeNumbers(play: PlayModel, corpus: Corpus): Numbers {
  const poems = corpus.poems
  const counts = trainCounts(corpus)
  const usable = gamePoems(poems, counts)
  let bits = 0
  let hits = 0
  let blanks = 0
  for (const i of usable) {
    for (const k of ASKED) {
      const options = choices(poems, counts, i, k)
      const guess = modelGuess(play, poems[i][2], k, options)
      const truth = options.indexOf(Array.from(poems[i][2])[k])
      bits += guessBits(guess, truth)
      hits += guess.indexOf(Math.max(...guess)) === truth ? 1 : 0
      blanks++
    }
  }
  const [author, title, text] = poems[FILM_POEM]
  const chars = Array.from(text)
  const filmBlanks = [4, 5, 9].map((k) => {
    const probs = play.model.nextTokenProbs([play.nl, ...play.tok.encode(chars.slice(0, k).join(""))])
    const top = Array.from(probs, (p, v) => [p, v] as const)
      .sort((a, b) => b[0] - a[0] || a[1] - b[1])
      .slice(0, 4)
      .map(([p, v]) => [play.tok.chars[v], p] as [string, number])
    return { k, ch: chars[k], p: probs[play.tok.encode(chars[k])[0]], top }
  })
  const ids = [play.nl, ...play.tok.encode(text)]
  const filmBits = chars.map((ch, k) => -Math.log2(play.model.nextTokenProbs(ids.slice(0, k + 1))[play.tok.encode(ch)[0]]))
  const trained = split(poems.length).train
  return {
    trainPoems: trained.length,
    evaluation: evaluate(play, poems),
    game: { poems: usable.length, blanks, modelBits: bits / blanks, modelHits: hits / blanks },
    opening: continuations(poems, OPENING),
    film: { author, title, text, inTraining: trained.includes(FILM_POEM), blanks: filmBlanks, bits: filmBits, mean: filmBits.reduce((a, b) => a + b, 0) / filmBits.length, guxiang: counts.pair.get("故乡") ?? 0 },
  }
}
