/**
 * Trains the small model of the lesson start/play (先玩五分钟): a character-level GPT that has read the
 * five-character quatrains (五言绝句) of 《全唐诗》 and does one thing, give every character a probability of
 * coming next.
 *
 *   node scripts/data/start/train-play.ts
 *
 * Reads    public/data/corpus/tang-wujue.json     3656 poems, 24 characters each (see scripts/data/corpus/)
 * Writes   public/data/start/tang-wujue-gpt.bin   the weights, the engine's format (src/engine/serialize.ts),
 *                                                 with the vocabulary and what this script did in its meta
 *          public/data/start/tang-wujue-gpt.json  the loss curve, the settings and the sha256 of the .bin
 *
 * The course engine does the training (src/engine/train.ts, GPTTrainer), on the CPU in Node, single-threaded:
 * about half an hour on an M1 Pro. Everything is seeded: the shuffle of the poems, the initial weights, the batches.
 * Rerunning it gives the same .bin byte for byte on the same machine and Node version (the sha256 is in the .json).
 *
 * The text is every poem followed by a newline, in an order shuffled with SEED. The last VAL_POEMS poems of that
 * order are held out: the model never trains on them. Every EVAL_EVERY steps the loss on them is measured, and the
 * weights with the lowest held-out loss are the ones kept. Past that point the loss on the poems it trains on keeps
 * falling while the held-out loss rises: it starts to learn those poems by heart.
 */
import { createHash } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { GPTTrainer, rng, saveWeights } from "../../../src/engine/index.ts"

const ROOT = path.resolve(import.meta.dirname, "../../..")
const CORPUS = "public/data/corpus/tang-wujue.json"
const OUT_BIN = "public/data/start/tang-wujue-gpt.bin"
const OUT_JSON = "public/data/start/tang-wujue-gpt.json"

export const SEED = 1
/** Held-out poems, about a tenth of the corpus. */
export const VAL_POEMS = 366
export const MODEL = { nLayer: 2, nHead: 4, nEmbd: 64, blockSize: 32 }
export const TRAIN = { batchSize: 32, lr: 3e-3 }
const MAX_STEPS = 1600
const EVAL_EVERY = 50
/** Batches of held-out text per measurement (fixed batches, the same every time). */
const EVAL_BATCHES = 16
/** Stop when the held-out loss has not improved for this many steps. */
const PATIENCE = 400

interface Corpus {
  commit: string
  count: number
  poems: [string, string, string][]
}

/** The training text: the poems in a seeded order, each followed by a newline. Shared with the tests. */
export function trainingText(corpus: Pick<Corpus, "poems">): { text: string; order: number[]; trainPoems: number; valPoems: number } {
  const order = rng(SEED).shuffle(corpus.poems.map((_, i) => i))
  const text = order.map((i) => corpus.poems[i][2] + "\n").join("")
  return { text, order, trainPoems: order.length - VAL_POEMS, valPoems: VAL_POEMS }
}

function main() {
  const corpus = JSON.parse(fs.readFileSync(path.join(ROOT, CORPUS), "utf8")) as Corpus
  const { text, trainPoems, valPoems } = trainingText(corpus)
  const lineLength = corpus.poems[0][2].length + 1
  if (!corpus.poems.every((p) => p[2].length + 1 === lineLength)) throw new Error("poems of different lengths")
  // GPTTrainer holds out the last floor(length × valFraction) characters: make that exactly the last VAL_POEMS poems
  const valFraction = (VAL_POEMS * lineLength + 0.5) / text.length
  const trainer = new GPTTrainer({ text, seed: SEED, model: MODEL, train: { ...TRAIN, valFraction } })
  if (trainer.valData.length !== VAL_POEMS * lineLength) throw new Error("the held-out part does not start at a poem")

  const params = [...trainer.model.parameters()].reduce((n, p) => n + p.size, 0)
  console.error(`vocabulary ${trainer.tokenizer.vocabSize}, ${params} parameters, ${trainPoems} poems to train on, ${valPoems} held out`)

  const curve: { step: number; train: number | null; val: number }[] = []
  const initialVal = trainer.evaluate(EVAL_BATCHES, "val")
  curve.push({ step: 0, train: null, val: round(initialVal) })
  let best = { step: 0, val: initialVal, train: NaN, state: trainer.model.stateDict() }
  let recent: number[] = []
  const t0 = Date.now()
  while (trainer.step < MAX_STEPS) {
    recent.push(trainer.trainStep())
    if (trainer.step % EVAL_EVERY !== 0) continue
    const val = trainer.evaluate(EVAL_BATCHES, "val")
    const train = recent.reduce((a, b) => a + b, 0) / recent.length
    recent = []
    curve.push({ step: trainer.step, train: round(train), val: round(val) })
    if (val < best.val) best = { step: trainer.step, val, train, state: trainer.model.stateDict() }
    console.error(`step ${trainer.step}  train ${train.toFixed(3)}  held-out ${val.toFixed(3)}  best ${best.step}  ${((Date.now() - t0) / 60000).toFixed(1)} min`)
    if (trainer.step - best.step >= PATIENCE) break
  }

  trainer.model.loadStateDict(best.state)
  const meta = {
    lesson: "start/play",
    script: "scripts/data/start/train-play.ts",
    corpus: CORPUS,
    corpusCommit: corpus.commit,
    poems: corpus.count,
    trainPoems,
    valPoems,
    seed: SEED,
    model: MODEL,
    train: { ...TRAIN, weightDecay: trainer.train.weightDecay, beta1: trainer.train.beta1, beta2: trainer.train.beta2, gradClip: trainer.train.gradClip },
    step: best.step,
    initialValLoss: round(initialVal),
    valLoss: round(best.val),
    trainLoss: round(best.train),
  }
  const buf = Buffer.from(saveWeights(trainer.model, { tokenizer: trainer.tokenizer, meta }))
  fs.mkdirSync(path.join(ROOT, "public/data/start"), { recursive: true })
  fs.writeFileSync(path.join(ROOT, OUT_BIN), buf)
  const sha256 = createHash("sha256").update(buf).digest("hex")
  fs.writeFileSync(path.join(ROOT, OUT_JSON), JSON.stringify({ ...meta, ranTo: trainer.step, evalEvery: EVAL_EVERY, evalBatches: EVAL_BATCHES, patience: PATIENCE, curve, sha256 }, null, 1) + "\n")
  console.error(`kept step ${best.step} (held-out ${best.val.toFixed(3)}), wrote ${OUT_BIN} (${(buf.length / 1e6).toFixed(2)} MB, sha256 ${sha256.slice(0, 12)}…)`)
}

const round = (x: number) => Math.round(x * 1e4) / 1e4

if (import.meta.main ?? process.argv[1] === import.meta.filename) main()
