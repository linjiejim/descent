import { trace } from "@/lab/colors"
import { reach, solve } from "@/widgets/frontier/embodied-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, type LessonFilmDef, type StageProps } from "../../kit"
import { Box, FG, Line, MUTED, Part, SUNK, fade } from "../../transformer/chapter-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

const CHAPTERS = chaptersOf(script, timing)

/*
 * 具身智能, five chapters. The arm is the experiment's (solve and reach); the film shows no count and no miss distance,
 * and never a shifted camera being corrected (the reader bets on that).
 * 1 看、说、做: an arm and a ball; three boxes; error travelling to the fingertip.  → arm stays.
 * 2 把动作说出来: picture + instruction in, action tokens out; bins; continuous.
 * 3 边做边看: move once; look again, a loop arrow.
 * 4 仿真和真机: two tables, sim and real; textures swapped.
 * 5 往下: the arm reaching for the ball, the two knobs named.
 */

const DATA = trace.data
const BALL = { x: 12, y: 22 }

/** the arm from (x, y), one stage unit per cm × s, pointing its hand at `goal` (cm) */
function Arm({ x, y, goal, s = 0.8, o = 1, ball = true }: { x: number; y: number; goal: { x: number; y: number }; s?: number; o?: number; ball?: boolean }) {
  if (o <= 0.001) return null
  const { elbow, hand } = reach(solve(goal), 0)
  return (
    <Svg>
      <g opacity={o}>
        {ball && <circle cx={x + BALL.x * s} cy={y - BALL.y * s} r={1.8} fill={trace.error} />}
        <path d={`M${x} ${y}L${x + elbow.x * s} ${y - elbow.y * s}L${x + hand.x * s} ${y - hand.y * s}`} fill="none" stroke={DATA} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={x + hand.x * s} cy={y - hand.y * s} r={0.9} fill="var(--foreground)" />
        <circle cx={x} cy={y} r={1.6} fill="var(--foreground)" />
      </g>
    </Svg>
  )
}

const between = (p: number) => ({ x: lerp(-18, BALL.x, p), y: lerp(14, BALL.y, p) })

function One({ t, b }: StageProps) {
  if (t > b.vla + 0.6) return null
  const out = fade(t, b.vla)
  const p = easeInOut((t - b.act) / 1.2)
  return (
    <>
      <Part x={22} y={24} w={20} h={8} label="输出：字" o={enter(t, b.words, 0.3) * fade(t, b.see - 0.4) * out} />
      <Part x={22} y={36} w={20} h={8} label="要的：动作" color={DATA} o={enter(t, b.move, 0.3) * fade(t, b.see - 0.4) * out} />
      <Arm x={70} y={46} goal={between(p)} o={enter(t, 0.3, 0.4) * out} />
      {["看", "说", "做"].map((n, i) => (
        <Part key={n} x={14 + i * 14} y={24} w={10} h={8} label={n} color={DATA} o={enter(t, [b.see, b.say, b.act][i], 0.3) * out} />
      ))}
      <Line d="M19.5 24H22.5M33.5 24H36.5" p={enter(t, b.say, 0.4)} o={out} />
      <T x={28} y={36} size={3} weight={600} o={enter(t, b.tip, 0.3) * fade(t, b.cam - 0.3) * out}>
        偏差一路传到指尖
      </T>
      {["相机看错位置", "动作说得太粗", "手臂和图纸不一样"].map((n, i) => (
        <T key={n} x={28} y={35 + i * 6} size={2.8} o={enter(t, [b.cam, b.coarse, b.arm][i], 0.3) * out}>
          {n}
        </T>
      ))}
    </>
  )
}

function Two({ t, b }: StageProps) {
  if (t < b.vla - 0.1 || t > b.loop + 0.6) return null
  const out = fade(t, b.loop)
  const bins = fade(t, b.cont - 0.4)
  return (
    <>
      <Part x={17} y={22} w={20} h={8} label="看到的画面" o={enter(t, b.vla, 0.3) * out} />
      <Part x={17} y={34} w={20} h={8} label="「碰红球」" o={enter(t, b.vla + 0.2, 0.3) * out} />
      <Line d="M28 22L39 28M28 34L39 28" p={enter(t, b.write - 0.5, 0.5)} o={out} />
      <Part x={50} y={28} w={20} h={12} label="大模型" color={DATA} o={enter(t, b.vla + 0.4, 0.3) * out} />
      <Line d="M61 28H69" p={enter(t, b.write, 0.4)} o={out} color={FG} sw={0.5} />
      {[0, 1, 2].map((i) => (
        <Part key={i} x={74 + i * 8} y={28} w={7} h={7} label={"动作"} size={2.4} color={trace.good} o={enter(t, b.write + i * 0.25, 0.3) * bins * out} />
      ))}
      <Term x={50} y={13} word="视觉-语言-动作模型" gloss="VLA" o={enter(t, b.name - 0.4, 0.3) * out} size={3.8} />
      {Array.from({ length: 24 }, (_, i) => (
        <Box key={i} x={30 + i * 1.75} y={45} w={1.45} h={4} rx={0.2} o={enter(t, b.cut - 0.3, 0.3) * bins * out} fill={i === 15 ? DATA : SUNK} stroke="none" />
      ))}
      <T x={50} y={51} size={2.8} o={enter(t, b.cut, 0.3) * bins * out}>
        一个量切成 256 格（示意只画了几格），写成一个整数
      </T>
      <Line d="M72 31Q77 22 82 29T90 25" p={enter(t, b.cont, 0.8)} o={out} color={trace.good} sw={0.8} />
      <T x={70} y={42} size={2.8} o={enter(t, b.cont, 0.3) * fade(t, b.new - 0.3) * out}>
        另一种：生成连续的一段动作
      </T>
      <T x={50} y={46} size={3} weight={600} o={enter(t, b.new, 0.3) * out}>
        训练数据里没有的动作，不会凭空多出来（RT-2 论文）
      </T>
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.loop - 0.1 || t > b.gap + 0.6) return null
  const out = fade(t, b.gap)
  const first = easeInOut((t - b.once) / 1)
  return (
    <>
      <Arm x={28} y={46} goal={{ x: lerp(-18, 8, first), y: lerp(14, 27, first) }} o={enter(t, b.loop, 0.4) * out} />
      <T x={72} y={16} size={3} o={enter(t, b.once + 0.6, 0.3) * fade(t, b.closed - 0.5) * out}>
        动完就算，错了不知道
      </T>
      <Part x={72} y={22} w={14} h={7} label="看" color={DATA} o={enter(t, b.closed - 0.5, 0.3) * out} />
      <Part x={62} y={36} w={14} h={7} label="做" color={DATA} o={enter(t, b.closed - 0.3, 0.3) * out} />
      <Part x={82} y={36} w={14} h={7} label="改指令" color={DATA} o={enter(t, b.closed - 0.1, 0.3) * out} />
      <Line d="M79 23Q87 25 84 32M75 37H70M60 32Q58 25 65 23" p={enter(t, b.closed, 0.8)} o={out} />
      <Term x={72} y={45} word="闭环" o={enter(t, b.closed, 0.3) * out} size={3.8} />
      <T x={50} y={52} size={2.8} weight={600} o={enter(t, b.which, 0.3) * out}>
        这一眼看到了什么，决定改不改得动
      </T>
    </>
  )
}

function Four({ t, b }: StageProps) {
  if (t < b.gap - 0.1 || t > b.recap + 0.6) return null
  const out = fade(t, b.recap)
  const texture = t > b.mix ? Math.floor((t - b.mix) * 3) % 3 : 0
  // the texture behind the simulated arm: the same little squares, shuffled
  const step = [3, 5, 7][texture]
  return (
    <>
      <Box x={28} y={30} w={34} h={24} o={enter(t, b.gap, 0.4) * out} fill={SUNK} stroke={MUTED} />
      {Array.from({ length: 70 }, (_, i) => (
        <Box key={i} x={13 + (i % 10) * 3.3} y={21 + Math.floor(i / 10) * 3} w={2.4} h={2.2} rx={0.2} o={enter(t, b.mix, 0.3) * out * ((i * step) % 11 < 4 ? 0.35 : 0)} fill={texture === 1 ? trace.good : DATA} stroke="none" />
      ))}
      <Arm x={28} y={40} goal={BALL} s={0.55} o={enter(t, b.gap + 0.2, 0.4) * out} />
      <Term x={28} y={12} word="仿真" o={enter(t, b.sim, 0.3) * out} size={3.8} />
      <Box x={72} y={30} w={34} h={24} o={enter(t, b.diff - 0.6, 0.4) * out} stroke={FG} />
      <Arm x={72} y={40} goal={{ x: 15, y: 19 }} s={0.55} o={enter(t, b.diff - 0.4, 0.4) * out} />
      <Term x={72} y={12} word="真机" o={enter(t, b.diff - 0.6, 0.3) * out} size={3.8} />
      <T x={50} y={48} size={2.8} o={enter(t, b.diff, 0.3) * fade(t, b.mix - 0.3) * out}>
        画面和物理都对不齐（示意）
      </T>
      <T x={50} y={48} size={2.8} o={enter(t, b.mix, 0.3) * fade(t, b.real - 0.3) * out}>
        仿真里的纹理来回换
      </T>
      <T x={50} y={48} size={3.2} weight={600} o={enter(t, b.real, 0.3) * out}>
        上了真机，重新检验
      </T>
    </>
  )
}

function Five({ t, b }: StageProps) {
  if (t < b.recap - 0.1) return null
  return (
    <>
      <Arm x={28} y={46} goal={{ x: -14, y: 20 }} o={enter(t, b.recap, 0.4)} />
      <T x={72} y={16} size={3} o={enter(t, b.two, 0.3)}>
        两节机械臂
      </T>
      <T x={72} y={23} size={3} color={trace.error} weight={600} o={enter(t, b.goal, 0.3)}>
        指令：碰红球
      </T>
      <Part x={72} y={31} w={30} h={7} label="说：规则程序代替" color={DATA} o={enter(t, b.prog, 0.3)} />
      <T x={72} y={40} size={2.8} o={enter(t, b.bend, 0.3)}>
        相机装偏 · 前臂加长
      </T>
      <T x={72} y={47} size={3.4} weight={600} o={enter(t, b.count, 0.3)}>
        盯住：碰到几个
      </T>
    </>
  )
}

function Stage(p: StageProps) {
  return (
    <>
      <ChapterMark t={p.t} chapters={CHAPTERS} />
      <One {...p} />
      <Two {...p} />
      <Three {...p} />
      <Four {...p} />
      <Five {...p} />
    </>
  )
}

export const film: LessonFilmDef = { title: "具身智能", audio, timing, poster: timing.beats.act + 1.5, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
