/*
 * npm run minutes [-- --write]
 *
 * How long a lesson takes, worked out from what is in it, and compared with `minutes` in src/curriculum/curriculum.ts.
 * `--write` puts the worked-out numbers into the catalogue; src/tests/minutes.test.ts fails while the two differ.
 *
 *   minutes = the film's length + characters to read ÷ 260 + 2 per experiment, rounded
 *
 * - Characters to read: the Chinese characters of the prose, and of each question with its options and explanation.
 *   Left out: `hints` (only a wrong pick shows one) and <Deeper> (closed until asked for).
 * - 260 characters a minute: Chinese college students reading aloud topped out at 259.5 ± 38.2 (Wang, Lin & Guo 2019,
 *   Brain and Behavior, doi 10.1002/brb3.1216, n = 30). Silent reading is faster, but this is text to stop and think over.
 * - 2 minutes an experiment is this course's own rule of thumb, not a measurement: a round is meant to last under a
 *   minute (docs/AUTHORING.md → 让人想玩), and a reader plays about two.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import { LESSONS } from "../src/curriculum/curriculum.ts"

export const CHARS_PER_MINUTE = 260
export const MINUTES_PER_EXPERIMENT = 2

const ROOT = path.resolve(import.meta.dirname, "..")
const CATALOGUE = path.join(ROOT, "src/curriculum/curriculum.ts")
const han = (s: string) => s.match(/\p{Script=Han}/gu)?.length ?? 0

/** What is in one lesson's MDX, in Chinese characters. */
export function measure(mdx: string) {
  let s = mdx.replace(/^import .*$/gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
  let deeper = 0
  s = s.replace(/^<Deeper[\s\S]*?^<\/Deeper>/gm, (m) => ((deeper += han(m)), ""))
  let questions = 0
  let hints = 0
  s = s.replace(/^<(?:Quiz|Recall|Predict|Guess)\b[\s\S]*?^\/>/gm, (m) => {
    const h = han(m.match(/^ {2}hints=.*$/m)?.[0] ?? "")
    hints += h
    questions += han(m) - h
    return ""
  })
  const prose = han(s.replace(/^#+ .*$/gm, "").replace(/^\|.*$/gm, ""))
  return { prose, questions, hints, deeper }
}

/** The widgets a lesson places on lines of their own that hold an experiment: their file, or one beside it that they use, draws a <Lab>. */
export function experiments(mdx: string): string[] {
  const from = new Map<string, string>()
  for (const [, names, file] of mdx.matchAll(/^import \{([^}]*)\} from "@\/(widgets\/[^"]+)"/gm)) for (const n of names.split(",")) from.set(n.trim(), file)
  const read = (file: string) => {
    const p = path.join(ROOT, "src", `${file}.tsx`)
    return existsSync(p) ? readFileSync(p, "utf8") : ""
  }
  // the maths self-test has a frame of its own
  const isLab = (src: string) => /<Lab[\s>]/.test(src) || src.includes("data-math-check")
  return [...mdx.matchAll(/^<([A-Z]\w*)/gm)]
    .map((m) => m[1])
    .filter((name) => {
      const file = from.get(name)
      if (!file) return false
      const src = read(file)
      if (isLab(src)) return true
      return [...src.matchAll(/import \{([^}]*)\} from "\.\/(\w+)"/g)].some(([, names, f]) => names.split(",").some((n) => src.includes(`<${n.trim()} `) || src.includes(`<${n.trim()}>`)) && isLab(read(path.join(path.dirname(file), f))))
    })
}

/** One lesson, by key ("classic/trees"). */
export function lessonMinutes(key: string) {
  const mdx = readFileSync(path.join(ROOT, `src/content/${key}.mdx`), "utf8")
  const timing = path.join(ROOT, `src/films/${key}/timing.json`)
  const film = existsSync(timing) ? (JSON.parse(readFileSync(timing, "utf8")) as { duration: number }).duration / 60 : 0
  const m = measure(mdx)
  const labs = experiments(mdx).length
  return { key, ...m, film, labs, minutes: Math.round(film + (m.prose + m.questions) / CHARS_PER_MINUTE + labs * MINUTES_PER_EXPERIMENT) }
}

export const allMinutes = () => LESSONS.map((l) => ({ ...lessonMinutes(l.key), listed: l.lesson.minutes }))

const median = (xs: number[]) => {
  const a = [...xs].sort((x, y) => x - y)
  const h = a.length >> 1
  return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2
}

if (import.meta.main) {
  const rows = allMinutes()
  if (process.argv.includes("--write")) {
    let src = readFileSync(CATALOGUE, "utf8")
    for (const r of rows) {
      const slug = r.key.split("/")[1]
      const line = new RegExp(`(\\{ slug: "${slug}", .*?minutes: )\\d+`)
      if (!line.test(src)) throw new Error(`curriculum.ts has no one-line entry for ${r.key}`)
      src = src.replace(line, `$1${r.minutes}`)
    }
    writeFileSync(CATALOGUE, src)
  }
  for (const r of rows) {
    const off = r.minutes === r.listed ? "" : `  （目录里原是 ${r.listed}）`
    console.log(`${r.key.padEnd(36)} ${String(r.minutes).padStart(2)} 分钟  片子 ${r.film.toFixed(1)}  正文 ${r.prose}  题目 ${r.questions}  实验 ${r.labs}${off}`)
  }
  const all = rows.map((r) => r.minutes)
  const sum = all.reduce((a, b) => a + b, 0)
  console.log(`\n${rows.length} 节，合计 ${sum} 分钟，约 ${(sum / 60).toFixed(1)} 小时；一节中位数 ${median(all)} 分钟，最短 ${Math.min(...all)}，最长 ${Math.max(...all)}`)
}
