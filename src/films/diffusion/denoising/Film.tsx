import { trace } from "@/lab/colors"
import { Digit, Dots } from "@/widgets/diffusion/diffusion-draw"
import { LAB_TITLE, run } from "@/widgets/diffusion/DenoiseTimeLab"
import { LAB_TITLE as DIGITS_TITLE, STEPS } from "@/widgets/diffusion/DenoiseDigitsLab"
import { START_U, mixCoefficients, ddimStep, onShape, predictNoise, realPoints, startNoise } from "@/widgets/diffusion/points-core"
import { pixelFrames } from "@/widgets/diffusion/mnist-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 学会去噪, five chapters. A ring of 200 points carries the film out to noise and back.
 *
 * 1 前向过程   the ring; noise is mixed in (the points drift, x = cos·data + sin·noise, computed) until only noise → 前向过程.
 * 2 猜噪声     one clean point, the arrow that noise pushes it along, the noisy point; the net's own guess (predictNoise)
 *   as a second arrow; the loss averages squared component errors before scaling; then the guess taken back off → the clean point.
 * 3 反向       the same cloud: the real 20-step sampling run of the experiment, frame by frame → 扩散模型.
 * 4 换成图片   four digits from noise (pixelFrames, the second experiment's run).
 * 5 动手       the two experiment titles and the distance.
 * Which way of spacing few steps is better (the prediction) is never said or shown.
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
const DATA = realPoints("ring", 200, 3)
const NOISE = startNoise(200, 3)
export const FILM_RUN = run("ring", 20, "even")
const DIGITS = pixelFrames(STEPS, 8, 7)

const CX = 50
const CY = 31
const S = 9.5

/** The one point of chapter 2: clean, the noise mixed into it, what the net reads off the noisy point. */
export const ONE = (() => {
  const x0 = onShape("ring", 0.1)
  const eps: [number, number] = [1.2, 0.9]
  const u = 0.25
  const { c, s } = mixCoefficients(u)
  const x: [number, number] = [c * x0[0] + s * eps[0], c * x0[1] + s * eps[1]]
  const g = predictNoise(Float32Array.from(x), u, "ring")
  const guess: [number, number] = [g[0], g[1]]
  const loss = eps.reduce((sum, v, i) => sum + (guess[i] - v) ** 2, 0) / eps.length
  const restored = ddimStep(Float32Array.from(x), g, u, 0)
  const back: [number, number] = [restored[0], restored[1]]
  return { x0, eps, x, guess, back, loss, c, s }
})()

const during = (t: number, a: number, z: number, fin = 0.4, fout = 0.35) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const head = (t: number, from: number, to: number, text: string) => (
  <T x={50} y={6.5} size={3.4} weight={600} o={during(t, from, to - 0.1, 0.3, 0.25)}>
    {text}
  </T>
)

/** The data mixed with noise at level u. */
const mixed = (u: number) => {
  const { c, s } = mixCoefficients(u)
  return DATA.map((v, i) => c * v + s * NOISE[i])
}

function One({ t, b }: StageProps) {
  if (t > b.back1 + 0.6) return null
  const o = 1 - enter(t, b.back1 - 0.1, 0.5)
  const u = lerp(0, 0.35, easeInOut((t - b.plus) / 1.6)) + lerp(0, 0.35, easeInOut((t - b.big) / 2)) + lerp(0, 0.3, easeInOut((t - b.only + 0.3) / 1.2))
  const { c: data, s: noise } = mixCoefficients(u)
  return (
    <>
      <Svg>
        <Dots points={mixed(u)} cx={CX} cy={CY} scale={S} r={0.45} opacity={o * enter(t, b.pts - 0.2, 0.6)} />
      </Svg>
      {head(t, b.noise - 0.2, b.pts - 0.2, "从噪声造东西：先反着来")}
      {head(t, b.pts - 0.1, b.plus - 0.2, "数据点排成一个环")}
      {head(t, b.plus - 0.1, b.only - 0.4, "给每个点掺噪声")}
      {head(t, b.only - 0.3, b.term - 0.4, "只剩噪声")}
      <Term x={50} y={6} size={3.8} word="前向过程" gloss="从数据走到噪声，不用学" o={during(t, b.term - 0.1, b.back1 - 0.2)} />
      {(["原来的点", "噪声"] as const).map((name, k) => (
        <div key={name}>
          <Svg>
            <rect x={k ? 90 : 6} y={46 - 26 * (k ? noise : data)} width={4} height={26 * (k ? noise : data)} fill={k ? trace.error : trace.data} stroke="none" opacity={o * enter(t, b.big - 0.3, 0.4)} />
          </Svg>
          <T x={k ? 92 : 8} y={49.5} size={2.4} color={MUTED} o={o * enter(t, b.big - 0.3, 0.4)}>
            {name}
          </T>
        </div>
      ))}
      <T x={8} y={16} size={2.4} color={MUTED} o={o * enter(t, b.big - 0.3, 0.4)}>
        混合系数
      </T>
    </>
  )
}

/** Chapter 2 looks closely at one stretch of the ring. */
const ZOOM = 27
const px = (p: [number, number]) => [44 + (p[0] - 0.89) * ZOOM, 33 - (p[1] - 0.65) * ZOOM] as const
const ARC = Array.from({ length: 24 }, (_, i) => onShape("ring", (i - 3) / 120)).flatMap((p) => [...px(p)])

function Arrow({ from, to, color, o }: { from: readonly [number, number]; to: readonly [number, number]; color: string; o: number }) {
  const a = Math.atan2(to[1] - from[1], to[0] - from[0])
  const tip = (d: number) => `${to[0] - 1.4 * Math.cos(a + d)} ${to[1] - 1.4 * Math.sin(a + d)}`
  return <path d={`M${from[0]} ${from[1]}L${to[0]} ${to[1]}M${tip(0.5)}L${to[0]} ${to[1]}L${tip(-0.5)}`} stroke={color} strokeWidth={0.45} opacity={o} />
}

function Two({ t, b }: StageProps) {
  if (t < b.back1 - 0.2 || t > b.start + 0.5) return null
  const o = 1 - enter(t, b.start - 0.2, 0.5)
  const { x0, x, guess, back, loss, c, s } = ONE
  const clean = px([c * x0[0], c * x0[1]])
  const noisy = px(x)
  const real = px(x0)
  // the guess drawn from the same tail as the true noise, so the two arrows can be compared
  const guessTip = px([c * x0[0] + s * guess[0], c * x0[1] + s * guess[1]])
  const taken = easeInOut((t - b.calc + 0.3) / 0.9)
  const at = [lerp(noisy[0], px(back)[0], taken), lerp(noisy[1], px(back)[1], taken)] as const
  return (
    <>
      {head(t, b.back1, b.clean - 0.2, "要学的：往回走")}
      {head(t, b.clean - 0.1, b.see - 0.2, "训练题：我们自己掺的噪声，自己知道")}
      {head(t, b.see - 0.1, b.far - 0.2, "网络看带噪的点和噪声大小，猜噪声")}
      {head(t, b.far - 0.1, b.hard - 0.2, `噪声预测的均方误差 = ${loss.toFixed(6)}`)}
      {head(t, b.hard - 0.1, b.q - 0.2, "噪声越大，越难还原原来的干净点")}
      {head(t, b.q - 0.1, b.start - 0.3, "干净点系数不为零，才能反推干净点")}
      <Svg>
        <g opacity={o}>
          <path d={ARC.reduce((d, v, i) => d + (i % 2 ? `${v.toFixed(2)}h0` : `M${v.toFixed(2)} `), "")} stroke={MUTED} strokeWidth={0.7} strokeLinecap="round" />
          <circle cx={real[0]} cy={real[1]} r={1} fill={trace.data} stroke="none" opacity={enter(t, b.clean - 0.2, 0.3)} />
          <circle cx={clean[0]} cy={clean[1]} r={0.5} fill={MUTED} stroke="none" opacity={during(t, b.mix - 0.2, b.q)} />
          <Arrow from={clean} to={noisy} color={trace.error} o={during(t, b.mix, b.calc)} />
          <circle cx={at[0]} cy={at[1]} r={1} fill={t > b.calc + 0.5 ? trace.good : trace.error} stroke="none" opacity={enter(t, b.mix + 0.3, 0.3)} />
          <Arrow from={clean} to={guessTip} color={trace.weights} o={during(t, b.gs, b.calc)} />
        </g>
      </Svg>
      <T x={real[0] - 2} y={real[1] - 2.6} size={2.6} anchor="end" o={o * enter(t, b.clean - 0.1, 0.3)}>
        干净点
      </T>
      <T x={noisy[0] + 2.5} y={noisy[1]} size={2.6} anchor="start" color={trace.error} o={during(t, b.mix + 0.2, b.calc)}>
        带噪的点
      </T>
      <T x={8} y={46} size={2.6} anchor="start" color={trace.error} o={during(t, b.know - 0.2, b.calc)}>
        红：真实噪声乘系数
      </T>
      <T x={8} y={50.5} size={2.6} anchor="start" color={trace.weights} o={during(t, b.gs, b.calc)}>
        紫：预测噪声乘同一系数
      </T>
      <T x={8} y={50.5} size={2.6} anchor="start" color={trace.good} o={enter(t, b.calc + 0.4, 0.3) * o}>
        绿：按猜的噪声算回来的点
      </T>
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.start - 0.3 || t > b.pic + 0.4) return null
  const o = enter(t, b.start - 0.2, 0.5) * (1 - enter(t, b.pic - 0.3, 0.45))
  const n = FILM_RUN.frames.length - 1
  // one visible step on 问网络, one on 再问一次, the rest run together until 二十步
  const f = t < b.part ? 0 : t < b.re ? 1 : t < b.re + 1 ? 2 : Math.min(n, 2 + Math.floor(Math.max(0, t - b.re - 1) * ((n - 2) / Math.max(0.5, b.ok - b.re - 1))))
  return (
    <>
      <Svg>
        <g opacity={o}>
          <Dots points={FILM_RUN.frames[f]} cx={CX} cy={CY} scale={S} r={0.45} />
          <Dots points={DATA} cx={CX} cy={CY} scale={S} r={0.3} color={MUTED} opacity={0.5 * during(t, b.nc - 0.2, b.dm - 0.3)} />
        </g>
      </Svg>
      {head(t, b.start - 0.2, b.ask - 0.2, `随机噪声起步，初始噪声水平 ${START_U}`)}
      {head(t, b.ask - 0.1, b.ok - 0.3, "猜噪声 → 去掉一部分 → 再猜")}
      {head(t, b.ok - 0.2, b.nc - 0.3, `${n} 步走完`)}
      {head(t, b.nc - 0.2, b.dm - 0.3, "灰点是数据：蓝点不是照抄它们")}
      <Term x={50} y={6} size={3.8} word="扩散模型" gloss="训练时加噪，生成时去噪" o={during(t, b.dm - 0.1, b.pic - 0.3)} />
      <T x={8} y={30} size={3} anchor="start" o={o} className="tabular">
        第 {f} 步
      </T>
    </>
  )
}

function Four({ t, b }: StageProps) {
  if (t < b.pic - 0.3 || t > b.drag) return null
  const o = enter(t, b.pic - 0.1, 0.45) * (1 - enter(t, b.drag - 0.45, 0.4))
  const f = Math.floor(lerp(0, STEPS, Math.min(1, Math.max(0, (t - b.snow) / (b.stroke + 1.2 - b.snow)))))
  return (
    <>
      {head(t, b.pic - 0.1, b.hand - 0.2, "一张图也是一长串数")}
      {head(t, b.hand - 0.1, b.snow - 0.2, "14 × 14 = 196 个像素")}
      {head(t, b.snow - 0.1, b.drag - 0.4, "这次网络直接猜干净图")}
      <Svg>
        <g opacity={o} stroke="none">
          {[0, 1, 2, 3].map((i) => (
            <Digit key={i} image={DIGITS.noisy[f].subarray(i * 196, (i + 1) * 196).map((v) => Math.max(-1, Math.min(1, v)))} x={9 + i * 21} y={19} size={18} />
          ))}
        </g>
      </Svg>
      <T x={50} y={44} size={2.8} color={MUTED} o={o} className="tabular">
        第 {f} / {STEPS} 步
      </T>
    </>
  )
}

function Five({ t, b }: StageProps) {
  if (t < b.drag - 0.4) return null
  return (
    <>
      <T x={12} y={13} size={3.4} weight={600} anchor="start" o={enter(t, b.drag - 0.3, 0.4)}>
        1　{LAB_TITLE}
      </T>
      <T x={17} y={21} size={2.8} anchor="start" o={enter(t, b.few - 0.2, 0.4)}>
        步数压少，距离还能守住吗
      </T>
      <T x={17} y={28} size={2.8} anchor="start" o={enter(t, b.three - 0.2, 0.4)}>
        步子怎么分：三种办法
      </T>
      <T x={17} y={36} size={3} weight={600} anchor="start" color={trace.data} o={enter(t, b.dist - 0.2, 0.4)}>
        形状距离看两件事：贴近、铺全
      </T>
      <T x={12} y={47} size={3.4} weight={600} anchor="start" o={enter(t, b.small, 0.4)}>
        2　{DIGITS_TITLE}
      </T>
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <One {...props} />
      <Two {...props} />
      <Three {...props} />
      <Four {...props} />
      <Five {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "学会去噪", audio, timing, poster: timing.beats.ok + 0.5, Stage, chapters: CHAPTERS }

export default function DenoisingFilm() {
  return <LessonFilm film={film} />
}
