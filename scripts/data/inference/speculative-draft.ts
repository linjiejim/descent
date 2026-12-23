/*
 * The draft model of inference/speculative: a much smaller GPT on the same poems, the same held-out split and so the
 * same vocabulary as the model of 「先玩五分钟」 (scripts/data/start/train-play.ts). About 5 minutes.
 *
 *   node scripts/data/inference/speculative-draft.ts
 *
 * Writes public/data/inference/speculative-draft.bin and .json.
 */
import fs from "node:fs"
import path from "node:path"
import { GPTTrainer, saveWeights } from "../../../src/engine/index.ts"
import { trainingText, VAL_POEMS } from "../start/train-play.ts"

const ROOT = path.resolve(import.meta.dirname, "../../..")
export const DRAFT = { nLayer: 1, nHead: 2, nEmbd: 16, blockSize: 32 }
export const DRAFT_TRAIN = { batchSize: 32, lr: 1e-2 }
export const STEPS = 2000

const corpus = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/corpus/tang-wujue.json"), "utf8"))
const { text } = trainingText(corpus)
const lineLength = corpus.poems[0][2].length + 1
const valFraction = (VAL_POEMS * lineLength + 0.5) / text.length
const trainer = new GPTTrainer({ text, seed: 1, model: DRAFT, train: { ...DRAFT_TRAIN, valFraction } })
const t0 = Date.now()
while (trainer.step < STEPS) {
  trainer.trainStep()
  if (trainer.step % 200 === 0) console.error(`step ${trainer.step} val ${trainer.evaluate(16, "val").toFixed(3)} ${((Date.now() - t0) / 1000).toFixed(0)}s`)
}
const valLoss = Math.round(trainer.evaluate(16, "val") * 1e4) / 1e4
const params = [...trainer.model.parameters()].reduce((n, p) => n + p.size, 0)
const meta = { lesson: "inference/speculative", script: "scripts/data/inference/speculative-draft.ts", seed: 1, model: DRAFT, train: DRAFT_TRAIN, steps: STEPS, params, valLoss }
const buf = Buffer.from(saveWeights(trainer.model, { tokenizer: trainer.tokenizer, meta }))
fs.mkdirSync(path.join(ROOT, "public/data/inference"), { recursive: true })
fs.writeFileSync(path.join(ROOT, "public/data/inference/speculative-draft.bin"), buf)
fs.writeFileSync(path.join(ROOT, "public/data/inference/speculative-draft.json"), JSON.stringify(meta, null, 1) + "\n")
console.error(meta, buf.length)
