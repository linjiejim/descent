import { trace } from "@/lab/colors"
import { HOOP, heightAt, noise, reinforce, throwShot } from "@/engine/rl-pg.ts"
import { SHOTS, START } from "@/widgets/rl/policy-gradient-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, span, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 策略梯度, five chapters. The throw carries it: a hoop, a ball's arc, then the two knobs as a point on a plane.
 *
 * 1 有些动作列不完   last lesson's table → the throw: arcs at many angles → "直接调策略".
 * 2 直接调策略       the knob plane: a centre (the two knobs) with real noisy shots around it (engine noise) → one
 *                  arc and its score.
 * 3 好就靠近，差就远离  the centre, one good shot and an arrow towards it; one bad shot and an arrow away → REINFORCE.
 * 4 基线             the same scores against the running average: above and below a line.
 * 5 接下来动手       you and the algorithm; then many seeds.
 *
 * The shots are the engine's, seed 7 (the lab starts at seed 1). Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
const BORDER = "var(--border)"

const Z = noise(7, SHOTS)
const CLOUD = Z.slice(0, 14).map((z) => throwShot(START, z))
const GOOD = CLOUD.reduce((a, b) => (b.reward > a.reward ? b : a))
const BAD = CLOUD.reduce((a, b) => (b.reward < a.reward ? b : a))
const RUN = reinforce(START, 7, 8, 1, true)
export const FILM_NUMBERS = { good: GOOD.reward, bad: BAD.reward, shots: SHOTS }

// the knob plane: angle 40…50 → x, speed 5.8…6.8 → y
const px = (angle: number) => 50 + (angle - START.angle) * 5
const py = (speed: number) => 30 - (speed - START.speed) * 40
// the throwing picture
const AX = (m: number) => 14 + m * 17
const AY = (m: number) => 40 - m * 13
const arc = (angle: number, speed: number) =>
  Array.from({ length: 31 }, (_, i) => {
    const x = (i / 30) * 4.6
    const y = heightAt({ angle, speed }, x)
    return `${i ? "L" : "M"}${AX(x).toFixed(1)} ${AY(Math.max(-0.4, Math.min(2.4, y))).toFixed(1)}`
  }).join("")

function ChapterOne({ t, b }: StageProps) {
  const gone = 1 - enter(t, b.dist - 0.4, 0.4)
  if (gone <= 0.01) return null
  const table = gone * (1 - enter(t, b.throw - 0.2, 0.4))
  const hoop = gone * enter(t, b.shoot - 0.2)
  return (
    <>
      <Svg>
        <g opacity={table * enter(t, b.table - 0.3)}>
          {Array.from({ length: 16 }, (_, i) => (
            <rect key={i} x={38 + (i % 4) * 6} y={17 + Math.floor(i / 4) * 6} width={6} height={6} fill="none" stroke={BORDER} strokeWidth={0.3} />
          ))}
        </g>
        <g opacity={hoop}>
          <line x1={10} x2={92} y1={AY(-0.4)} y2={AY(-0.4)} stroke={BORDER} strokeWidth={0.3} />
          <line x1={AX(HOOP.x)} x2={AX(HOOP.x)} y1={AY(HOOP.y - 0.2)} y2={AY(HOOP.y + 0.2)} stroke={trace.good} strokeWidth={1} />
          {[38, 43, 48, 53, 58].map((angle, i) => (
            <path key={angle} d={arc(angle, 6.6 + i * 0.1)} fill="none" stroke={trace.data} strokeWidth={0.35} opacity={enter(t, b.any + i * 0.2)} />
          ))}
        </g>
      </Svg>
      <T x={50} y={46} size={3} o={table * enter(t, b.table)}>一格一个数</T>
      <T x={50} y={47} size={3} o={hoop * enter(t, b.any) * (1 - enter(t, b.direct - 0.2, 0.3))}>角度、速度：任意的数</T>
      <T x={50} y={52} size={3} color={MUTED} o={hoop * enter(t, b.endless) * (1 - enter(t, b.direct - 0.2, 0.3))}>格子列不完</T>
      <Term x={50} y={48} word="直接调策略" gloss="不记每个动作值多少" o={gone * enter(t, b.nomem - 0.1)} />
    </>
  )
}

function Plane({ t, b }: StageProps) {
  const on = span(t, b.dist - 0.1, b.base - 0.3)
  if (on <= 0.01) return null
  const cloudOn = on * enter(t, b.jitter)
  const towards = enter(t, b.good - 0.2)
  const away = enter(t, b.away - 0.2)
  const step = easeInOut(enter(t, b.rule + 1.6, 0.8))
  const cx = lerp(px(START.angle), lerp(px(START.angle), px(GOOD.shot.angle), 0.5), step * (1 - enter(t, b.bad - 0.3)))
  const cy = lerp(py(START.speed), lerp(py(START.speed), py(GOOD.shot.speed), 0.5), step * (1 - enter(t, b.bad - 0.3)))
  const names = on * (1 - enter(t, b.rf - 0.3, 0.3))
  return (
    <>
      <Svg>
        <g opacity={on}>
          <path d="M24 49H78M24 49V9" fill="none" stroke={BORDER} strokeWidth={0.3} />
          <g opacity={cloudOn}>
            {CLOUD.map((s, i) => (
              <circle key={i} cx={px(s.shot.angle)} cy={py(s.shot.speed)} r={0.8} fill={trace.data} opacity={enter(t, b.jitter + i * 0.08)} />
            ))}
          </g>
          <circle cx={cx} cy={cy} r={1.6} fill={trace.weights} />
          <g opacity={towards * (1 - enter(t, b.bad - 0.3))}>
            <circle cx={px(GOOD.shot.angle)} cy={py(GOOD.shot.speed)} r={1.8} fill="none" stroke={trace.good} strokeWidth={0.5} />
            <line x1={px(START.angle)} y1={py(START.speed)} x2={px(GOOD.shot.angle)} y2={py(GOOD.shot.speed)} stroke={trace.good} strokeWidth={0.5} strokeDasharray="1 0.8" />
          </g>
          <g opacity={away}>
            <circle cx={px(BAD.shot.angle)} cy={py(BAD.shot.speed)} r={1.8} fill="none" stroke={trace.error} strokeWidth={0.5} />
            <line x1={px(START.angle)} y1={py(START.speed)} x2={lerp(px(START.angle), px(BAD.shot.angle), -0.6)} y2={lerp(py(START.speed), py(BAD.shot.speed), -0.6)} stroke={trace.error} strokeWidth={0.6} />
          </g>
        </g>
      </Svg>
      <T x={78} y={52} size={2.4} color={MUTED} o={on * enter(t, b.knobs)}>出手角度</T>
      <T x={15} y={10} size={2.4} color={MUTED} o={on * enter(t, b.knobs)}>速度</T>
      <Term x={88} y={20} word="中心" gloss="两个旋钮" color={trace.weights} o={names * enter(t, b.center)} />
      <T x={88} y={34} size={2.6} color={trace.data} o={names * enter(t, b.side)}>旁边的出手</T>
      <T x={12} y={26} size={3} o={names * span(t, b.shot - 0.2, b.rule - 0.2)}>一球一个分</T>
      <T x={12} y={32} size={2.6} color={trace.good} o={names * span(t, b.high, b.rule - 0.2)}>近圈心：高</T>
      <T x={12} y={37} size={2.6} color={trace.error} o={names * span(t, b.low, b.rule - 0.2)}>偏得远：低</T>
      <T x={12} y={26} size={3} color={trace.good} o={names * span(t, b.good, b.bad - 0.2)}>比平时好：靠近</T>
      <T x={12} y={26} size={3} color={trace.error} o={names * enter(t, b.away)}>比平时差：远离</T>
      <T x={12} y={32} size={2.6} color={MUTED} o={names * enter(t, b.much)}>示意方向，</T>
      <T x={12} y={35.4} size={2.6} color={MUTED} o={names * enter(t, b.much)}>真实的步子更小</T>
      <Term x={87} y={28} word="REINFORCE" gloss="一种策略梯度方法" o={on * enter(t, b.rf - 0.1)} size={3.6} />
    </>
  )
}

/** The first eight shots' scores against the running average before each. */
const BARS = RUN.shots.map((s, i) => ({ v: s.reward, base: i ? RUN.shots.slice(0, i).reduce((a, x) => a + x.reward, 0) / i : null }))

function Baseline({ t, b }: StageProps) {
  const on = span(t, b.base - 0.1, b.do - 0.3)
  if (on <= 0.01) return null
  const Y = (v: number) => 43 - v * 28
  return (
    <>
      <Svg>
        <g opacity={on}>
          <path d="M20 43H82" stroke={BORDER} strokeWidth={0.3} fill="none" />
          {BARS.map((s, i) => (
            <g key={i} opacity={enter(t, b.base + i * 0.15)}>
              <rect x={24 + i * 7} y={Y(s.v)} width={4} height={Math.max(0.3, 43 - Y(s.v))} fill={s.base === null ? MUTED : s.v >= s.base ? trace.good : trace.error} opacity={0.75} />
              {s.base !== null && <line x1={23 + i * 7} x2={29 + i * 7} y1={Y(s.base)} y2={Y(s.base)} stroke="var(--foreground)" strokeWidth={0.4} opacity={enter(t, b.avg)} />}
            </g>
          ))}
        </g>
      </Svg>
      <Term x={50} y={10} word="基线" gloss="之前所有球的平均分" o={on * enter(t, b.baseline - 0.1)} />
      <T x={50} y={48} size={2.8} color={MUTED} o={on * enter(t, b.avg) * (1 - enter(t, b.same - 0.3, 0.3))}>绿：比基线高；红：比基线低</T>
      <T x={50} y={48} size={2.8} o={on * span(t, b.same - 0.1, b.shake - 0.3)}>平均来说，挪的方向不变</T>
      <T x={50} y={48} size={2.8} o={on * enter(t, b.shake - 0.1)} scale={spring(t, b.shake)}>抖动能小很多</T>
    </>
  )
}

function Closing({ t, b }: StageProps) {
  const on = enter(t, b.do - 0.1)
  if (on <= 0.01) return null
  return (
    <>
      <Term x={32} y={17} word="你" gloss="拧旋钮，30 球" color={trace.data} o={on * enter(t, b.you)} />
      <Term x={68} y={17} word="算法" gloss="同样的手抖，30 球" color={trace.weights} o={enter(t, b.same2)} />
      <T x={50} y={31} size={3.4} o={enter(t, b.many)}>再看很多个种子</T>
      <T x={50} y={40} size={3} o={enter(t, b.where)}>盯住一：最后那组旋钮平均得几分</T>
      <T x={50} y={47} size={3} o={enter(t, b.spread)}>盯住二：种子之间差多大</T>
    </>
  )
}

function Stage(p: StageProps) {
  return (
    <>
      <ChapterMark t={p.t} chapters={CHAPTERS} />
      <ChapterOne {...p} />
      <Plane {...p} />
      <Baseline {...p} />
      <Closing {...p} />
    </>
  )
}

export const film: LessonFilmDef = { title: "策略梯度", audio, timing, poster: timing.beats.good + 0.5, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
