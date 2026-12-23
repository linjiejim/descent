/** Cached and full generation agree to the last bit, and the counts the lesson quotes. */
import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { makePlayModel, type Corpus } from "../start/play-model"
import { cacheNumbers, cachedStep, lineIds, newCache, runCost, stepCost, total } from "./kv-cache-core"
import { CFG, TEXT_NUMBERS } from "./KvCacheNum"

const ROOT = path.resolve(__dirname, "../../..")
const corpus = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/corpus/tang-wujue.json"), "utf8")) as Corpus
const bin = fs.readFileSync(path.join(ROOT, "public/data/start/tang-wujue-gpt.bin"))
const play = makePlayModel(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer, corpus)

describe("inference/kv-cache", () => {
  it("running one position with a cache gives the same logits, bit for bit, as running everything", () => {
    for (const line of ["床前看月光", "春风吹柳色，客舍满庭芳，一夜思归客。故园秋草"]) {
      const ids = lineIds(play, line).slice(0, play.model.config.blockSize)
      const cache = newCache(play.model.config)
      ids.forEach((id, i) => {
        const a = cachedStep(play.model, cache, id)
        const b = play.model.nextTokenLogits(ids.slice(0, i + 1))
        expect(a.findIndex((v, j) => v !== b[j])).toBe(-1)
      })
    }
  })

  it("the model has the shape the text counts for", () => {
    const c = play.model.config
    expect({ vocabSize: c.vocabSize, blockSize: c.blockSize, nLayer: c.nLayer, nHead: c.nHead, nEmbd: c.nEmbd }).toEqual(CFG)
  })

  it("counts", () => {
    expect([total(stepCost(CFG, 0, 1)), total(stepCost(CFG, 0, 6)), total(stepCost(CFG, 5, 6))]).toEqual([328320, 824960, 329600])
    expect([runCost(CFG, 6, false), runCost(CFG, 6, true)]).toEqual([3457280, 1973760])
    expect(cacheNumbers(CFG, 32)).toBe(8192)
    expect(TEXT_NUMBERS.ratio32).toBe("31")
  })
})
