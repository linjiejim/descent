/**
 * transformer/block: the widgets' own run of the block is the engine's forward pass number for number; what the
 * page and film say about the model holds; both experiments work on the real weights with every control pressed.
 */
import fs from "node:fs"
import path from "node:path"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { trainingText } from "../../../scripts/data/start/train-play"
import { DOWNLOAD_MB } from "@/widgets/start/ModelGate"
import { makePlayModel, type Corpus } from "@/widgets/start/play-model"
import { BlockAblateLab } from "./BlockAblateLab"
import { BlockStepThrough } from "./BlockStepThrough"
import { BLOCK_NUMBERS } from "./block-numbers"
import { computeBlockNumbers } from "./block-stats"
import { BATCH, BATCHES, SENTENCE, SWAP_FROM, SWAP_TO, allParts, batchPoems, continueGreedy, heldOut, meanLoss, moved, run, sentenceIds, std, uniformLoss, type PartKey } from "./block-model"

const root = process.cwd()
const binBytes = fs.readFileSync(path.join(root, "public/data/start/tang-wujue-gpt.bin"))
const bin = binBytes.buffer.slice(binBytes.byteOffset, binBytes.byteOffset + binBytes.byteLength) as ArrayBuffer
const corpus = JSON.parse(fs.readFileSync(path.join(root, "public/data/corpus/tang-wujue.json"), "utf8")) as Corpus
const play = makePlayModel(bin, corpus)
const C = play.model.config.nEmbd
const ids = sentenceIds(play)
const base = run(play.model, ids)

beforeAll(() => {
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.endsWith(".bin")) return { ok: true, status: 200, arrayBuffer: async () => bin.slice(0) }
    if (url.endsWith("tang-wujue.json")) return { ok: true, status: 200, json: async () => corpus }
    return { ok: false, status: 404 }
  })
})
afterAll(() => {
  vi.unstubAllGlobals()
})

describe("the block taken apart is the engine's forward pass", () => {
  it("every vector of every block and every logit is what model.forward computes", () => {
    const { trace, logits } = play.model.forward(ids, 1, ids.length, { trace: true })
    base.blocks.forEach((b, l) => {
      const t = trace!.layers[l]
      for (const k of ["residIn", "attnOut", "residMid", "mlpOut", "residOut", "att"] as const) expect(Array.from(b[k]), `${k} of block ${l}`).toEqual(Array.from(t[k]))
    })
    expect(Array.from(base.logits)).toEqual(Array.from(logits.data))
  })

  it("leaving a part out changes only what it should", () => {
    const noAttn = run(play.model, ids, new Set<PartKey>(["0:attn"]))
    expect(Array.from(noAttn.blocks[0].residMid)).toEqual(Array.from(noAttn.blocks[0].residIn))
    const noMlp = run(play.model, ids, new Set<PartKey>(["1:mlp"]))
    expect(Array.from(noMlp.blocks[1].residOut)).toEqual(Array.from(noMlp.blocks[1].residMid))
    expect(Array.from(noMlp.blocks[0].residOut)).toEqual(Array.from(base.blocks[0].residOut))
    const bare = run(play.model, ids, new Set<PartKey>(["0:norm"]))
    expect(Array.from(bare.blocks[0].norm1)).toEqual(Array.from(bare.blocks[0].residIn))
  })

  it("swapping one character moves only it and what comes after, and the MLP adds no new positions", () => {
    const other = run(play.model, sentenceIds(play, SENTENCE.replace(SWAP_FROM, SWAP_TO)))
    const at = 1 + SENTENCE.indexOf(SWAP_FROM)
    const movedAt = (k: "residIn" | "residMid" | "residOut") => moved(base.blocks[0][k], other.blocks[0][k], C).map((d) => d > 0)
    const T = ids.length
    expect(movedAt("residIn")).toEqual(Array.from({ length: T }, (_, t) => t === at))
    for (const k of ["residMid", "residOut"] as const) expect(movedAt(k)).toEqual(Array.from({ length: T }, (_, t) => t >= at))
  })

  it("the sentences of the page about the comma hold", () => {
    const pos = ids.length - 1
    const row = (a: Float32Array) => a.subarray(pos * C, (pos + 1) * C)
    const b = base.blocks[0]
    expect(std(row(b.residIn))).toBeLessThan(0.2) // 「标准差只有零点几」
    expect(std(row(b.norm1))).toBeGreaterThan(3 * std(row(b.residIn))) // 「归一化之后变大了很多」
    expect(Math.hypot(...row(b.mlpOut))).toBeGreaterThan(Math.hypot(...row(b.residMid))) // 「加回去的一笔不一定小」
  })

  it("block-numbers.ts is current (rerun scripts/data/transformer/block-numbers.ts)", () => {
    expect(computeBlockNumbers(play)).toEqual(BLOCK_NUMBERS)
  })
})

describe("the ablation experiment", () => {
  it("its held-out poems are the ones train-play.ts never trained on", () => {
    const { order, valPoems } = trainingText(corpus)
    expect(heldOut(play)).toEqual(order.slice(-valPoems))
    expect(batchPoems(play, 0)).toHaveLength(BATCH)
    expect(new Set([...Array(BATCHES).keys()].flatMap((k) => batchPoems(play, k))).size).toBe(BATCH * BATCHES)
  })

  // what the page leans on: one removal costs far more than the rest, on every batch, and more than guessing
  it("on the first batch every removal costs something, block 1's MLP the most", { timeout: 60_000 }, () => {
    const poems = batchPoems(play, 0)
    const plain = meanLoss(play, poems)
    const singles = allParts(play.model).map((p) => [p, meanLoss(play, poems, new Set([p]))] as const)
    for (const [, v] of singles) expect(v).toBeGreaterThan(plain)
    expect(singles.reduce((a, b) => (b[1] > a[1] ? b : a))[0]).toBe("0:mlp")
    expect(Object.fromEntries(singles)["0:mlp"]).toBeGreaterThan(uniformLoss(play))
    expect(plain).toBeLessThan(uniformLoss(play))
  })

  // what the page warns about: two removals together need not add up, and a pair can cost more than the worst single one
  it("two removals together do not add up", { timeout: 60_000 }, () => {
    const poems = batchPoems(play, 0)
    const loss = (...off: PartKey[]) => meanLoss(play, poems, new Set(off))
    const plain = loss()
    const mlp = loss("0:mlp")
    expect(Math.abs(loss("0:attn", "0:mlp") - plain - (loss("0:attn") - plain + (mlp - plain)))).toBeGreaterThan(1)
    expect(loss("0:mlp", "0:norm")).toBeGreaterThan(mlp)
  })

  it("writes something different, or nothing, with parts left out", () => {
    const plain = continueGreedy(play, new Set())
    expect(plain.length).toBeGreaterThan(0)
    for (const p of allParts(play.model)) expect(continueGreedy(play, new Set([p]))).not.toBe(plain)
  })
})

describe("the experiments on the page", () => {
  const load = () => fireEvent.click(screen.getByRole("button", { name: `载入模型和诗集（约 ${DOWNLOAD_MB} MB）` }))

  it("steps through, at both blocks, both sentences and every position, with no NaN", async () => {
    const { container } = render(<BlockStepThrough />)
    load()
    await screen.findByRole("group", { name: "一个 block 的单步推演" }, { timeout: 30_000 }).catch(() => screen.findByLabelText("一个 block 的单步推演"))
    for (const name of ["第 2 层", `换成：${SWAP_TO}`, "换行", "第 1 层", `原句：${SWAP_FROM}`]) {
      fireEvent.click(screen.getByRole("radio", { name }))
      const step = screen.getByLabelText("一个 block 的单步推演")
      for (let i = 0; i < 8; i++) {
        expect(container.textContent).not.toMatch(/NaN|undefined/)
        fireEvent.keyDown(step, { key: "ArrowRight" })
      }
      fireEvent.keyDown(step, { key: "Home" })
    }
    cleanup()
  })

  it("asks for a bet, then shows the six losses, then lets parts be combined", { timeout: 120_000 }, async () => {
    const { container } = render(<BlockAblateLab />)
    load()
    const run_ = await screen.findByRole("button", { name: "就押它，跑一遍" }, { timeout: 30_000 })
    expect((run_ as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole("button", { name: "第 2 层 注意力" }))
    fireEvent.click(run_)
    await waitFor(() => screen.getByText(/涨得最多的是/), { timeout: 90_000 })
    expect(screen.getByText(/涨得最多的是/).textContent).toContain("只拆一样时，涨得最多的是拆掉第 1 层的MLP")
    const combine = screen.getByRole("group", { name: "拆掉哪几样" })
    fireEvent.click(within(combine).getByRole("button", { name: "第 1 层 注意力" }))
    fireEvent.click(within(combine).getByRole("button", { name: "第 2 层 MLP" }))
    await waitFor(() => screen.getByText("这一组（2 样）"), { timeout: 30_000 })
    await waitFor(() => expect(container.textContent).not.toContain("正在算"), { timeout: 60_000 })
    expect(screen.getByText(/涨得最多的是/).textContent).toContain("现在拆的这一组（2 样）")
    expect(container.textContent).not.toMatch(/NaN|undefined/)
    fireEvent.click(screen.getByRole("button", { name: "换一批诗" }))
    expect(screen.getByText(/第 2 批/)).toBeTruthy()
    expect(screen.getByRole("button", { name: "直接看答案" })).toBeTruthy()
    cleanup()
  })
})
