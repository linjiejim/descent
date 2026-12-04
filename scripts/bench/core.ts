/**
 * The benchmark itself, shared by the Node runner and the browser page (main thread and worker).
 * Imports the engine by relative path with .ts extensions so plain `node` (type stripping) can run it.
 */
import { syntheticCorpus } from "../../src/engine/data.ts"
import { rng } from "../../src/engine/rng.ts"
import { GPTTrainer } from "../../src/engine/train.ts"

export interface BenchConfig {
  name: string
  nLayer: number
  nHead: number
  nEmbd: number
  blockSize: number
  batchSize: number
  /** vocabulary size; ~25 for the synthetic English corpus, or a forced large one to mimic Chinese text */
  vocab: "synthetic" | number
}

export const CONFIGS: BenchConfig[] = [
  { name: "S", nLayer: 2, nHead: 4, nEmbd: 44, blockSize: 32, batchSize: 16, vocab: "synthetic" },
  { name: "M", nLayer: 4, nHead: 4, nEmbd: 64, blockSize: 64, batchSize: 16, vocab: "synthetic" },
  { name: "L", nLayer: 4, nHead: 4, nEmbd: 128, blockSize: 64, batchSize: 16, vocab: "synthetic" },
  { name: "M·3000字", nLayer: 4, nHead: 4, nEmbd: 64, blockSize: 64, batchSize: 16, vocab: 3000 },
  { name: "XS", nLayer: 2, nHead: 4, nEmbd: 32, blockSize: 32, batchSize: 8, vocab: "synthetic" },
  { name: "XS·3000字", nLayer: 2, nHead: 4, nEmbd: 32, blockSize: 32, batchSize: 8, vocab: 3000 },
]

export interface BenchResult {
  name: string
  params: number
  vocabSize: number
  /** timed training steps (after 2 warm-up steps) */
  steps: number
  msPerStep: number
  stepsPerSec: number
  /** training tokens per second = steps/s × batch × context */
  trainTokensPerSec: number
  /** new tokens per second when generating blockSize tokens from a 1-token prompt (no KV cache) */
  genTokensPerSec: number
  /** loss after the timed steps (sanity: it should be going down) */
  lossStart: number
  lossEnd: number
}

function corpusFor(cfg: BenchConfig): string {
  if (cfg.vocab === "synthetic") return syntheticCorpus(rng(1), 60000)
  // random CJK characters: content doesn't matter for speed, only the vocabulary size
  const r = rng(1)
  const chars = Array.from({ length: cfg.vocab }, (_, i) => String.fromCodePoint(0x4e00 + i))
  let s = chars.join("") // every character appears at least once
  while (s.length < 60000) s += chars[r.int(chars.length)]
  return s
}

const now = () => performance.now()

export function runBench(cfg: BenchConfig, opts: { maxSeconds?: number; maxSteps?: number } = {}): BenchResult {
  const maxMs = (opts.maxSeconds ?? 8) * 1000
  const maxSteps = opts.maxSteps ?? 40
  const t = new GPTTrainer({
    text: corpusFor(cfg),
    seed: 1,
    model: { nLayer: cfg.nLayer, nHead: cfg.nHead, nEmbd: cfg.nEmbd, blockSize: cfg.blockSize },
    train: { batchSize: cfg.batchSize },
  })
  const lossStart = t.trainStep()
  t.trainStep()
  let steps = 0
  let lossEnd = NaN
  const t0 = now()
  while (steps < maxSteps && (steps < 3 || now() - t0 < maxMs)) {
    lossEnd = t.trainStep()
    steps++
  }
  const trainMs = now() - t0

  // generation: warm up, then blockSize new tokens from a single-token prompt
  t.model.generate([0], 4, rng(2))
  const g0 = now()
  const nGen = cfg.blockSize
  t.model.generate([0], nGen, rng(3), { temperature: 1 })
  const genMs = now() - g0

  const msPerStep = trainMs / steps
  return {
    name: cfg.name,
    params: t.model.numParams(),
    vocabSize: t.tokenizer.vocabSize,
    steps,
    msPerStep,
    stepsPerSec: 1000 / msPerStep,
    trainTokensPerSec: (1000 / msPerStep) * cfg.batchSize * cfg.blockSize,
    genTokensPerSec: (nGen * 1000) / genMs,
    lossStart,
    lossEnd,
  }
}
