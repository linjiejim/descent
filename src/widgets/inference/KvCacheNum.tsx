import { cacheNumbers, runCost, stepCost, total, wan } from "./kv-cache-core"

/** The config of the model of 「先玩五分钟」 (public/data/start/tang-wujue-gpt.json); the test checks it. */
export const CFG = { vocabSize: 3590, blockSize: 32, nLayer: 2, nHead: 4, nEmbd: 64 }
const full = stepCost(CFG, 0, 32)
const one = stepCost(CFG, 31, 32)

export const TEXT_NUMBERS = {
  lineFull: wan(runCost(CFG, 6, false)),
  lineCached: wan(runCost(CFG, 6, true)),
  output: wan(total(stepCost(CFG, 0, 1)) - stepCost(CFG, 0, 1).blocks - stepCost(CFG, 0, 1).attention),
  ratio32: ((full.blocks + full.attention) / (one.blocks + one.attention)).toFixed(0),
  cache32: String(cacheNumbers(CFG, 32)),
}

export function KvNum({ k }: { k: keyof typeof TEXT_NUMBERS }) {
  return <span className="tabular">{TEXT_NUMBERS[k]}</span>
}
