/*
 * npm run films:sheets <chapter>/<lesson> -- [--url http://localhost:5291] [--step 2] [--light-only]
 *
 * The whole film as contact sheets small enough to read: one frame every `step` seconds, sixteen frames a sheet
 * (4 × 4, 480 px each), light and dark, in .cache/films/frames/<chapter>-<lesson>/01.png, 01-dark.png, …
 * Each frame is captioned on the sheet with its time and the line being spoken; read them side by side.
 * Prints the layout checks of `jim-learn-films frames` (text off the stage, text over text) for every sheet.
 *
 * Needs the dev server (`npm run dev`, or in a worktree `npx vite --port <yours> --strictPort`) and Google Chrome.
 */
import { spawnSync } from "node:child_process"
import { mkdirSync, readFileSync, renameSync, rmSync } from "node:fs"
import path from "node:path"

const args = process.argv.slice(2)
const key = args.find((a) => !a.startsWith("--") && a.includes("/"))
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : undefined
}
if (!key) {
  console.error("用法：npm run films:sheets <章>/<课> -- [--url http://localhost:5291] [--step 2] [--light-only]")
  process.exit(2)
}
const url = opt("url") ?? "http://localhost:5291"
const step = Number(opt("step") ?? "2")
const timing = JSON.parse(readFileSync(path.join("src/films", key, "timing.json"), "utf8")) as { duration: number }
const times: number[] = []
for (let t = 0; t <= timing.duration; t += step) times.push(Math.round(t * 10) / 10)
const dir = path.join(".cache/films/frames", key.replace("/", "-"))
rmSync(dir, { recursive: true, force: true })
mkdirSync(dir, { recursive: true })
let problems = 0
for (const dark of args.includes("--light-only") ? [false] : [false, true]) {
  for (let i = 0; i * 16 < times.length; i++) {
    const chunk = times.slice(i * 16, i * 16 + 16)
    const r = spawnSync("npx", ["jim-learn-films", "frames", key, "--t", chunk.join(","), "--w", "480", "--cols", "4", "--url", url, ...(dark ? ["--dark"] : [])], { encoding: "utf8" })
    const out = (r.stdout ?? "") + (r.stderr ?? "")
    const made = out.split("\n").find((l) => l.endsWith(".png"))
    const name = `${String(i + 1).padStart(2, "0")}${dark ? "-dark" : ""}.png`
    if (!made || r.status !== 0) {
      console.log(`${name}: failed\n${out}`)
      problems++
      continue
    }
    renameSync(made.trim(), path.join(dir, name))
    const issues = out.split("\n").filter((l) => l && !l.endsWith(".png") && l !== "no issues")
    problems += issues.length
    console.log(`${path.join(dir, name)}  ${chunk[0]}–${chunk[chunk.length - 1]} s  ${issues.length ? issues.join("; ") : "no issues"}`)
  }
}
console.log(problems ? `${problems} problem line(s) above` : "all sheets: no issues")
