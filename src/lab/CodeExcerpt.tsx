import * as React from "react"
import { cn } from "jim-learn/kit/lib"
import { extractRegion } from "./code-region"

/**
 * A line, or a word, that stands for a quantity. Lines count from 1 within the excerpt.
 * `{ q: "grad", text: "grad" }` marks the word on every line; `{ q: "loss", line: 5 }` marks the whole line.
 */
export type CodeMark =
  | { q: string; line: number; text?: undefined }
  | { q: string; text: string; line?: number }

const isIdent = (s: string) => /^[A-Za-z_$][\w$]*$/.test(s)
const identChar = /[\w$]/

/** Where `text` occurs in `line`, as [start, end) pairs. */
function occurrences(line: string, text: string): [number, number][] {
  const out: [number, number][] = []
  const whole = isIdent(text)
  for (let i = line.indexOf(text); i >= 0; i = line.indexOf(text, i + 1)) {
    const end = i + text.length
    if (whole && ((i > 0 && identChar.test(line[i - 1])) || (end < line.length && identChar.test(line[end])))) continue
    out.push([i, end])
  }
  return out
}

function renderLine(line: string, marks: { q: string; text: string }[]): React.ReactNode {
  const ranges = marks
    .flatMap((m) => occurrences(line, m.text).map(([a, b]) => ({ a, b, q: m.q })))
    .sort((x, y) => x.a - y.a)
  const parts: React.ReactNode[] = []
  let at = 0
  for (const r of ranges) {
    if (r.a < at) continue // overlaps an earlier mark
    if (r.a > at) parts.push(line.slice(at, r.a))
    parts.push(
      <span key={r.a} data-q={r.q}>
        {line.slice(r.a, r.b)}
      </span>,
    )
    at = r.b
  }
  if (at < line.length) parts.push(line.slice(at))
  return parts.length ? parts : " "
}

/**
 * An excerpt of real source, cut out by its `// #region` markers. Lines wrap instead of scrolling sideways,
 * the gutter shows the line numbers in the file, `highlight` picks out the lines this step is about and `marks`
 * tie lines or words to quantities for linked highlighting.
 *
 *   import src from "@/engine/linear.ts?raw"
 *   <CodeExcerpt source={src} region="step" file="src/engine/linear.ts" marks={[{ line: 2, q: "grad", text: "grad" }]} />
 */
export function CodeExcerpt({
  source,
  region,
  file,
  highlight = [],
  marks = [],
  className,
}: {
  /** The whole file, imported with `?raw`. */
  source: string
  /** The `// #region <name>` to show. */
  region: string
  /** The path shown above the code. */
  file?: string
  /** Lines (1-based within the excerpt) this step is about. */
  highlight?: number[]
  marks?: CodeMark[]
  className?: string
}) {
  const { lines, fileLines } = React.useMemo(() => extractRegion(source, region), [source, region])
  const hl = new Set(highlight)
  const range = `第 ${fileLines[0]}–${fileLines[fileLines.length - 1]} 行`
  return (
    <figure className={cn("min-w-0", className)}>
      {file && (
        <figcaption className="mb-1.5 flex min-w-0 flex-wrap gap-x-2 text-caption text-faint-foreground">
          <span className="min-w-0 font-mono [overflow-wrap:anywhere]">{file}</span>
          <span className="tabular">{range}</span>
        </figcaption>
      )}
      <pre aria-label={`代码摘录${file ? `：${file}` : ""}，${range}`} className="m-0 overflow-hidden rounded-md border bg-background py-1.5 font-mono text-small leading-relaxed">
        {lines.map((line, i) => {
          const n = i + 1
          const lineMarks = marks.filter((m) => m.line === undefined || m.line === n)
          const whole = lineMarks.find((m) => m.text === undefined)
          const on = hl.has(n)
          return (
            <div
              key={n}
              data-code-line={n}
              data-q={whole?.q}
              data-current={on || undefined}
              className={cn("flex border-l-2 border-transparent pr-2", on && "border-foreground bg-muted")}
            >
              <span aria-hidden className="tabular w-9 shrink-0 select-none pr-2 text-right text-faint-foreground">
                {fileLines[i]}
              </span>
              {/* a span, not <code>: the lesson styles every <code> outside a direct <pre> parent as an inline chip */}
              <span className="min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere]">
                {renderLine(line.replace(/\t/g, "  "), lineMarks.filter((m): m is CodeMark & { text: string } => m.text !== undefined))}
              </span>
            </div>
          )
        })}
      </pre>
    </figure>
  )
}
