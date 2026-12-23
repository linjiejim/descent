/* Puts the weights circuits-train.py wrote into the engine's format: public/data/interpretability/circuits/induction.bin */
import fs from "node:fs"
import path from "node:path"
import { CharTokenizer, GPT, rng, saveWeights } from "../../../src/engine/index.ts"

const ROOT = path.resolve(import.meta.dirname, "../../..")
export const CHARS = Array.from("甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉")
const raw = fs.readFileSync(process.argv[2])
const model = new GPT({ vocabSize: 20, blockSize: 16, nLayer: 2, nHead: 4, nEmbd: 64 }, rng(1))
let at = 0
const seen = new Set<string>()
while (at < raw.length) {
  const end = raw.indexOf(10, at)
  const [name, size] = raw.subarray(at, end).toString().split(" ")
  const bytes = Number(size) * 4
  const t = model.params.get(name)
  if (!t || t.size !== Number(size)) throw new Error(`unexpected tensor ${name}`)
  t.data.set(new Float32Array(new Uint8Array(raw.subarray(end + 1, end + 1 + bytes)).buffer))
  seen.add(name)
  at = end + 1 + bytes
}
if (seen.size !== model.params.size) throw new Error("tensors missing")
const dir = path.join(ROOT, "public/data/interpretability/circuits")
fs.mkdirSync(dir, { recursive: true })
const buf = Buffer.from(saveWeights(model, { tokenizer: new CharTokenizer(CHARS), meta: { script: "scripts/data/interpretability/circuits-train.py", seed: 1, steps: 12000 } }))
fs.writeFileSync(path.join(dir, "induction.bin"), buf)
console.log("bytes", buf.length)
