/** useTrainer against an in-process stand-in for the worker (same host code, no thread). */
import { act, renderHook, waitFor } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { syntheticCorpus } from "../data.ts"
import { rng } from "../rng.ts"
import { useTrainer } from "../useTrainer.ts"
import { createTrainerHost } from "../worker/host.ts"
import type { TrainerEvent, TrainerRequest } from "../worker/protocol.ts"

function fakeWorker(): Worker {
  const w = {
    onmessage: null as ((e: MessageEvent<TrainerEvent>) => void) | null,
    onerror: null,
    postMessage(msg: TrainerRequest) {
      host.handle(msg)
    },
    terminate() {},
  }
  const host = createTrainerHost((event) => w.onmessage?.({ data: event } as MessageEvent<TrainerEvent>), 5)
  return w as unknown as Worker
}

describe("useTrainer", () => {
  it("collects losses and samples, and answers sample() and exportWeights()", async () => {
    const { result } = renderHook(() => useTrainer({ createWorker: fakeWorker }))
    act(() =>
      result.current.init(
        { text: syntheticCorpus(rng(1), 2000), seed: 1, model: { blockSize: 8, nLayer: 1, nHead: 2, nEmbd: 8 }, train: { batchSize: 4 } },
        { reportEvery: 2, sampleEvery: 4, sampleLength: 8, maxSteps: 8 },
      ),
    )
    await waitFor(() => expect(result.current.state.paramCount).toBeGreaterThan(0))
    act(() => result.current.start())
    await waitFor(() => expect(result.current.state.status).toBe("done"))
    expect(result.current.state.losses).toHaveLength(8)
    expect(result.current.state.samples).toHaveLength(2)
    expect(result.current.state.step).toBe(8)
    let text = ""
    await act(async () => {
      text = await result.current.sample("the", 5, { temperature: 0 })
    })
    expect(Array.from(text)).toHaveLength(5)
    let buf: ArrayBuffer | null = null
    await act(async () => {
      buf = await result.current.exportWeights()
    })
    expect(buf!.byteLength).toBeGreaterThan(result.current.state.paramCount * 4)
  })
})
