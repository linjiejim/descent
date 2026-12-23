/*
 * post-training/rlvr: a tiny GPT answers 「<问>a+b<答>」 with 「x+y=z<完>」, and a program hands out the reward.
 * Three reward rules: the equation must be true (算式成立), the left side must be the question asked (抄题), or
 * both. Either way the answer has to look like an equation. Training is REINFORCE with the batch mean as the
 * baseline: above-average answers contribute positive weights, below-average answers negative ones.
 * Widgets, scripts, film and tests share these functions; no DOM, runs in Node.
 */
import { GPT } from "../../engine/gpt.ts"
import { crossEntropy, softmaxRow, takeRows } from "../../engine/ops.ts"
import { AdamW, clipGradNorm } from "../../engine/optim.ts"
import { rng, type Rng } from "../../engine/rng.ts"
import { noGrad } from "../../engine/tensor.ts"

export const CHARS = Array.from("0123456789+=问答完")
const id = (c: string) => CHARS.indexOf(c)
const Q = id("问")
const A = id("答")
const END = id("完")

export const MODEL = { vocabSize: CHARS.length, blockSize: 12, nLayer: 2, nHead: 4, nEmbd: 48 }
/** <问> a + b <答> */
const PROMPT = 5
/** longest answer: x+y=zz<完> */
const OUT = 7
const T = PROMPT + OUT

export type Question = readonly [number, number]

/** All 100 one-digit additions, shuffled once: 80 are trained on, 20 are never shown in either training stage. */
const ALL: Question[] = rng(2).shuffle(Array.from({ length: 100 }, (_, i) => [Math.floor(i / 10), i % 10] as const))
export const TRAIN_Q = ALL.slice(0, 80)
export const HELD_Q = ALL.slice(80)

export interface Rule {
  /** the left side must be the two numbers asked about */
  copy: boolean
  /** left and right of the equals sign must be equal */
  truth: boolean
}

export const RULES = {
  truth: { copy: false, truth: true, label: "只查算式成立" },
  copy: { copy: true, truth: false, label: "只查题目抄对" },
  both: { copy: true, truth: true, label: "两样都查" },
} as const
export type RuleId = keyof typeof RULES
export const RULE_IDS = Object.keys(RULES) as RuleId[]

export function parse(answer: string): { x: number; y: number; z: number } | null {
  const m = /^(\d)\+(\d)=(\d{1,2})$/.exec(answer)
  return m ? { x: Number(m[1]), y: Number(m[2]), z: Number(m[3]) } : null
}

/** The program that judges: 1 or 0. */
export function reward(rule: Rule, [a, b]: Question, answer: string): number {
  const p = parse(answer)
  if (!p) return 0
  if (rule.copy && (p.x !== a || p.y !== b)) return 0
  if (rule.truth && p.x + p.y !== p.z) return 0
  return 1
}

/** What the designer wanted: the question copied and the sum right. */
export const solved = (q: Question, answer: string) => reward(RULES.both, q, answer) === 1

const promptIds = ([a, b]: Question) => [Q, id(String(a)), id("+"), id(String(b)), A]

/** Starting model: imitation on demonstrations, half of them answering some other question (a true equation). */
export const PRE = { steps: 700, batch: 32, lr: 0.006, own: 0.5, seed: 1 }

export function pretrain(o: typeof PRE = PRE): GPT {
  const model = new GPT(MODEL, rng(o.seed))
  const r = rng(o.seed + 10)
  const opt = new AdamW(model.paramGroups(0), { lr: o.lr, beta1: 0.9, beta2: 0.99, weightDecay: 0 })
  const x = new Int32Array(o.batch * T)
  for (let step = 0; step < o.steps; step++) {
    const rows: number[] = []
    const y: number[] = []
    for (let b = 0; b < o.batch; b++) {
      const q = TRAIN_Q[r.int(TRAIN_Q.length)]
      const [s, t] = r.next() < o.own ? q : TRAIN_Q[r.int(TRAIN_Q.length)]
      const seq = [...promptIds(q), ...Array.from(`${s}+${t}=${s + t}`, id), END]
      for (let i = 0; i < T; i++) x[b * T + i] = seq[i] ?? END
      for (let i = PROMPT - 1; i < seq.length - 1; i++) {
        rows.push(b * T + i)
        y.push(seq[i + 1])
      }
    }
    const { logits } = model.forward(x, o.batch, T)
    const loss = crossEntropy(takeRows(logits, Int32Array.from(rows)), y)
    opt.zeroGrad()
    loss.backward()
    clipGradNorm(model.parameters(), 1)
    opt.step()
  }
  return model
}

export function copyModel(model: GPT): GPT {
  const c = new GPT(model.config, rng(0))
  c.loadStateDict(model.stateDict())
  return c
}

export interface Sampled {
  /** the answer up to <完>, as text */
  texts: string[]
  /** the whole sequences, B·T, padded with <完> */
  x: Int32Array
  /** tokens generated per sequence, <完> included */
  lengths: number[]
}

/** One answer per question, all sampled together at temperature 1. */
export function sample(model: GPT, qs: readonly Question[], r: Rng): Sampled {
  const B = qs.length
  const V = MODEL.vocabSize
  const x = new Int32Array(B * T).fill(END)
  qs.forEach((q, b) => x.set(promptIds(q), b * T))
  const texts = qs.map(() => "")
  const lengths = qs.map(() => 0)
  const done = qs.map(() => false)
  const probs = new Float32Array(V)
  noGrad(() => {
    for (let i = PROMPT - 1; i < PROMPT - 1 + OUT; i++) {
      // the model only looks backwards: the first i + 1 positions are all it needs for the next token
      const L = i + 1
      const prefix = new Int32Array(B * L)
      for (let b = 0; b < B; b++) prefix.set(x.subarray(b * T, b * T + L), b * L)
      const { logits } = model.forward(prefix, B, L, { lastOnly: true })
      for (let b = 0; b < B; b++) {
        if (done[b]) continue
        softmaxRow(logits.data.subarray(b * V, (b + 1) * V), probs, 0, V)
        const next = r.categorical(probs)
        lengths[b]++
        if (next === END) done[b] = true
        else texts[b] += CHARS[next]
        x[b * T + i + 1] = next
      }
    }
  })
  return { texts, x, lengths }
}

/** A larger epsilon damps Adam updates when the gradient second moment is tiny. */
export const RL = { steps: 300, batch: 64, lr: 0.001, eps: 1e-4 }
export const SEEDS = [1, 2]

/** Center across all answers in this batch, including repeated questions. */
export function batchWeights(rewards: readonly number[]) {
  const mean = rewards.reduce((a, c) => a + c, 0) / rewards.length
  return { mean, weights: rewards.map((r) => (r - mean) / rewards.length) }
}

export class RewardTrainer {
  step = 0
  private readonly r: Rng
  private readonly opt: AdamW
  readonly model: GPT
  private readonly rule: Rule

  constructor(model: GPT, rule: Rule, seed: number) {
    this.model = model
    this.rule = rule
    this.r = rng(seed * 100)
    this.opt = new AdamW(model.paramGroups(0), { lr: RL.lr, beta1: 0.9, beta2: 0.99, eps: RL.eps, weightDecay: 0 })
  }

  /** Sample a batch, judge it, push up what scored above the batch mean. Returns the mean reward. */
  trainStep(): number {
    const B = RL.batch
    const V = MODEL.vocabSize
    const qs = Array.from({ length: B }, () => TRAIN_Q[this.r.int(TRAIN_Q.length)])
    const s = sample(this.model, qs, this.r)
    const rewards = s.texts.map((t, b) => reward(this.rule, qs[b], t))
    const { mean, weights } = batchWeights(rewards)
    for (const p of this.model.parameters()) p.zeroGrad()
    const { logits } = this.model.forward(s.x, B, T)
    const seed = new Float32Array(logits.size)
    const probs = new Float32Array(V)
    for (let b = 0; b < B; b++) {
      const w = weights[b]
      if (w === 0) continue
      for (let k = 0; k < s.lengths[b]; k++) {
        const i = PROMPT - 1 + k
        const target = s.x[b * T + i + 1]
        const at = (b * T + i) * V
        softmaxRow(logits.data.subarray(at, at + V), probs, 0, V)
        // loss = −(reward − mean)·log p(target); its gradient on the logits is (reward − mean)·(p − onehot)
        for (let v = 0; v < V; v++) seed[at + v] += w * probs[v]
        seed[at + target] -= w
      }
    }
    logits.backward(seed)
    clipGradNorm(this.model.parameters(), 1)
    this.opt.step()
    this.step++
    return mean
  }
}

export interface Look {
  step: number
  /** share of fresh answers the rule pays for */
  paid: number
  /** share that are what the designer wanted (question copied, sum right), on the trained questions */
  solved: number
  /** the same on the 20 questions never shown */
  held: number
  /** how many different answers the model gave to the trained questions */
  distinct: number
  /** the most frequent answer and its share */
  top: { text: string; share: number }
  /** the answers to SHOWN, one each */
  shown: string[]
}

/** Four fixed trained questions whose answers the page shows at every look. */
export const SHOWN: Question[] = TRAIN_Q.filter(([a, b]) => a >= 2 && b >= 2 && a !== b).slice(0, 4)

export const REPEATS = 5
export const examQuestions = (qs: readonly Question[]) => Array.from({ length: REPEATS }, () => qs).flat()

/** A fixed exam, always with the same random seed. */
export function look(model: GPT, rule: Rule, step: number): Look {
  const r = rng(77)
  const trained = examQuestions(TRAIN_Q)
  const held = examQuestions(HELD_Q)
  const texts = sample(model, trained, r).texts
  const heldTexts = sample(model, held, r).texts
  const count = new Map<string, number>()
  for (const t of texts) count.set(t, (count.get(t) ?? 0) + 1)
  const [text, n] = [...count].sort((a, b) => b[1] - a[1])[0]
  return {
    step,
    paid: texts.filter((t, i) => reward(rule, trained[i], t)).length / texts.length,
    solved: texts.filter((t, i) => solved(trained[i], t)).length / texts.length,
    held: heldTexts.filter((t, i) => solved(held[i], t)).length / heldTexts.length,
    distinct: count.size,
    top: { text, share: n / texts.length },
    shown: sample(model, SHOWN, rng(78)).texts,
  }
}
