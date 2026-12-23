/**
 * The course's small-model engine. Lessons and widgets import from "@/engine".
 * Pure TypeScript, no runtime dependencies; runs in the browser (main thread or worker) and in Node.
 * See docs/AUTHORING.md, section 引擎.
 */
export { Rng, rng } from "./rng.ts"
export { Value, ScalarMLP, Neuron, topoOrder, traceGraph, backwardSteps } from "./scalar.ts"
export type { Graph, GraphNode, GraphEdge, BackwardStep, ScalarOp } from "./scalar.ts"
export { Tensor, param, tensor, zeros, noGrad, isGradEnabled, topoSort } from "./tensor.ts"
export {
  linear,
  add,
  embedding,
  takeRows,
  layerNorm,
  gelu,
  relu,
  tanh,
  sigmoid,
  softmax,
  softmaxRow,
  crossEntropy,
  mse,
  bceWithLogits,
  causalSelfAttention,
} from "./ops.ts"
export type { Attention } from "./ops.ts"
export { attentionHead, dot, matVec, softmaxVec } from "./attention-head.ts"
export type { HeadResult, Vec, Mat } from "./attention-head.ts"
export { Linear, MLP } from "./nn.ts"
export type { Activation } from "./nn.ts"
export { SGD, AdamW, sgdStep, clipGradNorm } from "./optim.ts"
export type { Optimizer, ParamGroup, SGDOptions, AdamWOptions } from "./optim.ts"
export { GPT, countParams } from "./gpt.ts"
export type { GPTConfig, GPTTrace, LayerTrace, ForwardOptions, ForwardResult } from "./gpt.ts"
export { nextTokenDistribution, sampleNext } from "./sampling.ts"
export type { SamplingOptions } from "./sampling.ts"
export { CharTokenizer } from "./tokenizer.ts"
export { getBatch, syntheticCorpus, moons, circles, spirals } from "./data.ts"
export type { Batch, Points } from "./data.ts"
export { saveWeights, loadWeights } from "./serialize.ts"
export type { WeightsHeader, LoadedWeights } from "./serialize.ts"
export { GPTTrainer } from "./train.ts"
export type { TrainConfig, TrainerSetup } from "./train.ts"
export { createTrainerHost } from "./worker/host.ts"
export type { TrainerRequest, TrainerEvent, TrainerStatus, RunOptions } from "./worker/protocol.ts"
export { useTrainer } from "./useTrainer.ts"
export type { TrainerState, UseTrainerOptions } from "./useTrainer.ts"
export { BpeTrainer, Bpe, BYTE_VOCAB, splitChunks, pairStats, pairKey, mergeChunk, mergeChunks, tokenCount, bestPair, greedyMerges, viewToken, utf8, hex } from "./bpe.ts"
export type { Symbols, PairStat, GreedyStep, Merge, TokenView } from "./bpe.ts"
export { rotate2, ropeDot } from "./rope.ts"
export type { Vec2 } from "./rope.ts"
export * from "./rl-bandit.ts"
export * from "./rl-grid.ts"
export * from "./rl-pg.ts"
export * from "./rl-hack.ts"
export { bm25, charTokens, topHits } from "./bm25.ts"
export type { Bm25Options } from "./bm25.ts"
