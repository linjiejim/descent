import { trace } from "@/lab/colors"
import { Dots } from "@/widgets/diffusion/diffusion-draw"
import { LAB_TITLE } from "@/widgets/diffusion/GenerativeGuessLab"
import { rng } from "@/engine"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 生成是什么, four chapters. One cloud of dots (a wave, not one of the experiment's three rounds) carries the film.
 *
 * 1 生成是什么   dots appear one by one (the examples) → one more drops in, ringed (像，但不是照抄) → the term 生成模型.
 * 2 分布（背下来不行） the dots stay; grid cells behind them shade by how many dots they hold (分布) → two-step caption
 *   → shading shrinks to exactly the seen dots (记下来) → new green dots fall beside → shading spreads a little → then
 *   everywhere, and a fake sample appears in empty space → settles back to the sensible shading.
 * 3 四条路线      the cloud shrinks away; four panels appear one per route, each a small moving picture:
 *   自回归 cells filling one by one; VAE random numbers → 解码 → dot; GAN maker and judge arrows; 扩散 noise → wave.
 * 4 动手          a board with painted cells and the experiment's title.
 * No counts from the experiment are on screen. Times come only from beats.
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"

const r = rng(5)
const wave = (n: number): [number, number][] =>
  Array.from({ length: n }, () => {
    const x = r.uniform(-1.8, 1.8)
    return [x, 0.75 * Math.sin(x * 2) + 0.12 * r.normal(0, 1)]
  })
const SEEN = wave(40)
const NEW = wave(30)

const CX = 50
const CY = 31
const S = 14
const sx = (x: number) => CX + x * S
const sy = (y: number) => CY - y * S

const COLS = 12
const ROWS = 9
const CW = (4 * S) / COLS
const CH = (3 * S) / ROWS
const cellOf = ([x, y]: [number, number]) => [Math.min(11, Math.max(0, Math.floor((x + 2) * 3))), Math.min(8, Math.max(0, Math.floor((1.5 - y) * 3)))]
const count = Array<number>(COLS * ROWS).fill(0)
for (const p of SEEN) {
  const [c, row] = cellOf(p)
  count[row * COLS + c]++
}
/** How far each cell is from the curve the dots follow: the sensible spread. */
const fair = count.map((_, i) => {
  const x = -2 + ((i % COLS) + 0.5) / 3
  const y = 1.5 - (Math.floor(i / COLS) + 0.5) / 3
  if (Math.abs(x) > 1.85) return 0
  const d = Math.abs(y - 0.75 * Math.sin(x * 2))
  return Math.exp(-(d * d) / 0.08)
})
const max = Math.max(...count)

const during = (t: number, a: number, z: number, fin = 0.4, fout = 0.35) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const head = (t: number, from: number, to: number, text: string) => (
  <T x={50} y={6.5} size={3.4} weight={600} o={during(t, from, to - 0.1, 0.3, 0.25)}>
    {text}
  </T>
)

function Cloud({ t, b }: StageProps) {
  if (t > b.four + 1) return null
  const out = 1 - enter(t, b.four - 0.2, 0.6)
  const shown = Math.floor(lerp(0, SEEN.length, enter(t, b.ex - 0.3, 1.6)))
  const density = enter(t, b.den - 0.2, 0.6)
  const toSeen = easeInOut((t - b.rem) / 0.8)
  const toFair = easeInOut((t - b.sh) / 0.9)
  const toAll = easeInOut((t - b.all) / 0.8)
  const back = easeInOut((t - b.ex2 + 0.2) / 0.9)
  const fresh = Math.floor(lerp(0, NEW.length, enter(t, b.nw - 0.2, 1.4)))
  return (
    <g opacity={out}>
      {count.map((c, i) => {
        const dense = (c / max) * 0.75
        const memo = c ? 0.55 : 0
        let v = lerp(dense, memo, toSeen)
        v = lerp(v, fair[i] * 0.6, toFair)
        v = lerp(v, 0.3, toAll)
        v = lerp(v, fair[i] * 0.6, back)
        return <rect key={i} x={sx(-2) + (i % COLS) * CW} y={sy(1.5) + Math.floor(i / COLS) * CH} width={CW - 0.25} height={CH - 0.25} fill={trace.weights} stroke="none" opacity={v * density} />
      })}
      {shown > 0 && <Dots points={SEEN.slice(0, shown).flat()} cx={CX} cy={CY} scale={S} r={0.6} />}
      {fresh > 0 && <Dots points={NEW.slice(0, fresh).flat()} cx={CX} cy={CY} scale={S} r={0.5} color={trace.good} opacity={1 - enter(t, b.all - 0.3, 0.4)} />}
      {/* the one new example of chapter 1 */}
      <g opacity={during(t, b.alike - 0.2, b.dot - 0.3)}>
        <circle cx={sx(0.55)} cy={sy(0.75 * Math.sin(1.1) + 0.1)} r={0.8} fill={trace.good} stroke="none" />
        <circle cx={sx(0.55)} cy={sy(0.75 * Math.sin(1.1) + 0.1)} r={1.8} stroke={trace.good} />
      </g>
      {/* a sample where nothing should be */}
      <g opacity={during(t, b.fake - 0.1, b.ex2 - 0.2)}>
        <circle cx={sx(1.6)} cy={sy(1.2)} r={0.8} fill={trace.error} stroke="none" />
        <circle cx={sx(1.6)} cy={sy(1.2)} r={1.8} stroke={trace.error} />
      </g>
    </g>
  )
}

function Words({ t, b }: StageProps) {
  if (t > b.four) return null
  return (
    <>
      {head(t, b.ans - 0.2, b.new, "前面的模型：回答问题")}
      {head(t, b.new, b.gm - 0.3, "现在：造出新东西")}
      <Term x={50} y={6} size={3.8} word="生成模型" gloss="看过例子，拿出像它们的新样本" o={during(t, b.gm - 0.2, b.dot - 0.4)} />
      {head(t, b.dot - 0.2, b.d - 0.3, "一个例子 = 一个点")}
      <Term x={50} y={6} size={3.8} word="分布" gloss="哪里出现得多，哪里出现得少" o={during(t, b.d - 0.2, b.learn - 0.3)} />
      {head(t, b.learn - 0.2, b.rem - 0.3, "① 学出分布　② 从里面采样")}
      {head(t, b.rem - 0.2, b.sh - 0.3, "只记下见过的点？")}
      {head(t, b.sh - 0.2, b.all - 0.3, "没见过的位置也要分到一点可能")}
      {head(t, b.all - 0.2, b.ex2 - 0.4, "到处都给：空白处冒出假样本")}
      {head(t, b.ex2 - 0.3, b.four - 0.1, "给哪里、给多少：从例子里学")}
      <T x={sx(0.55) + 4} y={sy(0.75 * Math.sin(1.1) + 0.1) - 3} size={2.6} anchor="start" color={trace.good} o={during(t, b.alike, b.dot - 0.3)}>
        像它们，但不是照抄
      </T>
      <T x={50} y={53} size={2.6} color={MUTED} o={during(t, b.nw, b.all - 0.3)}>
        绿点：后来才来的新点
      </T>
    </>
  )
}

const PX = [6, 29.5, 53, 76.5]
const noise = (() => {
  const q = rng(9)
  return SEEN.map(() => [q.normal(0, 0.8), q.normal(0, 0.8)] as [number, number])
})()

function Routes({ t, b }: StageProps) {
  if (t < b.four - 0.3 || t > b.role) return null
  const out = 1 - enter(t, b.role - 0.5, 0.45)
  const at = [b.r1, b.r2, b.r3, b.r4]
  const names = ["自回归", "变分自编码器", "生成对抗网络", "扩散"]
  const lines = ["一次添一小块", "随机数 → 解码", "一个造，一个挑毛病", "从噪声一步步去噪"]
  const filled = Math.floor(lerp(0, 16, enter(t, b.piece - 0.2, 1.8)))
  const clean = easeInOut((t - b.steps + 0.1) / 1.8)
  const way = enter(t, b.way - 0.3, 0.4)
  const panel = (i: number) => enter(t, at[i] - 0.25, 0.4) * out * (i < 3 ? 1 - 0.65 * way : 1)
  return (
    <>
      {head(t, b.four - 0.2, b.way - 0.3, "怎么学分布：四条常见路线")}
      {head(t, b.way - 0.2, b.pros - 0.3, "这一章主要走扩散这条路")}
      {head(t, b.pros - 0.2, b.role - 0.4, "这里只讲它们怎么造样本")}
      <Svg>
        {PX.map((x, i) => (
          <rect key={i} x={x - 1} y={14} width={19.5} height={25} rx={1} stroke="var(--border)" opacity={panel(i)} />
        ))}
        <g opacity={panel(0)}>
          {Array.from({ length: 16 }, (_, k) => (
            <rect key={k} x={PX[0] + 2.75 + (k % 4) * 3} y={20 + Math.floor(k / 4) * 3} width={2.7} height={2.7} stroke="none" fill={k < filled ? trace.data : "var(--muted)"} />
          ))}
        </g>
        <g opacity={panel(1)}>
          {[0.3, 0.8, 0.5, 0.9].map((v, k) => (
            <rect key={k} x={PX[1] + 1 + k * 1.6} y={28 - v * 6} width={1.2} height={v * 6} stroke="none" fill={trace.weights} opacity={enter(t, b.rand - 0.1 + k * 0.1, 0.3)} />
          ))}
          <path d={`M${PX[1] + 8} 25h4m-1.2 -1l1.2 1l-1.2 1`} stroke={MUTED} opacity={enter(t, b.dec - 0.2, 0.3)} />
          <circle cx={PX[1] + 15} cy={25} r={1.2} stroke="none" fill={trace.data} opacity={enter(t, b.dec + 0.2, 0.3)} />
        </g>
        <g opacity={panel(2)}>
          <rect x={PX[2] + 0.5} y={22} width={6} height={6} rx={0.6} stroke={trace.data} opacity={enter(t, b.mk - 0.2, 0.3)} />
          <rect x={PX[2] + 11} y={22} width={6} height={6} rx={0.6} stroke={trace.error} opacity={enter(t, b.judge - 0.2, 0.3)} />
          <path d={`M${PX[2] + 7} 23.5h3.4m-1 -.9l1 .9l-1 .9`} stroke={MUTED} opacity={enter(t, b.judge, 0.3)} />
          <path d={`M${PX[2] + 10.4} 26.5h-3.4m1 -.9l-1 .9l1 .9`} stroke={trace.error} opacity={enter(t, b.judge + 0.5, 0.3)} />
        </g>
        <g opacity={panel(3)}>
          <Dots points={SEEN.flatMap((p, k) => [lerp(noise[k][0], p[0], clean), lerp(noise[k][1], p[1], clean)])} cx={PX[3] + 8.75} cy={27} scale={3.2} r={0.4} />
        </g>
      </Svg>
      {names.map((n, i) => (
        <T key={n} x={PX[i] + 8.75} y={17.5} size={2.6} weight={600} o={panel(i)}>
          {n}
        </T>
      ))}
      {lines.map((n, i) => (
        <T key={n} x={PX[i] + 8.75} y={35.5} size={2.4} color={MUTED} o={panel(i)}>
          {n}
        </T>
      ))}
      <T x={PX[1] + 15} y={30} size={2.4} color={MUTED} o={enter(t, b.dec, 0.3) * panel(1)}>
        样本
      </T>
      <T x={PX[2] + 3.5} y={31} size={2.4} o={enter(t, b.mk - 0.2, 0.3) * panel(2)}>
        造
      </T>
      <T x={PX[2] + 14} y={31} size={2.4} o={enter(t, b.judge - 0.2, 0.3) * panel(2)}>
        挑
      </T>
      <T x={50} y={45} size={2.6} color={MUTED} o={enter(t, b.poem - 0.2, 0.3) * during(t, b.poem - 0.2, b.r2 - 0.3)}>
        前面那个一个字一个字写诗的模型，就是自回归
      </T>
    </>
  )
}

/** The cells the demonstration paints: the ones along the curve. */
const PAINT = fair.map((v, i) => (v > 0.45 ? i : -1)).filter((i) => i >= 0)

function Play({ t, b }: StageProps) {
  if (t < b.role - 0.5) return null
  const o = enter(t, b.role - 0.3, 0.45)
  const painted = Math.floor(lerp(0, PAINT.length, enter(t, b.grid - 0.3, 1.4)))
  const fresh = Math.floor(lerp(0, NEW.length, enter(t, b.two100 - 0.2, 1)))
  return (
    <>
      <T x={50} y={6.5} size={3.6} weight={600} o={o}>
        {LAB_TITLE}
      </T>
      <Svg>
        <g opacity={o}>
          {Array.from({ length: COLS * ROWS }, (_, i) => (
            <rect key={i} x={sx(-2) + (i % COLS) * CW} y={sy(1.5) + Math.floor(i / COLS) * CH} width={CW - 0.25} height={CH - 0.25} stroke="var(--border)" strokeWidth={0.15} fill={PAINT.slice(0, painted).includes(i) ? trace.weights : "none"} fillOpacity={0.35} />
          ))}
          <Dots points={SEEN.flat()} cx={CX} cy={CY} scale={S} r={0.55} opacity={enter(t, b.forty - 0.3, 0.4)} />
          {fresh > 0 && <Dots points={NEW.slice(0, fresh).flat()} cx={CX} cy={CY} scale={S} r={0.5} color={trace.good} />}
        </g>
      </Svg>
      <T x={50} y={53.5} size={3} weight={600} o={enter(t, b.sur - 0.2, 0.4)}>
        盯住「意外程度」：越低越好
      </T>
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Svg>
        <Cloud {...props} />
      </Svg>
      <Words {...props} />
      <Routes {...props} />
      <Play {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "生成是什么", audio, timing, poster: timing.beats.side + 0.6, Stage, chapters: CHAPTERS }

export default function GenerativeFilm() {
  return <LessonFilm film={film} />
}
