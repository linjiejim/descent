import { INK, Line, Mark, Paper, STROKE, Word, range, type ChapterArt } from "jim-learn/kit/art"
import { trace } from "@/lab/colors"

/** What the whole request is made of, one cell for 5 tokens: 881 tokens in a window of 900 (window-core.ts). */
const PIECES = [
  { name: "系统", tokens: 29, cells: 6, tone: 0.75 },
  { name: "工具", tokens: 396, cells: 79, tone: 0.5 },
  { name: "历史", tokens: 181, cells: 36, tone: 0.18 },
  { name: "资料", tokens: 257, cells: 51, tone: 0.34 },
  { name: "问题", tokens: 18, cells: 4, color: trace.data },
  { name: "回答", tokens: 0, cells: 4 },
].map((p, i, all) => ({ ...p, from: all.slice(0, i).reduce((sum, q) => sum + q.cells, 0) }))
const COLS = 15
/** The cells from → from + n of the window, as one path. */
const cells = (from: number, n: number) =>
  range(n)
    .map((k) => `M${30 + ((from + k) % COLS) * 12} ${18 + Math.floor((from + k) / COLS) * 12}h10.5v10.5h-10.5z`)
    .join("")

/** What the program makes of the seven replies under each switch (prompting-runs.json): ✓ all right, ✗ read but wrong, or a text it can't read. */
const REPLIES = [
  { name: "角色", replies: "·······" },
  { name: "格式", replies: "✓✓✓✓✗✓✗" },
  { name: "示例", replies: "✓✓✓✓✓✓✓" },
]

/** One request of the tea shop: three blocks from the left, the first `hit` of it taken from the cache. */
function Request({ y, blocks, hit }: { y: number; blocks: readonly { w: number; word?: string }[]; hit?: boolean }) {
  return blocks.map(({ w, word }, i) => {
    const x = 24 + blocks.slice(0, i).reduce((sum, b) => sum + b.w + 3, 0)
    // 640 of the manual's tokens come back: the cache keeps whole units, so its last stretch is read again
    const cached = hit && i === 0 ? w * 0.805 : 0
    return (
      <g key={i}>
        <rect x={x} y={y} width={w} height={18} rx={3} fill={INK} fillOpacity={0.2} />
        {cached > 0 && <rect x={x} y={y} width={cached} height={18} rx={3} fill={trace.data} />}
        {word && (
          <Word x={x + w / 2} y={y + 9} size={12} middle>
            {word}
          </Word>
        )}
      </g>
    )
  })
}

/** The tea shop's request in tokens (context-engineering-runs.json): what the answer needs, and the three things that can be put in besides. */
const NEED = 183
const EXTRA = { old: 21, summary: 28, noise: 268 }
const PACKS: (keyof typeof EXTRA)[][] = [[], ["old"], ["summary"], ["old", "summary"], ["noise"], ["old", "noise"], ["summary", "noise"], ["old", "summary", "noise"]]

/** The first fifty-line log: how long its lines are, and which five the question needs (context-rot-shop.ts, seed 1). */
const LOG = [16, 16, 15, 18, 15, 15, 13, 15, 15, 16, 16, 16, 16, 17, 19, 15, 16, 16, 16, 17, 16, 16, 17, 16, 17, 15, 17, 14, 12, 17, 19, 17, 16, 16, 15, 17, 17, 16, 16, 17, 16, 16, 17, 17, 12, 17, 16, 14, 12, 17]
const NEEDED = [8, 16, 20, 32, 46]

export default {
  // the snack shop's request in its window of 900 tokens, one cell for 5: the question is 18 of them, the tools nobody
  // mentioned 396, and the reply has to fit into what is left
  window: (
    <>
      {PIECES.map(({ name, from, cells: n, tone, color }) =>
        name === "回答" ? <path key={name} d={cells(from, n)} fill="none" stroke={trace.data} strokeWidth={1.25} /> : <path key={name} d={cells(from, n)} fill={color ?? INK} fillOpacity={color ? 1 : tone} />,
      )}
      {PIECES.map(({ name, tokens, color }, i) => (
        <Word key={name} x={224} y={[24, 60, 100, 123, 141, 159][i]} size={13} middle start tone="mid" color={color}>
          {tokens ? `${name} ${tokens}` : name}
        </Word>
      ))}
    </>
  ),

  // seven replies under each switch: a role leaves lines of prose the program can't read, asking for the format gives
  // seven objects, two with a wrong value, examples give seven right ones
  prompting: REPLIES.map(({ name, replies }, r) => (
    <g key={name}>
      <Word x={24} y={38 + r * 52} size={15} middle start>
        {name}
      </Word>
      {[...replies].map((v, i) => {
        const x = 70 + i * 32.6
        const y = 20 + r * 52
        const color = v === "✓" ? trace.good : trace.error
        return (
          <g key={i}>
            <Paper x={x} y={y} w={28} h={36} r={4} />
            {v === "·" ? (
              <Line d={range(4).map((k) => `M${x + 6} ${y + 9 + k * 6}h${[16, 13, 16, 9][k]}`).join("")} width={STROKE.join} />
            ) : (
              <>
                <rect x={x} y={y} width={28} height={36} rx={4} fill={color} fillOpacity={0.14} />
                <Word x={x + 14} y={y + 17} size={15} middle mono color={color}>
                  {"{}"}
                </Word>
              </>
            )}
          </g>
        )
      })}
    </g>
  )),

  // three requests in a row, twice: with the fixed manual in front, the second and third take 640 of their 830 tokens
  // from the cache; with the time in front they differ from the first word on and take none. The time and the question
  // are a few tokens each and drawn wider
  "prompt-caching": (
    <>
      {["9:07", "9:20", "9:33"].map((time, i) => (
        <g key={time}>
          <Request y={20 + i * 22} blocks={[{ w: 200 }, { w: 42, word: time }, { w: 24 }]} hit={i > 0} />
          <Request y={98 + i * 22} blocks={[{ w: 42, word: time }, { w: 200 }, { w: 24 }]} />
        </g>
      ))}
    </>
  ),

  // the eight requests that hold both things the answer needs, heights to scale in tokens: what is put in besides
  // helps none of them, and the outdated policy (the darker piece) among unrelated papers turns two of them wrong
  "context-engineering": PACKS.map((pack, i) => {
    const x = 26 + i * 34.5
    const top = pack.reduce((y, piece) => y - EXTRA[piece] * 0.236, 160 - NEED * 0.236)
    return (
      <g key={i}>
        <rect x={x} y={160 - NEED * 0.236} width={26} height={NEED * 0.236} rx={2} fill={trace.data} />
        {pack.map((piece, k) => {
          const above = pack.slice(0, k + 1).reduce((sum, p) => sum + EXTRA[p], NEED)
          return <rect key={piece} x={x} y={160 - above * 0.236} width={26} height={EXTRA[piece] * 0.236 - 1.5} rx={1.5} fill={INK} fillOpacity={piece === "old" ? 0.6 : 0.2} />
        })}
        <Mark x={x + 13} y={top - 13} r={8} ok={!(pack.includes("old") && pack.includes("noise"))} />
      </g>
    )
  }),

  // the five lines the question needs, alone and among the other lines of a fifty-line log, where they really stood:
  // the borrowed trays add up to 7, and with 45 lines more the model says 2
  "context-rot": (
    <>
      <Paper x={22} y={58} w={96} h={56} />
      <Paper x={166} y={16} w={96} h={148} />
      <Line d={NEEDED.map((line, i) => `M32 ${70 + i * 8}h${LOG[line] * 3.8}`).join("")} color={trace.data} width={STROKE.subject} />
      {LOG.map((n, i) => (
        <Line key={i} d={`M176 ${22 + i * 2.78}h${n * 3.8}`} color={NEEDED.includes(i) ? trace.data : undefined} tone="soft" width={1.75} />
      ))}
      <Word x={138} y={86} size={18} middle color={trace.good}>
        = 7
      </Word>
      <Word x={282} y={90} size={18} middle color={trace.error}>
        = 2
      </Word>
    </>
  ),
} satisfies ChapterArt
