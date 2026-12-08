/**
 * Trains the runs the lesson training/debugging's film draws and its text quotes, and writes them to
 * src/widgets/training/debugging-runs.json (generated, do not edit).
 *
 *   node scripts/data/training/debugging-runs.ts
 *
 * Every run is the course engine's, seeded (src/widgets/training/debugging.ts: the data, the network, the seeds),
 * so rerunning gives the same file; src/widgets/training/debugging.test.tsx retrains each run and checks. A few seconds.
 */
import fs from "node:fs"
import path from "node:path"
import { takeSnapshot } from "../../../src/widgets/training/snapshot.ts"

const OUT = path.resolve(import.meta.dirname, "../../../src/widgets/training/debugging-runs.json")
const snap = takeSnapshot()
fs.writeFileSync(OUT, JSON.stringify(snap) + "\n")
console.log(`wrote ${path.relative(process.cwd(), OUT)}: ${Object.keys(snap.runs).length} runs, ${(fs.statSync(OUT).size / 1024).toFixed(1)} KB`)
