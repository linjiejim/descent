/*
 * post-training/preference: DPO on the fine-tuned small GPT of post-training/sft. A preference pair is two answers
 * to the same request, one marked better. DPO aims to increase the preferred-to-rejected probability ratio, measured against a
 * frozen copy of the model it starts from (the reference):
 *   loss = −log σ( β·[(log p(w) − log p_ref(w)) − (log p(l) − log p_ref(l))] )
 * Widgets, worker, scripts, film and tests share these functions.
 */
import { GPT } from "../../engine/gpt.ts"
import { softmaxRow } from "../../engine/ops.ts"
import { AdamW, clipGradNorm } from "../../engine/optim.ts"
import { rng } from "../../engine/rng.ts"
import { ANSWER_FROM, A, END, Q, SEQ, TOPICS, ask, follows, type Task } from "./sft-core.ts"

export const BETA = 0.5
export const DPO_LR = 0.0002
export const DPO_STEPS = 30
/** pairs the reader labels */
export const HAND_PAIRS = 10
export const PAIR_BATCH = 10

/** Two tastes a program can apply: which characters it likes to see (the asked first character is not counted). */
export const TASTES = {
  scene: { label: "爱写景", chars: "山水月风云花春秋雪江河海树林松草天日石泉霜露雨烟" },
  people: { label: "爱写人", chars: "人客君心相思别老归家身我谁知见闻吟言语游行" },
} as const
export type Taste = keyof typeof TASTES

export const countOf = (taste: Taste, answer: string) => Array.from(answer).slice(1).filter((c) => TASTES[taste].chars.includes(c)).length

export interface Pair {
  ch: string
  a: string
  b: string
}

/** A pair with the verdict: `w` the preferred answer, `l` the other. */
export interface Choice {
  ch: string
  w: string
  l: string
}

/** Pairs of different, obedient answers, the topics taken in turn. */
export function makePairs(task: Task, model: GPT, n: number, seed: number): Pair[] {
  const r = rng(seed)
  const out: Pair[] = []
  const answer = (ch: string) => {
    for (let k = 0; k < 40; k++) {
      const t = ask(task, model, ch, r)
      if (follows(ch, t)) return t
    }
    return null
  }
  for (let i = 0; out.length < n && i < n * 4; i++) {
    const ch = TOPICS[i % TOPICS.length]
    const a = answer(ch)
    const b = answer(ch)
    if (a && b && a !== b) out.push({ ch, a, b })
  }
  return out
}

/** Label pairs by a taste: more liked characters wins; ties are dropped. */
export function labelByRule(pairs: readonly Pair[], taste: Taste): Choice[] {
  return pairs.flatMap(({ ch, a, b }) => {
    const d = countOf(taste, a) - countOf(taste, b)
    return d === 0 ? [] : [d > 0 ? { ch, w: a, l: b } : { ch, w: b, l: a }]
  })
}

const T = SEQ - 1

/** ids of 「<问>ch<答>answer<完>」 without its last token (input), and the targets of the answer positions */
function row(task: Task, ch: string, answer: string) {
  const s = [Q, ch, A, ...Array.from(answer), END].map(task.id)
  if (s.length !== SEQ) throw new Error(`answer must be a couplet: ${answer}`)
  return s
}

/** Log probability of each answer (all of them couplets), and the softmax rows needed for the gradient. */
function logProbs(task: Task, model: GPT, items: readonly { ch: string; text: string }[]) {
  const B = items.length
  const seqs = items.map((i) => row(task, i.ch, i.text))
  const x = new Int32Array(B * T)
  seqs.forEach((s, b) => x.set(s.slice(0, T), b * T))
  const { logits } = model.forward(x, B, T)
  const V = model.config.vocabSize
  const probs = new Float32Array(B * T * V)
  const lp = seqs.map((s, b) => {
    let total = 0
    for (let t = ANSWER_FROM; t < T; t++) {
      softmaxRow(logits.data, probs, (b * T + t) * V, V)
      total += Math.log(probs[(b * T + t) * V + s[t + 1]] + 1e-30)
    }
    return total
  })
  return { logits, probs, seqs, lp }
}

export function answerLogProbs(task: Task, model: GPT, items: readonly { ch: string; text: string }[]): number[] {
  return logProbs(task, model, items).lp
}

export function copyModel(model: GPT): GPT {
  const c = new GPT(model.config, rng(0))
  c.loadStateDict(model.stateDict())
  return c
}

export class DpoTrainer {
  step = 0
  private readonly task: Task
  private readonly model: GPT
  private readonly choices: readonly Choice[]
  private readonly ref: { w: number; l: number }[]
  private readonly opt: AdamW
  private at = 0

  constructor(task: Task, model: GPT, choices: readonly Choice[], lr: number = DPO_LR) {
    this.task = task
    this.model = model
    this.choices = choices
    // the reference is the model as it starts: its log probabilities never change, so they are computed once
    this.ref = choices.map((c) => {
      const [w, l] = answerLogProbs(task, model, [{ ch: c.ch, text: c.w }, { ch: c.ch, text: c.l }])
      return { w, l }
    })
    this.opt = new AdamW(model.paramGroups(0), { lr, beta1: 0.9, beta2: 0.99, weightDecay: 0 })
  }

  /** One step on the next PAIR_BATCH pairs; returns their mean loss. */
  trainStep(): number {
    const n = Math.min(PAIR_BATCH, this.choices.length)
    const picks = Array.from({ length: n }, () => this.at++ % this.choices.length)
    const items = picks.flatMap((i) => [
      { ch: this.choices[i].ch, text: this.choices[i].w },
      { ch: this.choices[i].ch, text: this.choices[i].l },
    ])
    for (const p of this.model.parameters()) p.zeroGrad()
    const { logits, probs, seqs, lp } = logProbs(this.task, this.model, items)
    const V = this.model.config.vocabSize
    const seed = new Float32Array(logits.size)
    let loss = 0
    picks.forEach((i, k) => {
      const z = BETA * (lp[2 * k] - this.ref[i].w - (lp[2 * k + 1] - this.ref[i].l))
      loss += Math.log1p(Math.exp(-z)) / n
      const g = (BETA * (1 / (1 + Math.exp(z)))) / n // −∂loss/∂z, times β
      for (const [b, sign] of [[2 * k, -g], [2 * k + 1, g]] as const)
        for (let t = ANSWER_FROM; t < T; t++) {
          const at = (b * T + t) * V
          // ∂ log p(target) / ∂logits = onehot − p
          for (let v = 0; v < V; v++) seed[at + v] -= sign * probs[at + v]
          seed[at + seqs[b][t + 1]] += sign
        }
    })
    logits.backward(seed)
    clipGradNorm(this.model.parameters(), 1)
    this.opt.step()
    this.step++
    return loss
  }
}

export interface Measured {
  follow: number
  /** liked characters per obedient answer, for each taste */
  scene: number
  people: number
}

/** What one DPO run did: on the pairs it was trained on, and on fresh answers. */
export interface DpoResult {
  /** per pair, log p(preferred) − log p(other), before and after */
  margins: { before: number; after: number }[]
  before: Measured
  after: Measured
}

export function margins(task: Task, model: GPT, choices: readonly Choice[]): number[] {
  return choices.map((c) => {
    const [w, l] = answerLogProbs(task, model, [{ ch: c.ch, text: c.w }, { ch: c.ch, text: c.l }])
    return w - l
  })
}

export function runDpo(task: Task, model: GPT, choices: readonly Choice[]): DpoResult {
  const before = measure(task, model)
  const was = margins(task, model, choices)
  const trainer = new DpoTrainer(task, model, choices)
  while (trainer.step < DPO_STEPS) trainer.trainStep()
  const now = margins(task, model, choices)
  return { margins: was.map((b, i) => ({ before: b, after: now[i] })), before, after: measure(task, model) }
}

export function preferenceCounts(margins: DpoResult["margins"]) {
  return {
    won: margins.filter((m) => m.after > 0).length,
    increased: margins.filter((m) => m.after > m.before).length,
  }
}

export const PER_TOPIC = 12
export const QUESTIONS = TOPICS.length * PER_TOPIC
export const obedientCount = (follow: number) => Math.round(follow * QUESTIONS)

/** 120 fresh answers: how often the request is obeyed, and what the obedient ones are made of. */
export function measure(task: Task, model: GPT, per = PER_TOPIC, seed = 21): Measured {
  const r = rng(seed)
  const all = TOPICS.flatMap((ch) => Array.from({ length: per }, () => ({ ch, text: ask(task, model, ch, r) })))
  const good = all.filter((a) => follows(a.ch, a.text))
  const mean = (t: Taste) => (good.length ? good.reduce((s, a) => s + countOf(t, a.text), 0) / good.length : 0)
  return { follow: good.length / all.length, scene: mean("scene"), people: mean("people") }
}
