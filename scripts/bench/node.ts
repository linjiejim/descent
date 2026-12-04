/**
 * Training and generation speed in Node.
 *   node scripts/bench/node.ts            all configs
 *   node scripts/bench/node.ts S M        only these
 * Prints a Markdown table and writes scripts/bench/results/node.json.
 */
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { CONFIGS, runBench, type BenchResult } from "./core.ts"

const only = process.argv.slice(2)
const configs = only.length ? CONFIGS.filter((c) => only.includes(c.name)) : CONFIGS
const results: BenchResult[] = []
for (const cfg of configs) {
  const r = runBench(cfg)
  results.push(r)
  console.error(`${cfg.name}: ${r.msPerStep.toFixed(0)} ms/step, ${r.genTokensPerSec.toFixed(0)} tok/s generating`)
}

const fmt = (n: number, d = 1) => (n >= 100 ? n.toFixed(0) : n.toFixed(d))
console.log(`Node ${process.version}, ${os.cpus()[0].model}\n`)
console.log("| 档 | 参数 | 层×宽 | 上下文 | 批 | 词表 | 训练 步/秒 | 训练 token/秒 | 生成 token/秒 |")
console.log("| --- | --- | --- | --- | --- | --- | --- | --- | --- |")
for (const r of results) {
  const c = configs.find((x) => x.name === r.name)!
  console.log(`| ${r.name} | ${r.params.toLocaleString("en")} | ${c.nLayer}×${c.nEmbd} | ${c.blockSize} | ${c.batchSize} | ${r.vocabSize} | ${fmt(r.stepsPerSec, 2)} | ${fmt(r.trainTokensPerSec)} | ${fmt(r.genTokensPerSec)} |`)
}
const out = path.join(import.meta.dirname, "results")
fs.mkdirSync(out, { recursive: true })
fs.writeFileSync(path.join(out, "node.json"), JSON.stringify({ node: process.version, cpu: os.cpus()[0].model, date: new Date().toISOString(), results }, null, 2))
