import { Arrow, Box, Dot, INK, Line, Paper, STROKE, Word, range, type ChapterArt } from "jim-learn/kit/art"
import { trace } from "@/lab/colors"
import { Arc, Bars, Contours, Net, Points, neuronAt, type Pt } from "./parts"

/** A step of a calculation, or a number that goes into it. */
function Node({ x, y, r = 16, size = 16, children }: { x: number; y: number; r?: number; size?: number; children: string }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} className="fill-popover" stroke={INK} strokeOpacity={0.6} strokeWidth={STROKE.join} />
      <Word x={x} y={y} size={size} middle>
        {children}
      </Word>
    </>
  )
}

/** The film's network, one input, two hidden layers of two, one output: thirteen parameters. */
const NET = { x: 34, y: 52, w: 206, h: 92, layers: [1, 2, 2, 1] }
/** Back along a wire, from neuron to neuron, stopping short of both. */
function Back({ from, to, width = STROKE.subject }: { from: Pt; to: Pt; width?: number }) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]]
  const len = Math.hypot(dx, dy)
  const at = (d: number): Pt => [from[0] + (dx / len) * d, from[1] + (dy / len) * d]
  return <Arrow x={at(16)[0]} y={at(16)[1]} to={[...at(len - 17)]} color={trace.fourth} width={width} />
}

/**
 * The fit chapter's loss, turned so that its valley lies flat: it bends 7.6 across and 0.37 along. From the lessons'
 * start A, sixteen steps at a learning rate of 0.24, the last step carried over by `beta`.
 */
const ACROSS = 7.601
const ALONG = 0.374
function walk(beta: number) {
  let [u, v] = [-3.765, 0.781]
  let [du, dv] = [0, 0]
  return [
    [u, v] as const,
    ...range(16).map(() => {
      du = beta * du + ALONG * u
      dv = beta * dv + ACROSS * v
      u -= 0.24 * du
      v -= 0.24 * dv
      return [u, v] as const
    }),
  ]
}

/**
 * How large each of 20 layers' output is before training, against the largest, for starting weights of standard
 * deviation 0.20, 0.25 and 0.30 (the lab's own check-up): it fades, holds, and blows up.
 */
const LAYERS = [
  { std: "0.20", v: [1, 0.707, 0.643, 0.517, 0.437, 0.309, 0.212, 0.14, 0.103, 0.075, 0.053, 0.03, 0.027, 0.022, 0.016, 0.015, 0.011, 0.01, 0.008, 0.006] },
  { std: "0.25", v: [0.93, 0.82, 0.93, 0.94, 1, 0.88, 0.76, 0.63, 0.57, 0.52, 0.46, 0.33, 0.37, 0.38, 0.33, 0.4, 0.37, 0.4, 0.4, 0.41] },
  { std: "0.30", v: [0.071, 0.075, 0.103, 0.123, 0.157, 0.167, 0.172, 0.17, 0.187, 0.205, 0.218, 0.184, 0.25, 0.306, 0.325, 0.465, 0.514, 0.668, 0.794, 1] },
]

/** The lab's healthy run and its five patients: training and validation loss after so many steps. */
const AT = [0, 10, 20, 40, 60, 100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600]
const RUNS = [
  [[0.7, 0.69, 0.68, 0.65, 0.6, 0.36, 0.18, 0.1, 0.07, 0.05, 0.04, 0.04, 0.04, 0.03, 0.03, 0.03], [0.7, 0.69, 0.68, 0.64, 0.6, 0.36, 0.18, 0.1, 0.08, 0.07, 0.07, 0.07, 0.07, 0.07, 0.07, 0.07]],
  [[0.7, 0.7, 0.69, 0.69, 0.69, 0.69, 0.68, 0.66, 0.65, 0.63, 0.62, 0.59, 0.57, 0.53, 0.5, 0.46], [0.7, 0.69, 0.69, 0.69, 0.69, 0.68, 0.67, 0.66, 0.64, 0.63, 0.61, 0.59, 0.56, 0.53, 0.5, 0.46]],
  [[0.7, 0.66, 0.64, 0.54, 0.37, 0.12, 0.06, 0.02, 0.01, 0.01, 0, 0, 0, 0, 0, 0], [0.7, 0.67, 0.65, 0.6, 0.53, 0.4, 0.47, 0.43, 0.45, 0.46, 0.48, 0.5, 0.51, 0.53, 0.54, 0.56]],
  [[0.7, 0.71, 0.7, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69], [0.7, 0.71, 0.7, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69, 0.69]],
  [[0.7, 0.69, 0.69, 0.68, 0.68, 0.67, 0.66, 0.65, 0.65, 0.64, 0.63, 0.63, 0.62, 0.62, 0.62, 0.61], [0.7, 0.7, 0.71, 0.73, 0.73, 0.73, 0.74, 0.75, 0.76, 0.76, 0.77, 0.78, 0.79, 0.81, 0.82, 0.82]],
  [[0.72, 0.7, 0.7, 0.69, 0.69, 0.69, 0.68, 0.67, 0.64, 0.63, 0.63, 0.62, 0.62, 0.62, 0.62, 0.62], [0.72, 0.7, 0.69, 0.69, 0.69, 0.69, 0.68, 0.66, 0.64, 0.64, 0.64, 0.63, 0.63, 0.63, 0.63, 0.63]],
]

export default {
  // the loss of one neuron, (tanh(wx + b) − y)², step by step; back from it, every step passes on what it receives
  // times its own derivative, down to the weight's gradient
  autograd: (
    <g transform="translate(0 10)">
      <Arrow x={48} y={48} to={[69, 68]} />
      <Arrow x={48} y={112} to={[69, 92]} />
      <Arrow x={132} y={46} to={[132, 59]} />
      <Arrow x={232} y={46} to={[232, 59]} />
      {([[101, 112], [152, 160], [204, 212], [252, 261]] as const).map(([a, b]) => (
        <Arrow key={a} x={a} y={80} to={[b, 80]} />
      ))}
      {([[36, 36, "x"], [36, 124, "w"], [132, 32, "b"], [232, 32, "y"]] as const).map(([x, y, name]) => (
        <Word key={name} x={x} y={y} size={18} middle color={name === "w" ? trace.fourth : undefined}>
          {name}
        </Word>
      ))}
      <Node x={82} y={80} size={18}>
        ×
      </Node>
      <Node x={132} y={80} size={18}>
        +
      </Node>
      <Box x={163} y={65} w={38} h={30} size={13}>
        tanh
      </Box>
      <Node x={232} y={80} size={18}>
        −
      </Node>
      <Node x={280} y={80} size={14}>
        x²
      </Node>
      {([[282, 236, "2e"], [228, 186, "1"], [178, 136, "1−ŷ²"], [128, 88, "1"]] as const).map(([a, b, k]) => (
        <g key={a}>
          <Arc from={[a, 102]} to={[b, 102]} bow={14} color={trace.fourth} width={STROKE.subject} />
          <Word x={(a + b) / 2} y={132} size={13} middle color={trace.fourth}>
            {k}
          </Word>
        </g>
      ))}
      <Arc from={[80, 102]} to={[50, 124]} bow={7} color={trace.fourth} width={STROKE.subject} />
      <Word x={78} y={132} size={13} middle color={trace.fourth}>
        x
      </Word>
    </g>
  ),

  // back from the loss along the wires; the first hidden neuron fed two, so what comes back along both is added:
  // 0.476 − 0.682 = −0.206
  backprop: (
    <>
      <Net {...NET} r={14} />
      <Arrow x={258} y={98} w={12} />
      <Box x={274} y={81} w={30} h={34} size={16}>
        L
      </Box>
      <Back from={neuronAt(NET, 3, 0)} to={neuronAt(NET, 2, 0)} />
      <Back from={neuronAt(NET, 3, 0)} to={neuronAt(NET, 2, 1)} />
      <Back from={neuronAt(NET, 2, 0)} to={neuronAt(NET, 1, 0)} />
      <Back from={neuronAt(NET, 2, 1)} to={neuronAt(NET, 1, 0)} />
      <Back from={neuronAt(NET, 1, 0)} to={neuronAt(NET, 0, 0)} />
      <circle cx={neuronAt(NET, 1, 0)[0]} cy={neuronAt(NET, 1, 0)[1]} r={14} fill={trace.fourth} />
      <Word x={138} y={38} size={13} middle color={trace.fourth}>
        0.476
      </Word>
      <Word x={170} y={98} size={13} middle color={trace.fourth}>
        −0.682
      </Word>
      <Word x={88} y={28} size={13} middle color={trace.fourth} weight={600}>
        −0.206
      </Word>
    </>
  ),

  // sixteen steps from the same start at the same learning rate, down the same valley: gradient descent bounces from
  // wall to wall; with momentum the bounces cancel out and the way along the valley adds up
  optimizers: (
    <>
      {[0, 0.5].map((beta, i) => {
        const path = walk(beta).map(([u, v]): Pt => [160 + u * 26, 52 + i * 76 - v * 26])
        const color = i ? trace.fourth : undefined
        return (
          <g key={beta}>
            <Contours x={160} y={52 + i * 76} a={134} b={29.7} k={[1 / 3, 2 / 3, 1]} />
            <Line d={`M${path.map((p) => p.join(" ")).join("L")}`} color={color} tone="ink" width={STROKE.join} />
            <Points at={path} r={2.6} color={color} />
            <Dot x={path[0][0]} y={path[0][1]} r={5} tone="ink" color={color} />
          </g>
        )
      })}
    </>
  ),

  "deep-nets": LAYERS.map(({ std, v }, i) => (
    <g key={std}>
      <Word x={38} y={48 + i * 48} size={13} middle tone="mid" color={i === 1 ? trace.good : undefined}>
        {std}
      </Word>
      <Bars x={66} y={62 + i * 48} v={v} w={9} gap={2.8} h={38} lit={i === 1 ? range(20) : []} color={trace.good} />
    </g>
  )),

  // the healthy run and the five to diagnose, each by its shape: too slow, learnt by heart, stuck from the start on
  // the 0.69 of a blind guess, wrong labels, too small; training in grey, validation in colour
  debugging: RUNS.map((run, i) => {
    const [x, y] = [20 + (i % 3) * 96, 22 + Math.floor(i / 3) * 72]
    const line = (v: number[]) => `M${v.map((loss, k) => `${x + 8 + (AT[k] / 600) * 72} ${y + 56 - loss * 56}`).join("L")}`
    return (
      <g key={i}>
        <Paper x={x} y={y} w={88} h={64} r={6} />
        <Line d={`M${x + 8} ${y + 56 - 0.693 * 56}h72`} tone="mid" dash />
        <Line d={line(run[0])} tone="mid" width={2} />
        <Line d={line(run[1])} color={trace.loss} width={2} />
      </g>
    )
  }),
} satisfies ChapterArt
