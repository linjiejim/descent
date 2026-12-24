/**
 * attention/heads-mask: the forward pass with switches is the engine's when nothing is switched; the numbers the
 * film draws are the poem model's; the two training records are what the case says they are.
 */
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { makePlayModel } from "../start/play-model"
import { trainingText } from "../../../scripts/data/start/train-play"
import { HeadsMaskCaseLab, BUDGET, SUSPECTS } from "./HeadsMaskCaseLab"
import { computeNumbers } from "./heads-mask-compute"
import { HEADS_MASK_NUMBERS } from "./heads-mask-numbers"
import { PROMPT, batchPoems, caseAttention, casePoem, caseWrite, finalLosses, heldOut, ids, makeCase, meanLoss, predictAt, type CaseRecord } from "./heads-mask-data"
import { allHeads, run } from "./heads-mask-model"

const bytes = (path: string) => {
  const b = readFileSync(path)
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
}
const json = <T,>(path: string) => JSON.parse(readFileSync(path, "utf8")) as T

const corpus = json<{ count: number; poems: [string, string, string][] }>("public/data/corpus/tang-wujue.json")
const play = makePlayModel(bytes("public/data/start/tang-wujue-gpt.bin"), corpus)
const DIR = "public/data/attention/heads-mask"
const record = json<CaseRecord & { runs: Record<"masked" | "unmasked", { sha256: string }> }>(`${DIR}/record.json`)
const c = makeCase(bytes(`${DIR}/masked.bin`), bytes(`${DIR}/unmasked.bin`), record, corpus.poems)

afterEach(cleanup)

describe("the forward pass with switches", () => {
  const input = ids(play, "床前看月光，疑是地上霜。")

  it("with nothing switched is model.forward", () => {
    const mine = run(play.model, input)
    const engine = play.model.forward(input, 1, input.length, { trace: true })
    mine.logits.forEach((v, i) => expect(v).toBeCloseTo(engine.logits.data[i], 3))
    mine.att.forEach((att, l) => att.forEach((v, i) => expect(v).toBeCloseTo(engine.trace!.layers[l].att[i], 5)))
  })

  it("a head off leaves the other heads of its layer exactly as they were, and changes the next layer's", () => {
    const all = run(play.model, input)
    const off = run(play.model, input, { off: new Set(["0:0"] as const) })
    expect(Array.from(off.att[0])).toEqual(Array.from(all.att[0]))
    expect(Array.from(off.att[1])).not.toEqual(Array.from(all.att[1]))
    const late = run(play.model, input, { off: new Set(["1:0"] as const) })
    expect(Array.from(late.att[1])).toEqual(Array.from(all.att[1]))
  })

  it("holds out the poems the training script held out", () => {
    const { order } = trainingText(corpus)
    expect(heldOut(corpus.poems.length)).toEqual(order.slice(-366))
  })

  it("the film's numbers are the model's", () => {
    expect(JSON.parse(JSON.stringify(computeNumbers(play)))).toEqual(HEADS_MASK_NUMBERS)
  })

  it("the two heads the page names cost the most and the least on every batch", () => {
    const heads = allHeads(play.model)
    for (let k = 0; k < 3; k++) {
      const poems = batchPoems(play, k)
      const base = meanLoss(play, poems)
      const up = heads.map((h) => meanLoss(play, poems, new Set([h])) - base)
      expect(heads[up.indexOf(Math.max(...up))]).toBe("0:3")
      expect(heads[up.indexOf(Math.min(...up))]).toBe("1:1")
      if (k === 0) {
        expect(up[3].toFixed(2)).toBe("0.81")
        expect(up[5].toFixed(2)).toBe("0.01")
      }
    }
    expect(PROMPT).toBe("床前看月光，")
  }, 240_000)
})

describe("the two training records", () => {
  it("are the files the record names", () => {
    for (const k of ["masked", "unmasked"] as const) expect(createHash("sha256").update(readFileSync(`${DIR}/${k}.bin`)).digest("hex")).toBe(record.runs[k].sha256)
  })

  it("same structure; only one was trained with the mask, and its loss is far higher", () => {
    expect(c.runs[0].model.config).toEqual(c.runs[1].model.config)
    const [a, b] = finalLosses(record)
    expect(b.train!).toBeLessThan(a.train! / 5)
    // low on poems it never saw as well: not memorisation
    expect(b.val).toBeLessThan(a.val / 5)
  })

  it("with the mask, cutting off what follows changes nothing; without it, the right answer goes away", () => {
    const poem = casePoem(c, 0)[2]
    for (const t of [2, 3, 8]) {
      const masked = predictAt(c, 0, poem, t)
      expect(masked.cut.right).toBeCloseTo(masked.full.right, 5)
      const unmasked = predictAt(c, 1, poem, t)
      expect(unmasked.full.right).toBeGreaterThan(0.9)
      expect(unmasked.cut.right).toBeLessThan(0.1)
    }
  })

  it("the unmasked run has heads that read the very next character; the masked one reads nothing ahead", () => {
    const poem = casePoem(c, 0)[2]
    const ahead = (which: 0 | 1) => {
      const r = caseAttention(c, which, poem)
      return r.att.flatMap((att) =>
        Array.from({ length: record.model.nHead }, (_, h) => {
          let sum = 0
          for (let t = 0; t < r.T - 1; t++) sum += att[(h * r.T + t) * r.T + t + 1]
          return sum / (r.T - 1)
        }),
      )
    }
    expect(Math.max(...ahead(0))).toBe(0)
    expect(Math.max(...ahead(1))).toBeGreaterThan(0.9)
  })

  it("the unmasked run repeats itself where the other writes lines", () => {
    for (let round = 0; round < 5; round++) {
      const poem = casePoem(c, round)[2]
      expect(caseWrite(c, 0, poem)).toMatch(/[，。]/)
      expect(caseWrite(c, 0, poem)).not.toBe(caseWrite(c, 1, poem))
    }
  })
})

describe("the case lab", () => {
  it("gives nothing away before the verdict, allows three pieces of evidence, then reveals", async () => {
    vi.stubGlobal("fetch", async (url: string) => {
      const path = `public${url}`
      return { ok: true, arrayBuffer: async () => bytes(path), json: async () => json(path) }
    })
    const { container } = render(<HeadsMaskCaseLab />)
    fireEvent.click(screen.getByRole("button", { name: /打开两份训练记录/ }))
    await screen.findByText(/还能取证/)
    expect(container.textContent).toContain(`还能取证 ${BUDGET} 次`)
    for (const name of ["看损失曲线", "看续写", "看注意力图"]) fireEvent.click(screen.getByRole("button", { name }))
    expect(container.textContent).toContain("还能取证 0 次")
    expect((screen.getByRole("button", { name: "看单个位置的预测" }) as HTMLButtonElement).disabled).toBe(true)
    expect(container.textContent).not.toContain("没有加因果掩码。")
    fireEvent.click(screen.getByLabelText(SUSPECTS[1].text))
    fireEvent.click(screen.getByRole("button", { name: "就指认它" }))
    expect(container.textContent).toContain("乙在训练时没有加因果掩码")
    expect(container.textContent).not.toMatch(/NaN|undefined/)
    fireEvent.click(screen.getByRole("button", { name: "换一首诗再查一遍" }))
    expect(container.textContent).toContain(`还能取证 ${BUDGET} 次`)
    vi.unstubAllGlobals()
  }, 240_000)
})
