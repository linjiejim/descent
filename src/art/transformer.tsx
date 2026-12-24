import type * as React from "react"
import { Arrow, Bar, Box, Dot, INK, Line, STROKE, Word, range, type ChapterArt } from "jim-learn/kit/art"
import { trace } from "@/lab/colors"

/**
 * One block: the stream of vectors runs straight through, and twice something reads it, through a normalisation, and
 * adds its change back in. `children` are the two readers, drawn between x = 56 … 124 and 192 … 260, y = 38 … 90.
 */
function Block({ stream, norm, children }: { stream?: string; norm?: string; children: React.ReactNode }) {
  return (
    <>
      <Arrow x={16} y={134} to={[304, 134]} tone="mid" color={stream} width={4} />
      {[20, 156].map((x) => (
        <g key={x}>
          <Line d={`M${x} 134V72a8 8 0 0 1 8 -8H${x + 14}M${x + 26} 64H${x + 36}M${x + 104} 64H${x + 108}a8 8 0 0 1 8 8V118`} width={STROKE.join} />
          <Line d={`M${x + 111.5} 113l4.5 5l4.5 -5`} width={STROKE.join} />
          <Bar x={x + 14} y={42} w={12} h={44} r={4} tone={norm ? "ink" : "mid"} color={norm} />
          <circle cx={x + 116} cy={134} r={12} className="fill-popover" stroke={stream ?? INK} strokeOpacity={stream ? 1 : 0.6} strokeWidth={STROKE.join} />
          <Line d={`M${x + 110} 134h12M${x + 116} 128v12`} color={stream} tone="ink" width={STROKE.join} />
        </g>
      ))}
      {children}
    </>
  )
}

/** Which of `n` positions each may read, as squares of 8 on a grid of 10; `reads` says whether row r may read column c. */
function Reads({ x, y, n, reads }: { x: number; y: number; n: number; reads: (r: number, c: number) => boolean }) {
  const squares = (on: boolean) =>
    range(n * n)
      .filter((i) => reads(Math.floor(i / n), i % n) === on)
      .map((i) => `M${x + (i % n) * 10} ${y + Math.floor(i / n) * 10}h8v8h-8z`)
      .join("")
  return (
    <>
      <path d={squares(false)} fill={INK} fillOpacity={0.12} />
      <path d={squares(true)} fill={trace.data} />
    </>
  )
}

/** GPT-2's smallest: a table for 50257 tokens and one for 1024 places, 768 numbers each, and twelve blocks. Areas to scale. */
const TOKENS = 50257 * 768
const PLACES = 1024 * 768
const ATTENTION = 4 * 768 * 768
const MLP = 8 * 768 * 768
const TOTAL = TOKENS + PLACES + 12 * (ATTENTION + MLP)
const wide = (params: number) => (params / TOTAL) * 276

/** Three layers over ten positions with a window of three, the position itself among them. */
const px = (i: number) => 25 + i * 30
const py = (layer: number) => 148 - layer * 38
/** Whether what the last position ends with can have come through position i of a layer. */
const reached = (layer: number, i: number) => i >= 9 - (3 - layer) * 2

export default {
  // attention writes the first change into the stream, the MLP the second; each reads a normalised copy
  block: (
    <Block stream={trace.data}>
      <Box x={56} y={44} w={68} h={40} size={15}>
        注意力
      </Box>
      <Box x={192} y={44} w={68} h={40} size={15}>
        MLP
      </Box>
    </Block>
  ),

  // who may read whom: an encoder's positions all read all; a decoder's only themselves and what came before; with
  // both, the decoder also reads the whole encoder
  "three-shapes": (
    <>
      <Reads x={21} y={90} n={6} reads={() => true} />
      <Reads x={101} y={90} n={6} reads={(r, c) => c <= r} />
      <Reads x={181} y={30} n={12} reads={(r, c) => (r < 6 ? c < 6 : c <= r)} />
    </>
  ),

  // where GPT-2's 124 million parameters are: nearly a third in the table of tokens, the rest in twelve blocks, two
  // thirds of each in its MLP
  "count-params": (
    <>
      {([[22 + wide(TOKENS) / 2, "向量表"], [153, "注意力"], [242, "MLP"]] as const).map(([x, name]) => (
        <Word key={name} x={x} y={25} size={13} middle tone="mid" color={name === "MLP" ? trace.weights : undefined}>
          {name}
        </Word>
      ))}
      <rect x={22} y={38} width={wide(TOKENS) - 2} height={120} rx={3} fill={trace.weights} fillOpacity={0.4} />
      <rect x={22 + wide(TOKENS)} y={38} width={wide(PLACES)} height={120} fill={INK} fillOpacity={0.44} />
      {range(12).map((i) => {
        const x = 26 + wide(TOKENS + PLACES)
        const w = wide(12 * (ATTENTION + MLP)) - 4
        return (
          <g key={i}>
            <rect x={x} y={38 + i * 10.04} width={w / 3 - 1} height={8.2} rx={1.5} fill={INK} fillOpacity={0.3} />
            <rect x={x + w / 3 + 1} y={38 + i * 10.04} width={(w * 2) / 3 - 1} height={8.2} rx={1.5} fill={trace.weights} />
          </g>
        )
      })}
    </>
  ),

  // the same block with today's parts in it: a simpler normalisation, positions as a turn, and, as in the lab, four
  // experts of which each token goes through one
  "modern-llm": (
    <Block norm={trace.weights}>
      <Box x={56} y={38} w={68} h={52} />
      <circle cx={90} cy={64} r={20} fill="none" stroke={INK} strokeOpacity={0.24} strokeWidth={STROKE.thin} />
      <Line d="M90 64V47" dash />
      <Arrow x={90} y={64} to={[104.5, 55.5]} color={trace.weights} width={STROKE.subject} />
      {range(4).map((i) => (
        <Bar key={i} x={192 + (i % 2) * 35} y={39 + Math.floor(i / 2) * 27} w={33} h={23} r={4} tone={i === 1 ? "ink" : "soft"} color={i === 1 ? trace.weights : undefined} />
      ))}
      <Word x={43} y={26} size={12} middle color={trace.weights}>
        RMSNorm
      </Word>
      <Word x={100} y={26} size={12} middle color={trace.weights}>
        RoPE
      </Word>
      <Word x={226} y={26} size={12} middle color={trace.weights}>
        MoE
      </Word>
    </Block>
  ),

  // every position reads itself and the two before it: three layers on, the last one has heard, hand to hand, from six
  // places back, and from nothing further
  "efficient-attention": (
    <>
      {[false, true].map((on) => (
        <Line
          key={String(on)}
          d={range(3).flatMap((l) => range(10).flatMap((i) => range(3).filter((k) => i - k >= 0 && reached(l + 1, i) === on).map((k) => `M${px(i)} ${py(l + 1)}L${px(i - k)} ${py(l)}`))).join("")}
          color={on ? trace.data : undefined}
          tone="soft"
          width={on ? STROKE.join : 1}
        />
      ))}
      {range(4).flatMap((l) => range(10).map((i) => (
        <g key={`${l}${i}`}>
          <circle cx={px(i)} cy={py(l)} r={6} className="fill-popover" stroke={reached(l, i) ? trace.data : INK} strokeOpacity={reached(l, i) ? 1 : 0.4} strokeWidth={STROKE.join} />
          {reached(l, i) && <Dot x={px(i)} y={py(l)} r={6} tone="ink" color={trace.data} />}
        </g>
      )))}
    </>
  ),
} satisfies ChapterArt
