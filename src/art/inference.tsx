import { Arrow, Bar, Dot, INK, Line, Mark, Rows, STROKE, Word, range, type ChapterArt } from "jim-learn/kit/art"
import { trace } from "@/lab/colors"
import { makeQueue, runContinuous, runStatic, type Served } from "@/widgets/inference/serving-core"
import { Tokens } from "./parts"

/**
 * The lesson's ruler of length one after 春风 at three temperatures: the shares of the eight likeliest characters (吹
 * first at all three), and the character a draw of 0.4 lands on.
 */
const RULERS = [
  { t: "0.5", shares: [0.511, 0.0294, 0.0239, 0.0239, 0.0224, 0.0221, 0.0212, 0.0169], hit: "吹" },
  { t: "1", shares: [0.0619, 0.0148, 0.0134, 0.0134, 0.013, 0.0129, 0.0126, 0.0113], hit: "留" },
  { t: "2", shares: [0.0074, 0.0036, 0.0035, 0.0034, 0.0034, 0.0034, 0.0034, 0.0032], hit: "秦" },
]
const RULER = { x: 66, w: 232 }

/** A book, closed; dashed when nobody ever wrote it. */
function Book({ x, y, missing }: { x: number; y: number; missing?: boolean }) {
  return (
    <>
      <rect x={x} y={y} width={36} height={48} rx={4} className={missing ? undefined : "fill-popover"} fill={missing ? "none" : undefined} stroke={INK} strokeOpacity={missing ? 0.6 : 0.44} strokeWidth={STROKE.join} strokeDasharray={missing ? "3 4" : undefined} />
      {missing && (
        <Word x={x + 18} y={y + 24} size={20} middle tone="mid">
          ?
        </Word>
      )}
      {!missing && <Line d={`M${x + 8} ${y}v48`} width={STROKE.join} />}
      {!missing && <Rows x={x + 14} y={y + 12} w={[15, 10]} gap={9} h={4} tone="mid" />}
    </>
  )
}

/** Eight real weights of the small model, as the lesson rounds them: the largest one sets the step for all. */
const WEIGHTS = [0.0621, -0.0235, 0.1071, 0.0892, -0.0411, -0.0817, 0.0788, -0.0197]
const LARGEST = 0.1071
const onLine = (v: number) => 178 + (v / LARGEST) * 112
const rounded = (v: number, top: number) => (Math.round((v / LARGEST) * top) / top) * LARGEST
const BITS = [{ bits: 8, top: 127, y: 38 }, { bits: 4, top: 7, y: 90 }, { bits: 2, top: 1, y: 142 }]

/** The first queue of the lesson's lab, served in both ways: milliseconds to the canvas, the same scale for both. */
const QUEUE = makeQueue(1)
const SERVED = [runStatic(QUEUE, "eager"), runContinuous(QUEUE)]
const ms = (t: number) => 20 + (t / SERVED[0].end) * 280

/** Four places on the machine, a bar for each request while it is being written; a place is empty until it is taken again. */
function Places({ y, served }: { y: number; served: Served }) {
  return (
    <>
      {range(4).map((p) => (
        <Bar key={p} x={ms(0)} y={y + p * 16} w={ms(served.end) - ms(0)} h={13} r={2} tone="faint" />
      ))}
      {served.spans.map((s) => (
        <Bar key={s.id} x={ms(s.start) + 0.75} y={y + s.place * 16} w={ms(s.end) - ms(s.start) - 1.5} h={13} r={2.5} tone="ink" color={trace.data} />
      ))}
      <Line d={`M${ms(served.end)} ${y - 4}v69`} tone="ink" width={STROKE.join} />
    </>
  )
}

export default {
  // one draw, 0.4, on three rulers: 吹 has 51%, 6.2% and 0.7% of the length, so the same draw lands on 吹, then on the
  // 48th and the 296th likeliest character
  sampling: (
    <>
      {RULERS.map(({ t, shares }, r) => (
        <g key={t}>
          <Word x={56} y={41 + r * 49} size={13} middle end tone="mid">
            {`T ${t}`}
          </Word>
          <Bar x={RULER.x} y={30 + r * 49} w={RULER.w} h={22} r={3} tone="soft" />
          {shares.map((p, i) => {
            const x = RULER.x + shares.slice(0, i).reduce((a, b) => a + b, 0) * RULER.w
            return i === 0 ? <Bar key={i} x={x} y={30 + r * 49} w={p * RULER.w} h={22} r={Math.min(3, (p * RULER.w) / 2)} tone="ink" color={trace.data} /> : p * RULER.w > 2 && <Bar key={i} x={x + 0.6} y={30 + r * 49} w={p * RULER.w - 1.2} h={22} r={0} tone="soft" />
          })}
        </g>
      ))}
      <Line d={[18, 55, 104, 153].map((y, i) => `M${RULER.x + 0.4 * RULER.w} ${y}v${i % 3 ? 21 : 9}`).join("")} tone="ink" width={STROKE.join} />
      {RULERS.map(({ hit }, r) => (
        <Tokens key={hit} x={RULER.x + 0.4 * RULER.w - 14} y={27 + r * 49} h={28} size={16} items={[hit]} lit={r ? [] : [0]} />
      ))}
    </>
  ),

  // who wrote it, asked five times: a real book gets one name five times, the invented one a new name every time, and
  // each answer reads just as well
  hallucination: (
    <>
      {[false, true].map((missing, b) => (
        <g key={b}>
          <Book x={18 + b * 148} y={66} missing={missing} />
          {range(5).map((i) => (
            <g key={i}>
              <Tokens x={64 + b * 148} y={25 + i * 27} h={22} size={13} items={[missing ? "甲乙丙丁戊"[i] : "甲"]} lit={[0]} color={missing ? trace.error : trace.good} />
              <Bar x={92 + b * 148} y={33 + i * 27} w={[60, 54, 62, 50, 58][i]} h={6} tone="mid" />
            </g>
          ))}
        </g>
      ))}
    </>
  ),

  // 床前看月光 after a newline, a row for each step, a column for each position: without a cache every step computes the
  // whole row again, 21 in all; with it only the new one, 6
  "kv-cache": (
    <>
      {[21, 6].map((count, g) => (
        <g key={g}>
          {range(6).flatMap((r) => range(r + 1).map((c) => <Bar key={`${r}${c}`} x={24 + g * 146 + c * 21.5} y={24 + r * 21.5} w={19} h={19} r={3} tone={g && c < r ? "soft" : "ink"} color={g && c < r ? undefined : trace.data} />))}
          <Word x={24 + g * 146 + 98} y={50} size={30} weight={600} middle color={trace.data}>
            {count}
          </Word>
        </g>
      ))}
    </>
  ),

  // eight weights read back at 8, 4 and 2 bits: ticks one step apart, the step the largest weight ÷ 127, 7 and 1; at
  // 2 bits all that is left of eight numbers is −1, 0 and 1
  quantization: (
    <>
      {WEIGHTS.map((v, i) => (
        <Line key={i} d={`M${BITS.map(({ top, y }) => `${onLine(rounded(v, top))} ${y}`).join("L")}`} color={trace.weights} width={STROKE.thin} />
      ))}
      {BITS.map(({ bits, top, y }) => (
        <g key={bits}>
          <Word x={34} y={y} size={18} middle tone="mid">
            {bits}
          </Word>
          {top > 7 ? <Bar x={66} y={y - 6} w={224} h={12} r={0} tone="soft" /> : <Line d={range(2 * top + 1).map((k) => `M${178 + ((k - top) / top) * 112} ${y - 9}v18`).join("")} tone="mid" width={STROKE.join} />}
          {WEIGHTS.map((v, i) => (
            <Dot key={i} x={onLine(rounded(v, top))} y={y} r={5} color={trace.weights} tone="ink" />
          ))}
        </g>
      ))}
    </>
  ),

  // a real round of the lesson after 春风: the draft proposes three, one run of the big model checks all three; 正 stays,
  // 耿 is refused, so 凉 after it is void, and the big model puts 音 in 耿's place
  speculative: (
    <>
      <Tokens x={33} y={26} h={42} gap={11} size={22} items={["春", "风", "正"]} lit={[2]} color={trace.good} />
      <Tokens x={192} y={26} h={42} size={22} items={["耿"]} lit={[0]} color={trace.error} />
      <g opacity={0.44}>
        <Tokens x={245} y={26} h={42} size={22} items={["凉"]} />
      </g>
      <Mark x={180} y={28} ok r={8} />
      <Mark x={233} y={28} r={8} />
      <Bar x={33} y={82} w={254} h={16} r={4} tone="ink" color={trace.weights} />
      <Arrow x={160} y={98} to={[160, 110]} />
      <Tokens x={33} y={112} h={42} gap={11} size={22} items={["春", "风", "正"]} lit={[2]} color={trace.good} />
      <Tokens x={192} y={112} h={42} size={22} items={["音"]} lit={[0]} />
    </>
  ),

  // the lab's ten requests in four places, one time scale: in fixed batches a place whose request is done stays empty
  // until the longest one is, 4.28 s; filled again after every step, 2.85 s
  serving: (
    <>
      <Places y={22} served={SERVED[0]} />
      <Places y={97} served={SERVED[1]} />
    </>
  ),
} satisfies ChapterArt
