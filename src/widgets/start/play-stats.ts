import { rng } from "../../engine/rng.ts"
import { pct, wan } from "./format.ts"
import { NOVEL_OPENING, START_OPENING, TEN_OPENING } from "./play-config.ts"
import { MAX_POEM, QUATRAIN, ROWS, finishPoem, lines, inCorpus, manyPoems, modelLines, nextProbs, poemText, readOpening, tenSummary, topCandidates, type PlayModel } from "./play-model.ts"

/*
 * Every number the text of 「先玩五分钟」 quotes, computed from the shipped weights and corpus with the same functions
 * the experiments run. scripts/data/start/numbers-play.ts writes them to play-numbers.ts; play.test.tsx computes them
 * again and checks the file is current.
 */

/** Poems drawn from an empty opening to measure the model's habits. */
export const HABIT_POEMS = 100
export const HABIT_SEED = 20261208
/** The second experiment as it opens: batch 1. */
export const TEN_BATCH = 1

/** The poems whose first k tokens are all Han characters: the ones where "after the k-th character" means something. */
function hanPrefixed(play: PlayModel, poems: number[][], k: number): number[][] {
  return poems.filter((p) => p.length >= k && p.slice(0, k).every((id) => /\p{Script=Han}/u.test(play.tok.chars[id])))
}

/** The probability of a comma after the k-th character of a line: mean over `poems` (already filtered by hanPrefixed). */
function commaAfter(play: PlayModel, poems: number[][], k: number): number {
  const comma = play.tok.encode("，")[0]
  let sum = 0
  for (const p of poems) sum += nextProbs(play, p.slice(0, k))[comma]
  return sum / poems.length
}

/** The highest probability at every step the habit poems took (each character, mark and newline it chose): the median. */
function medianTop(play: PlayModel, poems: number[][]): number {
  const tops: number[] = []
  for (const p of poems)
    for (let k = 0; k < p.length; k++) {
      const probs = nextProbs(play, p.slice(0, k))
      let m = 0
      for (const x of probs) m = Math.max(m, x)
      tops.push(m)
    }
  tops.sort((a, b) => a - b)
  return tops[Math.floor(tops.length / 2)]
}

export function computeStats(play: PlayModel): Record<string, string> {
  const meta = play.meta as { trainPoems: number; valPoems: number; poems: number; step: number; valLoss: number; trainLoss: number; initialValLoss: number; train: { batchSize: number } }
  const han = play.tok.chars.filter((c) => /\p{Script=Han}/u.test(c)).length
  const other = play.tok.chars.filter((c) => !/\p{Script=Han}/u.test(c))

  // the first experiment as it opens
  const start = readOpening(play, START_OPENING)
  const startTop = topCandidates(play, nextProbs(play, start.ids), 3)
  const greedy = poemText(play, finishPoem(play, start.ids, "greedy", rng(0)))
  const greedyLine1 = lines(play, greedy.text)[0]

  // the prediction
  const novel = readOpening(play, NOVEL_OPENING)
  const novelTop = topCandidates(play, nextProbs(play, novel.ids), 1)[0]

  // the second experiment as it opens
  const ten = readOpening(play, TEN_OPENING)
  const tenPoems = manyPoems(play, ten.ids, ROWS, TEN_BATCH, "sample")
  const tenS = tenSummary(play, tenPoems, ten.text.length)
  const tenGreedy = tenSummary(play, manyPoems(play, ten.ids, ROWS, TEN_BATCH, "greedy"), ten.text.length)

  // habits, from an empty opening
  const habit = manyPoems(play, [], HABIT_POEMS, HABIT_SEED, "sample")
  const habitTexts = habit.map((p) => poemText(play, p))
  const quatrains = habitTexts.filter((t) => t.ended && QUATRAIN.test(t.text)).length
  const habitLines = habitTexts.flatMap((t) => modelLines(play, t.text, 0))
  const habitFound = habitLines.filter((l) => l.found.length > 0).length

  return {
    poems: String(meta.poems),
    trainPoems: String(meta.trainPoems),
    valPoems: String(meta.valPoems),
    vocab: String(play.tok.vocabSize),
    han: String(han),
    otherChars: other.map((c) => (c === "\n" ? "换行" : `「${c}」`)).join("、"),
    params: wan(play.params),
    paramsExact: play.params.toLocaleString("en-US"),
    layers: String(play.model.config.nLayer),
    width: String(play.model.config.nEmbd),
    heads: String(play.model.config.nHead),
    block: String(play.model.config.blockSize),
    batch: String(meta.train.batchSize),
    maxPoem: String(MAX_POEM),
    steps: String(meta.step),
    initialLoss: meta.initialValLoss.toFixed(2),
    valLoss: meta.valLoss.toFixed(2),
    trainLoss: meta.trainLoss.toFixed(2),

    startOpening: start.text,
    startTop1: startTop[0].ch,
    startTop1P: pct(startTop[0].p),
    startTop2: startTop[1].ch,
    startTop2P: pct(startTop[1].p),
    startTop3: startTop[2].ch,
    startTop3P: pct(startTop[2].p),
    startGreedy: greedy.text,
    startGreedyQuatrain: QUATRAIN.test(greedy.text) && greedy.ended ? "是" : "否",
    startGreedyLine1: greedyLine1.text,
    startGreedyLine2: lines(play, greedy.text)[1].text,
    startGreedyLine1Found: greedyLine1.found.length > 0 ? "有" : "没有",

    novelOpening: novel.text,
    novelInCorpus: inCorpus(play, novel.text) ? "是" : "否",
    novelTop: novelTop.ch,
    novelTopP: pct(novelTop.p),

    tenOpening: ten.text,
    tenDistinct: String(tenS.distinct),
    tenLines: String(tenS.lines),
    tenFound: String(tenS.found),
    tenFoundSay: tenS.found === 0 ? "诗集里一句也没有" : `诗集里原样有的只有 ${tenS.found} 句`,
    tenGreedyDistinct: String(tenGreedy.distinct),

    habitPoems: String(HABIT_POEMS),
    habitQuatrains: String(quatrains),
    habitLines: String(habitLines.length),
    habitFound: String(habitFound),
    habitFoundSay: habitFound === 0 ? "诗集里一句也没有" : `诗集里原样有的只有 ${habitFound} 句`,
    habitFoundShare: pct(habitFound / habitLines.length),
    habitTopMedian: pct(medianTop(play, habit)),
    commaN5: String(hanPrefixed(play, habit, 5).length),
    commaN3: String(hanPrefixed(play, habit, 3).length),
    commaAfter5: pct(commaAfter(play, hanPrefixed(play, habit, 5), 5)),
    commaAfter3: pct(commaAfter(play, hanPrefixed(play, habit, 3), 3)),
  }
}
