/**
 * Browser side of scripts/bench/browser.ts. Exposes:
 *   window.benchMain(name, opts)    run one config on the main thread
 *   window.benchWorker(name, opts)  run it in a Web Worker
 *   window.trainerSmoke(ms)         drive the real training worker (src/engine/worker/trainer.worker.ts) and
 *                                   measure how long the main thread ever waits between timer ticks meanwhile
 */
import { CONFIGS, runBench, type BenchResult } from "../core.ts"
import { syntheticCorpus } from "../../../src/engine/data.ts"
import { rng } from "../../../src/engine/rng.ts"
import type { TrainerEvent, TrainerRequest } from "../../../src/engine/worker/protocol.ts"

type Opts = { maxSeconds?: number; maxSteps?: number }

const w = window as unknown as Record<string, unknown>

w.benchMain = (name: string, opts: Opts): BenchResult => runBench(CONFIGS.find((c) => c.name === name)!, opts)

w.benchWorker = (name: string, opts: Opts) =>
  new Promise<BenchResult>((resolve, reject) => {
    const worker = new Worker(new URL("./bench.worker.ts", import.meta.url), { type: "module" })
    worker.onmessage = (e: MessageEvent<BenchResult>) => {
      worker.terminate()
      resolve(e.data)
    }
    worker.onerror = (e) => reject(new Error(e.message))
    worker.postMessage({ name, opts })
  })

w.trainerSmoke = (ms: number, model: { nLayer: number; nHead: number; nEmbd: number; blockSize: number }, batchSize: number) =>
  new Promise((resolve, reject) => {
    const worker = new Worker(new URL("../../../src/engine/worker/trainer.worker.ts", import.meta.url), { type: "module" })
    const send = (m: TrainerRequest) => worker.postMessage(m)
    const events: TrainerEvent[] = []
    let maxGap = 0
    let last = performance.now()
    const tick = setInterval(() => {
      const t = performance.now()
      maxGap = Math.max(maxGap, t - last)
      last = t
    }, 10)
    let pausedAt = 0
    let pauseLatency = NaN
    worker.onerror = (e) => reject(new Error(e.message))
    worker.onmessage = (e: MessageEvent<TrainerEvent>) => {
      const ev = e.data
      events.push(ev)
      if (ev.type === "ready") {
        last = performance.now()
        maxGap = 0
        send({ type: "start" })
        setTimeout(() => {
          pausedAt = performance.now()
          send({ type: "pause" })
        }, ms)
      }
      if (ev.type === "status" && ev.status === "paused") {
        pauseLatency = performance.now() - pausedAt
        clearInterval(tick)
        worker.terminate()
        const progress = events.filter((x) => x.type === "progress")
        const losses = progress.flatMap((x) => (x.type === "progress" ? x.losses : []))
        resolve({
          steps: ev.step,
          firstLoss: losses[0],
          lastLoss: losses.at(-1),
          samples: events.filter((x) => x.type === "sample").length,
          maxMainThreadGapMs: maxGap,
          pauseLatencyMs: pauseLatency,
          errors: events.filter((x) => x.type === "error"),
        })
      }
    }
    send({
      type: "init",
      setup: { text: syntheticCorpus(rng(1), 30000), seed: 1, model, train: { batchSize } },
      run: { reportEvery: 5, sampleEvery: 50, sampleLength: 40 },
    })
  })

document.getElementById("status")!.textContent = "ready"
