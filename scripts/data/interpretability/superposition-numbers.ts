import fs from "node:fs"
import * as C from "../../../src/widgets/interpretability/superposition-core.ts"
const S = [0, 0.5, 0.7, 0.8, 0.9, 0.95, 0.99]
const trained = S.map((s) => { const r = C.train(s); return { W: r.W.map((c) => c.map((x) => Math.round(x * 1000) / 1000)), err: Math.round(C.total(r.err) * 1e4) / 1e4 } })
fs.writeFileSync("src/widgets/interpretability/superposition-numbers.json", JSON.stringify({ sparsities: S, trained }) + "\n")
console.log(trained.map((t) => t.err))
