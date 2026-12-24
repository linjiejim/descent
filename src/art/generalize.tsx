import { Arrow, Axes, Bar, Curve, Dot, Line, Paper, STROKE, Word, range, type ChapterArt } from "jim-learn/kit/art"
import { circles } from "@/engine/data"
import { rng } from "@/engine/rng"
import { trace } from "@/lab/colors"
import { Arc, Points, type Pt } from "./parts"

/** The point the film follows: its three scores, and what softmax makes of them. */
const SCORES = [-0.46, 1.17, -1.2]
const PROBS = SCORES.map((s) => Math.exp(s) / SCORES.reduce((sum, t) => sum + Math.exp(t), 0))
const CLASSES = ["A", "B", "C"]

/** The chapter's ring data (generalize/boundary-data.ts), the first 110 points. */
const RING = circles(200, 0.05, rng(3))
const ringOf = (label: number, put: (x: number, y: number) => Pt) => RING.points.slice(0, 110).filter((_, i) => RING.labels[i] === label).map(([x, y]) => put(x, y))
/** From above, and from the side with every point lifted to x₁² + x₂². */
const above = (x: number, y: number): Pt => [87 + x * 58, 90 - y * 58]
const lifted = (x: number, y: number): Pt => [233 + x * 54, 152 - (x * x + y * y) * 96]
/** Where the lesson's flat board cuts: any height from 0.32 to 0.57 sorts all the points. */
const CUT = 0.45

/** The lesson's twelve training points, and the polynomials of degree 3 and 11 that fit them best (Legendre coefficients). */
const TRAIN: Pt[] = [[0.02, -0.22], [0.13, 1.12], [0.21, 0.38], [0.3, 1.2], [0.36, 1.05], [0.47, 0.31], [0.57, -0.75], [0.62, -1.15], [0.72, -1.28], [0.79, -0.82], [0.85, -0.73], [0.96, -0.29]]
const DEGREE_3 = [-0.053, -0.966, 0.046, 1.428]
const DEGREE_11 = [0.425013, -1.00853, 1.90688, 3.07811, 1.57818, 4.56302, -0.265579, 7.90186, -1.2881, 5.41952, -0.856559, 1.60979]
function poly(coef: number[], x: number) {
  const t = 2 * x - 1
  const p = [1, t]
  for (let k = 1; k < coef.length - 1; k++) p.push(((2 * k + 1) * t * p[k] - k * p[k - 1]) / (k + 1))
  return coef.reduce((sum, c, k) => sum + c * p[k], 0)
}

/** The second experiment of 正则化与容量: features → test error on 20 points, bare and with weights held back (λ = 0.01). */
const BARE: Pt[] = [[1, 0.67], [2, 0.273], [3, 0.265], [4, 0.161], [5, 0.18], [6, 0.207], [8, 0.2], [10, 0.203], [13, 0.201], [14, 0.541], [15, 0.418], [16, 0.471], [17, 0.788], [18, 3.68], [19, 5.1], [20, 7.36], [21, 7.11], [23, 6.43], [24, 2.7], [25, 1.88], [27, 1.33], [30, 1.3], [33, 1.04], [38, 0.747], [44, 0.598], [50, 0.503], [60, 0.435], [80, 0.326], [100, 0.281], [150, 0.244], [250, 0.225], [400, 0.219]]
const HELD: Pt[] = [[1, 0.67], [2, 0.271], [3, 0.259], [4, 0.16], [6, 0.194], [10, 0.189], [16, 0.198], [20, 0.196], [27, 0.194], [50, 0.191], [120, 0.19], [400, 0.189]]
/** Both axes logarithmic: 1 to 400 features, an error of 0.13 to 8. */
const errorLine = (points: Pt[]) => `M${points.map(([p, e]) => `${36 + (Math.log(p) / Math.log(400)) * 256} ${150 - (Math.log(e / 0.13) / Math.log(8 / 0.13)) * 124}`).join("L")}`

export default {
  // one point's three scores, and the same three as probabilities: softmax makes them positive and adding up to 1
  classification: (
    <>
      {SCORES.map((s, i) => (
        <g key={i}>
          <Bar x={90 + Math.min(0, s) * 50} y={32 + i * 44} w={Math.abs(s) * 50} h={28} r={2} tone={i === 1 ? "ink" : "soft"} color={i === 1 ? trace.data : undefined} />
          <Word x={s < 0 ? 104 : 76} y={46 + i * 44} size={14} middle color={i === 1 ? trace.data : undefined} tone="mid">
            {CLASSES[i]}
          </Word>
        </g>
      ))}
      <Line d="M90 22V158" tone="mid" />
      <Arrow x={168} y={90} w={34} />
      {PROBS.map((p, i) => {
        const y = 24 + PROBS.slice(0, i).reduce((sum, q) => sum + q * 132, 0)
        return (
          <g key={i}>
            <rect x={224} y={y + 1} width={58} height={p * 132 - 2} rx={2} fill={i === 1 ? trace.data : "var(--foreground)"} fillOpacity={i === 1 ? 1 : 0.2} />
            <Word x={296} y={y + p * 66} size={13} middle color={i === 1 ? trace.data : undefined} tone="mid">
              {CLASSES[i]}
            </Word>
          </g>
        )
      })}
      <Word x={253} y={24 + (PROBS[0] + PROBS[1] / 2) * 132} size={16} middle className="fill-background">
        0.78
      </Word>
    </>
  ),

  // no straight line parts the disc from the ring; lift every point by its distance from the middle, squared, and a
  // flat cut does, which seen from above is a circle
  "decision-boundary": (
    <>
      <circle cx={87} cy={90} r={Math.sqrt(CUT) * 58} fill={trace.weights} fillOpacity={0.14} />
      <rect x={166} y={152 - CUT * 96} width={134} height={CUT * 96 + 6} rx={3} fill={trace.weights} fillOpacity={0.14} />
      {[above, lifted].map((put, i) => (
        <g key={i}>
          <Points at={ringOf(0, put)} r={2.6} />
          {ringOf(1, put).map(([x, y], k) => (
            <Dot key={k} x={x} y={y} r={2.6} tone="ink" />
          ))}
        </g>
      ))}
      <circle cx={87} cy={90} r={Math.sqrt(CUT) * 58} fill="none" stroke={trace.weights} strokeWidth={STROKE.subject} />
      <Line d={`M166 ${152 - CUT * 96}H300`} color={trace.weights} width={STROKE.subject} />
    </>
  ),

  // degree 11 goes through all twelve points and swings wildly between them; degree 3 misses them all a little and has
  // the shape they came from
  overfitting: (
    <>
      <Curve x={28} y={20} w={264} h={140} from={0.012} to={0.968} steps={160} f={(x) => (poly(DEGREE_11, x) + 2.3) / 4.6} color={trace.error} />
      <Curve x={28} y={20} w={264} h={140} from={0.012} to={0.968} f={(x) => (poly(DEGREE_3, x) + 2.3) / 4.6} tone="mid" />
      {TRAIN.map(([x, y]) => (
        <Dot key={x} x={28 + ((x - 0.012) / 0.956) * 264} y={160 - ((y + 2.3) / 4.6) * 140} r={5} tone="ink" />
      ))}
    </>
  ),

  // double descent: the test error shoots up where there are as many features as points, 20, and comes down again as
  // the model grows; holding the weights back takes the peak away
  regularization: (
    <>
      <Axes x={36} y={22} w={256} h={128} />
      <Line d={errorLine(HELD)} tone="mid" width={STROKE.subject} />
      <Line d={`M${36 + (Math.log(20) / Math.log(400)) * 256} 34V150`} tone="mid" dash />
      <Line d={errorLine(BARE)} color={trace.error} width={STROKE.subject} />
      <Word x={36 + (Math.log(20) / Math.log(400)) * 256} y={162} size={13} middle tone="mid">
        20
      </Word>
    </>
  ),

  // 270, 90 and 90 rows: back and forth between learning and choosing as often as you like, on to the test once
  "train-val-test": (
    <>
      {([[22, 152, 45, undefined], [184, 50, 15, undefined], [248, 50, 15, trace.good]] as const).map(([x, w, n, color]) => (
        <g key={x}>
          <Paper x={x} y={66} w={w} h={92} />
          {range(n).map((i) => (
            <Dot key={i} x={x + 12 + (i % (n / 5)) * (n === 45 ? 16 : 13)} y={80 + Math.floor(i / (n / 5)) * 16} r={3.6} tone={color ? "ink" : "mid"} color={color} />
          ))}
        </g>
      ))}
      <Arc from={[86, 58]} to={[210, 58]} bow={30} />
      <Arc from={[190, 58]} to={[112, 58]} bow={-12} />
      <Arc from={[222, 58]} to={[273, 58]} bow={22} color={trace.good} width={STROKE.subject} />
    </>
  ),
} satisfies ChapterArt
