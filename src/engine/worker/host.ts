/**
 * The worker's side of the protocol, written against a plain `post` function so it runs (and is tested) in Node too.
 * Training runs in slices of about `sliceMs`; between slices the loop yields so pause / export / sample messages
 * get handled promptly (at worst one training step late).
 */
import { loadWeights, saveWeights } from "../serialize.ts"
import { GPTTrainer } from "../train.ts"
import type { RunOptions, TrainerEvent, TrainerRequest, TrainerStatus } from "./protocol.ts"

type Post = (event: TrainerEvent, transfer?: Transferable[]) => void

/** Run fn on the next turn of the event loop without the 4 ms clamp of nested setTimeout. */
function yieldThen(fn: () => void): void {
  if (typeof MessageChannel !== "undefined") {
    const ch = new MessageChannel()
    ch.port1.onmessage = () => {
      ch.port1.close()
      fn()
    }
    ch.port2.postMessage(null)
  } else setTimeout(fn, 0)
}

export function createTrainerHost(post: Post, sliceMs = 40) {
  let trainer: GPTTrainer | null = null
  let setup: Extract<TrainerRequest, { type: "init" }>["setup"] | null = null
  let run: Required<Omit<RunOptions, "maxSteps" | "sampling">> & Pick<RunOptions, "maxSteps" | "sampling"> = defaults({})
  let status: TrainerStatus = "idle"
  let stopAt = Infinity
  let pending: number[] = []
  let windowStart = 0
  let windowSteps = 0
  let looping = false

  function defaults(r: RunOptions) {
    return { reportEvery: 10, sampleEvery: 100, sampleLength: 80, samplePrompt: "", evalEvery: 0, ...r }
  }

  function setStatus(s: TrainerStatus) {
    status = s
    post({ type: "status", status: s, step: trainer?.step ?? 0 })
  }

  function build(seed?: number) {
    if (!setup) throw new Error("send init first")
    if (seed !== undefined) setup = { ...setup, seed }
    trainer = new GPTTrainer(setup)
    pending = []
    stopAt = Infinity
    post({
      type: "ready",
      paramCount: trainer.model.numParams(),
      vocabSize: trainer.tokenizer.vocabSize,
      chars: trainer.tokenizer.chars,
      trainTokens: trainer.trainData.length,
      valTokens: trainer.valData.length,
      initialLoss: trainer.evaluate(2, "train"),
    })
    setStatus("idle")
  }

  function report() {
    const t = trainer!
    const now = performance.now()
    const secs = (now - windowStart) / 1000
    const stepsPerSec = secs > 0 ? windowSteps / secs : 0
    const losses = pending
    pending = []
    const event: TrainerEvent = {
      type: "progress",
      step: t.step,
      losses,
      loss: losses.reduce((a, b) => a + b, 0) / Math.max(1, losses.length),
      stepsPerSec,
      tokensPerSec: stepsPerSec * t.train.batchSize * t.model.config.blockSize,
    }
    if (run.evalEvery > 0 && t.step % run.evalEvery === 0) event.valLoss = t.evaluate()
    post(event)
    windowStart = now
    windowSteps = 0
  }

  function sampleNow() {
    const t = trainer!
    post({ type: "sample", step: t.step, prompt: run.samplePrompt, text: t.sample(run.samplePrompt, run.sampleLength, run.sampling) })
  }

  function loop() {
    if (status !== "running" || !trainer) {
      looping = false
      return
    }
    const t = trainer
    const sliceEnd = performance.now() + sliceMs
    do {
      pending.push(t.trainStep())
      windowSteps++
      if (t.step % run.reportEvery === 0) report()
      if (run.sampleEvery > 0 && t.step % run.sampleEvery === 0) sampleNow()
      if (t.step >= stopAt || (run.maxSteps !== undefined && t.step >= run.maxSteps)) {
        if (pending.length) report()
        stopAt = Infinity
        setStatus(run.maxSteps !== undefined && t.step >= run.maxSteps ? "done" : "paused")
        looping = false
        return
      }
    } while (performance.now() < sliceEnd)
    yieldThen(loop)
  }

  function go() {
    if (!trainer) throw new Error("send init first")
    if (run.maxSteps !== undefined && trainer.step >= run.maxSteps) return setStatus("done")
    windowStart = performance.now()
    windowSteps = 0
    setStatus("running")
    if (!looping) {
      looping = true
      yieldThen(loop)
    }
  }

  function handle(msg: TrainerRequest): void {
    try {
      switch (msg.type) {
        case "init":
          setup = msg.setup
          run = defaults(msg.run ?? {})
          status = "idle"
          build()
          break
        case "start":
        case "resume":
          go()
          break
        case "pause":
          if (status === "running") {
            if (pending.length) report()
            setStatus("paused")
          }
          break
        case "reset":
          status = "idle"
          build(msg.seed)
          break
        case "step":
          if (!trainer) throw new Error("send init first")
          stopAt = trainer.step + (msg.n ?? 1)
          go()
          break
        case "export": {
          if (!trainer) throw new Error("send init first")
          const buffer = saveWeights(trainer.model, { tokenizer: trainer.tokenizer, meta: { step: trainer.step, seed: setup!.seed } })
          post({ type: "weights", step: trainer.step, buffer }, [buffer])
          break
        }
        case "load": {
          if (!trainer) throw new Error("send init first")
          const loaded = loadWeights(msg.weights)
          const a = loaded.header.config
          const b = trainer.model.config
          if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`saved model is ${JSON.stringify(a)}, this run is ${JSON.stringify(b)}`)
          if (loaded.tokenizer && loaded.tokenizer.chars.join("") !== trainer.tokenizer.chars.join("")) throw new Error("saved model has a different vocabulary")
          // a fresh trainer (same setup) gets the loaded weights, so the optimizer state starts clean
          const keep = status
          trainer = new GPTTrainer(setup!)
          trainer.model.loadStateDict(loaded.state)
          trainer.step = typeof loaded.header.meta?.step === "number" ? loaded.header.meta.step : 0
          pending = []
          status = keep === "running" ? "running" : "idle"
          setStatus(status === "running" ? "running" : "paused")
          break
        }
        case "sample": {
          if (!trainer) throw new Error("send init first")
          post({ type: "sample", id: msg.id, step: trainer.step, prompt: msg.prompt, text: trainer.sample(msg.prompt, msg.maxNewTokens, msg.sampling) })
          break
        }
      }
    } catch (e) {
      post({ type: "error", message: e instanceof Error ? e.message : String(e) })
    }
  }

  return { handle, get status() { return status }, get trainer() { return trainer } }
}
