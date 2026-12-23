/*
 * post-training: the one fine-tuning task of the chapter. The small GPT of pretraining/train-gpt (pretrained on
 * couplets) learns a chat template 「<问>字<答>联句<完>」: write a couplet that starts with the asked character.
 * The template's three tokens are new rows of the token table. Loss is counted on the answer only.
 * Whether an answer is right is decided by a program (follows). Widgets, worker, scripts, film and tests all
 * call these functions; no DOM, runs in Node.
 */
import { GPT } from "../../engine/gpt.ts"
import { crossEntropy, takeRows } from "../../engine/ops.ts"
import { AdamW, clipGradNorm } from "../../engine/optim.ts"
import { rng, type Rng } from "../../engine/rng.ts"
import { noGrad } from "../../engine/tensor.ts"
import { corpusStats } from "../pretraining/train-gpt-core.ts"
import { unpackModel, type PackedGPT } from "../pretraining/train-gpt-pack.ts"

/** The three template tokens, kept as private-use characters so a packed model's `chars` stays one code point each. */
export const Q = "\uE000"
export const A = "\uE001"
export const END = "\uE002"
export const SPECIAL = [Q, A, END] as const
export const SPECIAL_NAMES: Record<string, string> = { [Q]: "<问>", [A]: "<答>", [END]: "<完>" }
export const show = (ch: string) => SPECIAL_NAMES[ch] ?? (ch === "\n" ? "↵" : ch)

/** The characters the page lets the reader ask for. All of them start some training couplets. */
export const TOPICS = Array.from("月山风云花春人水秋夜")
/** <问> 字 <答> + twelve characters + <完> */
export const SEQ = 16
/** positions whose next token is the answer (from <答> to the 「。」) */
export const ANSWER_FROM = 2
export const BATCH = 16
export const LR = 0.003
export const STEPS = 400
export const EVAL_EVERY = 25
export const SEED = 1
export const EVAL_SEED = 9
/** answers asked per topic when a model is judged */
export const PER_TOPIC = 6
/** Challenge: share of asked characters obeyed */
export const GOAL_FOLLOW = 0.8
export const DATA_SIZES = [16, 100, 913] as const

export interface Task {
  /** the base model's characters, then the three template tokens */
  chars: string[]
  id: (ch: string) => number
  /** training couplets of the base model's corpus: the fine-tuning data is drawn from these */
  lines: string[]
  /** characters of the vocabulary that start no training couplet: instructions fine-tuning never shows */
  unseen: string[]
}

export function makeTask(baseChars: string, corpus: string): Task {
  const chars = [...Array.from(baseChars).filter((c) => !(SPECIAL as readonly string[]).includes(c)), ...SPECIAL]
  const index = new Map(chars.map((c, i) => [c, i]))
  const stats = corpusStats(corpus)
  const starts = new Set(stats.trainLines.map((l) => Array.from(l)[0]))
  const unseen = chars.filter((c) => /\p{Script=Han}/u.test(c) && !starts.has(c))
  return { chars, id: (c) => index.get(c)!, lines: stats.trainLines, unseen }
}

/** The fine-tuning examples: `n` couplets (a fixed shuffle), each asked for by its first character. */
export function examples(task: Pick<Task, "lines">, n: number): string[] {
  const all = rng(3).shuffle([...task.lines])
  return all.slice(0, Math.min(n, all.length))
}

/** One training sequence as token ids. */
export function sequence(task: Task, line: string): number[] {
  const cs = Array.from(line)
  return [Q, cs[0], A, ...cs, END].map(task.id)
}

/** The base model with three more rows in its token table (small random numbers); everything else copied. */
export function widen(base: GPT, vocabSize: number): GPT {
  const model = new GPT({ ...base.config, vocabSize }, rng(5))
  const from = base.parameters()
  model.parameters().forEach((p, i) => p.data.set(from[i].data.subarray(0, Math.min(from[i].data.length, p.data.length))))
  return model
}

export function startModel(packed: PackedGPT, task: Task): GPT {
  return widen(unpackModel(packed), task.chars.length)
}

/** A batch of training sequences: inputs, and the rows and targets that the loss counts (the answer only). */
export function makeBatch(task: Task, lines: readonly string[], size: number, r: Rng) {
  const T = SEQ - 1
  const x = new Int32Array(size * T)
  const rows: number[] = []
  const y: number[] = []
  for (let b = 0; b < size; b++) {
    const s = sequence(task, lines[r.int(lines.length)])
    for (let t = 0; t < T; t++) x[b * T + t] = s[t]
    for (let t = ANSWER_FROM; t < T; t++) {
      rows.push(b * T + t)
      y.push(s[t + 1])
    }
  }
  return { x, T, rows: Int32Array.from(rows), y }
}

/** Ordinary fine-tuning: the pretraining optimizer and loss, on question–answer sequences, every parameter free. */
export class SftTrainer {
  step = 0
  readonly model: GPT
  private readonly task: Task
  private readonly lines: string[]
  private readonly r: Rng
  private readonly opt: AdamW

  constructor(task: Task, model: GPT, nData: number, seed = SEED) {
    this.task = task
    this.model = model
    this.lines = examples(task, nData)
    this.r = rng(seed)
    this.opt = new AdamW(model.paramGroups(0), { lr: LR, beta1: 0.9, beta2: 0.99, weightDecay: 0 })
  }

  evaluate(topics: readonly string[] = TOPICS): Judged {
    return judge(this.task, this.model, topics, PER_TOPIC, EVAL_SEED, this.lines)
  }

  trainStep(): number {
    const { x, T, rows, y } = makeBatch(this.task, this.lines, BATCH, this.r)
    const { logits } = this.model.forward(x, BATCH, T)
    const loss = crossEntropy(takeRows(logits, rows), y)
    this.opt.zeroGrad()
    loss.backward()
    clipGradNorm(this.model.parameters(), 1)
    this.opt.step()
    this.step++
    return loss.item()
  }
}

/** The model's answer to 「<问>ch<答>」: the text up to <完> (at most 13 tokens). */
export function ask(task: Task, model: GPT, ch: string, r: Rng): string {
  const stop = task.id(END)
  const ids = [Q, ch, A].map(task.id)
  return noGrad(() => {
    let out = ""
    for (let i = 0; i < 13; i++) {
      const next = model.generate(ids, 1, r)[0]
      if (next === stop) break
      ids.push(next)
      out += task.chars[next]
    }
    return out
  })
}

export const isCouplet = (text: string) => /^\p{Script=Han}{5}，\p{Script=Han}{5}。$/u.test(text)

/** 听话: a well-formed couplet that starts with the asked character. */
export function follows(ch: string, answer: string): boolean {
  return isCouplet(answer) && answer.startsWith(ch)
}

export interface Judged {
  asked: number
  follow: number
  /** share that are well-formed couplets, whatever they start with */
  form: number
  /** share that are a training couplet word for word */
  copied: number
  answers: { ch: string; text: string }[]
}

export function judge(task: Task, model: GPT, topics: readonly string[] = TOPICS, per = PER_TOPIC, seed = EVAL_SEED, lines = task.lines): Judged {
  const r = rng(seed)
  const answers = topics.flatMap((ch) => Array.from({ length: per }, () => ({ ch, text: ask(task, model, ch, r) })))
  return scoreAnswers(answers, new Set(lines))
}

export function scoreAnswers(answers: Judged["answers"], training: ReadonlySet<string>): Judged {
  const n = answers.length
  return {
    asked: n,
    follow: answers.filter((a) => follows(a.ch, a.text)).length / n,
    form: answers.filter((a) => isCouplet(a.text)).length / n,
    copied: answers.filter((a) => training.has(a.text)).length / n,
    answers,
  }
}

export function copyCounts(answers: Judged["answers"], training: ReadonlySet<string>) {
  const good = answers.filter((a) => follows(a.ch, a.text))
  return { obedient: good.length, matches: good.filter((a) => training.has(a.text)).length }
}

/** Instructions never shown in fine-tuning: a fixed handful of characters no training couplet starts with. */
export const unseenTopics = (task: Task, n = 20) => rng(4).shuffle([...task.unseen]).slice(0, n)
