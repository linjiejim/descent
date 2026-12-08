// relative, not "@/engine": scripts/data/training/debugging-runs.ts runs this file in plain Node
import { AdamW, MLP, crossEntropy, noGrad, relu, rng, spirals, tensor, type Tensor } from "../../engine/index.ts"

/*
 * 训练诊断 (training/debugging): every run this lesson shows, trained by the course engine on one dataset.
 *
 * The task: two spirals wound round each other, a point's class is which spiral it is on. A small network
 * (2 inputs → two hidden ReLU layers → 2 class scores) learns it with Adam (the engine's AdamW, weight decay 0)
 * and the mean cross-entropy, one step on all the training points at a time (no mini-batches, so the curves are
 * smooth and a seed gives the same curve every time). Training loss is recorded at every step, before that step's
 * update; validation loss every EVAL_EVERY steps, on points the updates never see.
 *
 * A run is advanced a few steps at a time (Run.advance), so a widget can train without freezing the page: it asks
 * for steps until its time slice is used up, draws, and comes back. The film and the lesson's numbers use the same
 * runs to the end (runTo).
 */

/** How the data is made: `spirals(600, 0.08, rng(3))` from the engine; the first 400 points train, the rest check. */
export const DATA_RECIPE = { total: 600, train: 400, val: 200, noise: 0.08, seed: 3 } as const

export interface Split {
  points: [number, number][]
  labels: number[]
}

function makeData(): { train: Split; val: Split } {
  const { total, train, noise, seed } = DATA_RECIPE
  const all = spirals(total, noise, rng(seed))
  return {
    train: { points: all.points.slice(0, train), labels: all.labels.slice(0, train) },
    val: { points: all.points.slice(train), labels: all.labels.slice(train) },
  }
}

export const DATA = makeData()

/** Where the points lie, rounded out: the frame the decision map draws. */
export const BOX = { x: [-1.25, 1.25] as [number, number], y: [-1.25, 1.25] as [number, number] }

/** −ln ½: the loss of a network that gives every point 50 / 50 (an untrained one whose outputs are near even does about this). */
export const CHANCE = Math.log(2)

/** Validation loss is computed every this many steps. */
export const EVAL_EVERY = 10

/** The seed the labels are shuffled with in the 数据有错 case. */
export const SHUFFLE_SEED = 99

/** The seed every network's starting weights are drawn with (PyTorch's default nn.Linear init, engine Linear). */
export const INIT_SEED = 1

export interface Setup {
  /** Adam's learning rate */
  lr: number
  /** neurons in each of the two hidden layers */
  width: number
  /** updates to make */
  steps: number
  /** train on the first `trainN` training points only (default all 400) */
  trainN?: number
  /** the training labels shuffled among the points (a data bug): the validation labels stay right */
  shuffled?: boolean
  /** seed for the starting weights (default INIT_SEED) */
  seed?: number
}

/** The setting that trains well: the cure most cases come back to. */
export const RECIPE: Setup = { lr: 0.005, width: 16, steps: 600 }

const asTensor = (pts: [number, number][]) => tensor(Float32Array.from(pts.flat()), [pts.length, 2])

const VAL_X = asTensor(DATA.val.points)

/** A network the shape this lesson uses: 2 → width → width → 2, ReLU between, seeded. */
export function makeNet(width: number, seed = INIT_SEED): MLP {
  return new MLP([2, width, width, 2], rng(seed), "relu")
}

/** The training labels a setup trains on (shuffled if it says so). */
export function trainLabels(s: Setup): number[] {
  const n = s.trainN ?? DATA_RECIPE.train
  const labels = DATA.train.labels.slice(0, n)
  return s.shuffled ? rng(SHUFFLE_SEED).shuffle(labels) : labels
}

export function lossOn(net: MLP, X: Tensor, labels: number[]): number {
  return noGrad(() => crossEntropy(net.forward(X), labels).data[0])
}

/** The share of `split`'s points whose larger class score is the right class. */
export function accuracy(net: MLP, split: Split): number {
  const out = noGrad(() => net.forward(asTensor(split.points)).data)
  let right = 0
  for (let i = 0; i < split.labels.length; i++) if ((out[2 * i + 1] > out[2 * i] ? 1 : 0) === split.labels[i]) right++
  return right / split.labels.length
}

/** For each hidden layer, which neurons output 0 on every one of `points` (a ReLU that never fires). */
export function deadNeuronIdx(net: MLP, points: [number, number][]): number[][] {
  return noGrad(() => {
    let h = asTensor(points)
    const out: number[][] = []
    net.layers.slice(0, -1).forEach((layer) => {
      h = relu(layer.forward(h))
      const W = layer.W.shape[0]
      const dead: number[] = []
      for (let j = 0; j < W; j++) {
        let fires = false
        for (let n = 0; n < points.length && !fires; n++) if (h.data[n * W + j] > 0) fires = true
        if (!fires) dead.push(j)
      }
      out.push(dead)
    })
    return out
  })
}

/** For each hidden layer, how many neurons output 0 on every one of `points`. */
export const deadNeurons = (net: MLP, points: [number, number][]): number[] => deadNeuronIdx(net, points).map((d) => d.length)

/** P(class 1) at (x, y): the network's two scores through softmax. */
export function probAt(net: MLP, x: number, y: number): number {
  const o = noGrad(() => net.forward(tensor([x, y], [1, 2])).data)
  return 1 / (1 + Math.exp(o[0] - o[1]))
}

/** P(class 1) on an (n + 1) × (n + 1) grid over BOX, row j from the bottom (y = BOX.y[0]) up. One forward pass. */
export function probGrid(net: MLP, n: number): Float64Array {
  const pts: [number, number][] = []
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) pts.push([BOX.x[0] + ((BOX.x[1] - BOX.x[0]) * i) / n, BOX.y[0] + ((BOX.y[1] - BOX.y[0]) * j) / n])
  const o = noGrad(() => net.forward(asTensor(pts)).data)
  const p = new Float64Array(pts.length)
  for (let k = 0; k < pts.length; k++) p[k] = 1 / (1 + Math.exp(o[2 * k] - o[2 * k + 1]))
  return p
}

/** A training run, advanced a few steps at a time. */
export class Run {
  readonly setup: Required<Setup>
  readonly net: MLP
  private readonly opt: AdamW
  private readonly X: Tensor
  private readonly y: number[]
  /** steps taken so far */
  step = 0
  /** training loss at step 0, 1, … (each before that step's update; the last is after the final update) */
  readonly train: number[] = []
  /** validation loss at step 0, EVAL_EVERY, 2·EVAL_EVERY, … */
  readonly val: number[] = []
  /** the loss stopped being a finite number */
  diverged = false

  constructor(setup: Setup) {
    this.setup = { trainN: DATA_RECIPE.train, shuffled: false, seed: INIT_SEED, ...setup }
    this.net = makeNet(this.setup.width, this.setup.seed)
    this.opt = new AdamW(this.net.parameters(), { lr: this.setup.lr, weightDecay: 0 })
    this.X = asTensor(DATA.train.points.slice(0, this.setup.trainN))
    this.y = trainLabels(this.setup)
  }

  /** Done: every step taken (and the loss after the last one recorded), or diverged. */
  get done(): boolean {
    return this.diverged || this.train.length > this.setup.steps
  }

  /** Take up to `n` steps. Returns how many were taken. */
  advance(n: number): number {
    let taken = 0
    while (taken < n && !this.done) {
      if (this.step % EVAL_EVERY === 0) this.val.push(lossOn(this.net, VAL_X, DATA.val.labels))
      this.opt.zeroGrad()
      const loss = crossEntropy(this.net.forward(this.X), this.y)
      const v = loss.data[0]
      this.train.push(v)
      if (!Number.isFinite(v)) {
        this.diverged = true
        break
      }
      if (this.step === this.setup.steps) break
      loss.backward()
      this.opt.step()
      this.step++
      taken++
    }
    return taken
  }

  /** Train for at most `ms` milliseconds of wall time. */
  advanceFor(ms: number, now: () => number = () => performance.now()): void {
    const until = now() + ms
    while (!this.done && now() < until) this.advance(5)
  }
}

/** A run trained to its last step. */
export function runTo(setup: Setup): Run {
  const r = new Run(setup)
  while (!r.done) r.advance(100)
  return r
}

const finished = new Map<string, Run>()
/** runTo, remembered: the same setup is trained once per page. */
export function finishedRun(setup: Setup): Run {
  let r = finished.get(finishedKey(setup))
  if (!r) finished.set(finishedKey(setup), (r = runTo(setup)))
  return r
}

function finishedKey(setup: Setup): string {
  const { lr, width, steps, trainN = DATA_RECIPE.train, shuffled = false, seed = INIT_SEED } = setup
  return JSON.stringify({ lr, width, steps, trainN, shuffled, seed })
}

export interface Summary {
  trainStart: number
  trainEnd: number
  valStart: number
  valEnd: number
  valMin: number
  /** the step at which validation loss was lowest */
  valMinStep: number
  /** the highest training loss and the step it was at */
  trainMax: number
  trainMaxStep: number
  valAcc: number
}

export function summarize(r: Run): Summary {
  const valMin = Math.min(...r.val)
  const trainMax = Math.max(...r.train)
  return {
    trainStart: r.train[0],
    trainEnd: r.train[r.train.length - 1],
    valStart: r.val[0],
    valEnd: r.val[r.val.length - 1],
    valMin,
    valMinStep: r.val.indexOf(valMin) * EVAL_EVERY,
    trainMax,
    trainMaxStep: r.train.indexOf(trainMax),
    valAcc: accuracy(r.net, DATA.val),
  }
}

// ── the five case notes ──────────────────────────────────────────────────────

export type Cause = "lrHigh" | "lrLow" | "small" | "overfit" | "data"

/** The diagnoses the reader picks from, in this order on the page. */
export const CAUSES: { id: Cause; label: string }[] = [
  { id: "lrHigh", label: "学习率太大" },
  { id: "lrLow", label: "学习率太小" },
  { id: "small", label: "模型太小" },
  { id: "overfit", label: "过拟合" },
  { id: "data", label: "数据有错" },
]

export interface Case {
  id: string
  /** what the page calls it */
  label: string
  setup: Setup
  cause: Cause
  /** the one change that cures it */
  cure: Setup
  /** the cure in words, for the button and the note */
  cureText: string
}

/** Every case trains this many steps, so their curves share one axis. */
export const CASE_STEPS = 600

/** 80 training points instead of 400, a wider network: the overfitting case. */
export const FEW_POINTS = 80

export const CASES: Case[] = [
  { id: "1", label: "病历一", setup: { lr: 0.0005, width: 16, steps: CASE_STEPS }, cause: "lrLow", cure: RECIPE, cureText: `学习率从 0.0005 调到 ${RECIPE.lr}` },
  { id: "2", label: "病历二", setup: { lr: 0.005, width: 32, steps: CASE_STEPS, trainN: FEW_POINTS }, cause: "overfit", cure: { lr: 0.005, width: 32, steps: CASE_STEPS }, cureText: `训练数据从 ${FEW_POINTS} 个点加到 ${DATA_RECIPE.train} 个` },
  { id: "3", label: "病历三", setup: { lr: 0.2, width: 16, steps: CASE_STEPS }, cause: "lrHigh", cure: RECIPE, cureText: `学习率从 0.2 调回 ${RECIPE.lr}` },
  { id: "4", label: "病历四", setup: { lr: 0.005, width: 16, steps: CASE_STEPS, shuffled: true }, cause: "data", cure: RECIPE, cureText: "把训练数据的标签改回和点对得上" },
  { id: "5", label: "病历五", setup: { lr: 0.005, width: 2, steps: CASE_STEPS }, cause: "small", cure: RECIPE, cureText: `每个隐藏层从 2 个神经元加到 ${RECIPE.width} 个` },
]

export const caseById = (id: string) => CASES.find((c) => c.id === id) ?? CASES[0]

// ── the reader's own network (the rescue, and 我的模型) ──────────────────────

/** The learning rates the rescue offers: the slider walks this list, so every value in the text can be picked exactly. */
export const LR_STEPS = [0.0001, 0.0003, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.3] as const
export const WIDTHS = [2, 4, 8, 16, 32] as const
export const STEP_RANGE = { min: 50, max: 1000, step: 50 }

/** Where the reader's experiment starts: a setting that trains too long for its learning rate, and overfits. */
export const RESCUE_START: Setup = { lr: 0.01, width: 32, steps: 1000 }

/** The rescue's goal, and what makes the network worth keeping: validation loss at the last step below this. */
export const RESCUE_GOAL = 0.1

// ── the runs the film draws (other settings than the cases, so the film does not answer them) ────────────────

/**
 * What the film shows for each shape, all from the same start: the recipe; a learning rate too small (0.0003); one
 * too large (0.1, which spikes and settles high, not the 0.2 the prediction asks about); a network too small (2 a
 * layer, at 0.01 so it levels off inside 600 steps); and the rescue's starting setting, trained too long.
 */
export const FILM_SETUPS = {
  healthy: RECIPE,
  slow: { lr: 0.0003, width: 16, steps: 600 },
  big: { lr: 0.1, width: 16, steps: 600 },
  small: { lr: 0.01, width: 2, steps: 600 },
  long: RESCUE_START,
  /** the training labels shuffled (a data bug), a width and rate the cases do not use */
  bug: { lr: 0.01, width: 32, steps: 600, shuffled: true },
} satisfies Record<string, Setup>

/** The check before training: 20 points only, should go nearly to zero; and the same 20 with shuffled labels. */
export const TINY: Setup = { ...RECIPE, trainN: 20, steps: 300 }
export const TINY_SHUFFLED: Setup = { ...TINY, shuffled: true }

// ── reading a run: what the notes say, from the run's own numbers ────────────

/** What a run looks like, in the five shapes this lesson teaches (and "ok"). */
export type Verdict = Cause | "ok" | "diverged" | "unclear"

/** How many steps at the end the "still falling" check looks over. */
export const TAIL = 100
/** The training loss counts as still falling when it dropped more than this over the last TAIL steps. */
export const STILL_FALLING = 0.02
/** The validation loss counts as turned back up when it is this far above its lowest. */
export const TURNED_UP = 0.03
/** Within this of the chance loss is "no better than guessing". */
export const NEAR_CHANCE = 0.01

/**
 * Which of the five shapes a finished run has. One rule per shape, checked in this order; the rules are the ones the
 * film and the text state, and debugging.test.tsx checks they give each case its cause.
 */
export function diagnose(r: Run): Verdict {
  if (r.diverged) return "diverged"
  const s = summarize(r)
  const n = r.train.length
  const tail = r.train[Math.max(0, n - 1 - TAIL)] - s.trainEnd
  // jumps up at the start, or ends up sitting at the chance loss
  if ((s.trainMaxStep <= 20 && s.trainMax > s.trainStart + 0.1) || Math.abs(s.trainEnd - CHANCE) < NEAR_CHANCE) return "lrHigh"
  if (s.valMin > CHANCE - NEAR_CHANCE && s.trainEnd < CHANCE - 2 * NEAR_CHANCE) return "data"
  if (s.valEnd - s.valMin > TURNED_UP && s.trainEnd < s.valMin) return "overfit"
  if (s.trainEnd > 0.3 && tail < STILL_FALLING) return "small"
  if (s.trainEnd > 0.1 && tail >= STILL_FALLING) return "lrLow"
  return s.valEnd < RESCUE_GOAL ? "ok" : "unclear"
}

/** What each diagnosis looks like on this data and network, in the words the film uses (clues, not proof). */
export const SIGNATURE: Record<Cause, string> = {
  lrHigh: "学习率太大的线索：训练损失一开始就往上蹿，之后降得很慢，甚至一直停在 0.693 附近。",
  lrLow: "学习率太小的线索：两条线都在往下，只是慢，走到最后一步还在降。",
  small: "模型太小的线索：两条线早早走平，停在高处，还挨得很近。",
  overfit: "过拟合的线索：训练损失降到很低，验证损失在某一步之后回升。",
  data: "数据有错的线索：训练损失在降，验证损失始终没低于 0.693。",
}

/**
 * For a wrong guess: the one clue that tells the guessed diagnosis from the right one. DISTINCTION[right][guess].
 * Written for the five fixed cases, so each line names what the right case shows and the guess would not.
 */
export const DISTINCTION: Record<Cause, Record<Cause, string>> = {
  lrHigh: {
    lrHigh: "",
    lrLow: "区分它们的是开头：学习率太小是一路缓缓往下，这份病历第 1 步就往上蹿，之后几乎不降。",
    small: "两条线都走平，这一点和模型太小一样；区分它们的是开头：这份病历第 1 步先蹿高，模型太小没有这一下。",
    overfit: "区分它们的是训练损失：过拟合要训练损失降到很低，这份病历的训练损失始终没降下去。",
    data: "区分它们的是训练损失：数据有错时训练损失照样在降，这份病历的训练损失第 1 步蹿高后一直没降。",
  },
  lrLow: {
    lrHigh: "区分它们的是开头：学习率太大会在开头往上蹿，这份病历没有蹿，一路往下。",
    lrLow: "",
    small: "区分它们的是结尾：模型太小的线早早走平，这份病历最后 100 步训练损失还在降。",
    overfit: "区分它们的是验证损失：过拟合的验证损失会回升，这份病历两条线一直往下，没有回升。",
    data: "区分它们的是验证损失：数据有错时验证损失停在 0.693 以上，这份病历的验证损失也在往下。",
  },
  small: {
    lrHigh: "区分它们的是开头：学习率太大会在开头往上蹿，这份病历没有这一下，是平稳走平。",
    lrLow: "区分它们的是结尾：学习率太小的线走到最后还在降，这份病历最后 100 步已经走平。",
    small: "",
    overfit: "区分它们的是训练损失：过拟合的训练损失降得很低，这份病历的训练损失停在高处，两条线挨得很近。",
    data: "区分它们的是两条线的距离：数据有错时训练损失降下去、验证损失不跟，这份病历两条线一起停在高处。",
  },
  overfit: {
    lrHigh: "区分它们的是开头和训练损失：这份病历没有往上蹿，训练损失降到了很低。",
    lrLow: "区分它们的是验证损失：学习率太小时两条线一直往下，这份病历的验证损失在最低点之后回升了。",
    small: "区分它们的是训练损失：模型太小时训练损失停在高处，这份病历的训练损失已经很低，验证损失在最低点之后回升。",
    overfit: "",
    data: "区分它们的是验证损失的最低点：数据有错时验证损失始终没低于 0.693，这份病历的验证损失先降到了 0.693 以下，之后才回升。",
  },
  data: {
    lrHigh: "区分它们的是训练损失：这份病历的训练损失没有往上蹿，一直在降，不降的是验证损失，始终没低于 0.693。",
    lrLow: "区分它们的是验证损失：学习率太小时两条线一起慢慢降，这份病历训练损失已降得很低，验证损失却始终没低于 0.693。",
    small: "区分它们的是两条线的距离：模型太小时两条线一起停在高处，这份病历训练损失降下去了，验证损失不跟。",
    overfit: "区分它们的是验证损失的最低点：过拟合的验证损失先降后升，这份病历的验证损失始终没低于 0.693。",
    data: "",
  },
}

/** The one thing that sets this case apart from the other four, from its own numbers (the readings, not the verdict). */
export function caseTell(id: string, r: Run): string {
  const s = summarize(r)
  const n = r.train.length
  const f = (v: number) => fLossPlain(v)
  switch (id) {
    case "1":
      return `训练损失 ${f(r.train[n - 1 - TAIL])} → ${f(s.trainEnd)}，最后 ${TAIL} 步还在降。`
    case "2":
      return `训练损失已经到 ${f(s.trainEnd)}，验证损失在第 ${s.valMinStep} 步最低（${f(s.valMin)}），之后回升到 ${f(s.valEnd)}。`
    case "3":
      return `训练损失第 1 步蹿到 ${f(s.trainMax)}，之后在 ${f(s.trainEnd)} 附近走平，验证损失也在 ${f(CHANCE)} 附近。`
    case "4":
      return `训练损失降到 ${f(s.trainEnd)}，验证损失最低 ${f(s.valMin)}（第 ${s.valMinStep} 步），最后是 ${f(s.valEnd)}，没低于 ${f(CHANCE)}。`
    default:
      return `两条线到第 ${r.train.length - 1} 步都在 ${f(s.trainEnd)} 和 ${f(s.valEnd)} 附近，最后 ${TAIL} 步训练损失只降了 ${f(r.train[n - 1 - TAIL] - s.trainEnd)}。`
  }
}

const fLossPlain = (v: number) => (Number.isFinite(v) ? v.toFixed(3) : "发散")

/** The training sizes the rescue offers. */
export const TRAIN_SIZES = [20, 80, 400] as const

/** Finished runs by setup, so a case trained once is not trained again. */
export function peekFinished(setup: Setup): Run | undefined {
  return finished.get(finishedKey(setup))
}
export function rememberFinished(run: Run): void {
  if (run.done) finished.set(finishedKey(run.setup), run)
}
