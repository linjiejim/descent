import { trace } from "@/lab/colors"
import n from "@/widgets/pretraining/train-gpt-numbers.json"
import { CHECKPOINTS, COMMON_CHARS, LOSS_WINDOW, MAX_STEPS, MODEL, PROBE_SAMPLES, TOP_CHARS, TRAIN, loss2 } from "@/widgets/pretraining/train-gpt-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, span, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 亲手训练一个小 GPT, six chapters. One thing carries the film: the model's writing, first as noise, then the four
 * rulers that measure it, then the two loss lines, then the same numbers beside a real large model. Every number on
 * screen is read from train-gpt-numbers.json (the recorded run). The film never says which of the things is learned
 * first: that is the reader's bet, under the film.
 *
 * 1 从一堆乱码开始   the step-0 writing types in → the missing marks are flagged → the writing shrinks to the top and the
 *   parameter cells fill the middle (same model) → cells give way to the objective (读 → 猜下一个 token → 预训练) → the
 *   noise sits above what the same model wrote at step 3200 (labelled): the road between them.
 * 2 一步训练做什么   a training couplet → its slots 5，5。↵ light one by one → tokens (303) → a window of 24 tokens, an
 *   arrow from each input to its target down and right → the loss bar (示意) and the update → the chance line.
 * 3 怎么知道学到了什么  the loss value lifts into the corner of a time line → 13 stops drawn on it → one stop opens
 *   into 50 tries (dots) → the four rulers listed one by one → 合格联句 steps back, the other three get a question mark.
 * 4 换成没练过的呢    the two questions → the squares split: 913 to practise, 101 held out → the two real loss lines
 *   draw from the same axes (training falls, held-out turns up) → 过拟合.
 * 5 和大模型差在哪    two columns: ours and Llama 3 (paper, 2024), headings first, rows with the voice.
 * 6 接下来动手做什么   the lab in miniature: the button, the time line, the two goals, the card; then the blind test
 *   (one example of six); then the two sheets of 「写一首」, empty: the outputs are the reader's to see.
 *
 * Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)

const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const FG = "var(--foreground)"
const BAD = trace.error
const GOOD = trace.good

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  params: n.params,
  couplets: n.couplets,
  vocab: n.vocab,
  held: n.heldCouplets,
  train: n.trainCouplets,
  batch: TRAIN.batchSize,
  block: MODEL.blockSize,
  chance: n.chance,
  read: TRAIN.batchSize * MODEL.blockSize * CHECKPOINTS[CHECKPOINTS.length - 1],
  stops: CHECKPOINTS.length,
  samples: PROBE_SAMPLES,
  firstHasMarks: /[，。]/.test(n.first),
}

const chars = (s: string) => Array.from(s)

/** A row of characters in boxes: x is the left edge, w one box. */
function Boxes({ x, y, w, text, o = 1, lit = -1, color = FG, size = 3, upTo = 99 }: { x: number; y: number; w: number; text: string; o?: number; lit?: number; color?: string; size?: number; upTo?: number }) {
  if (o <= 0.01) return null
  return (
    <>
      <Svg>
        <g opacity={o}>
          {chars(text).map((c, i) =>
            i < upTo ? <rect key={i} x={x + i * w + 0.15} y={y - w / 2 + 0.15} width={w - 0.3} height={w - 0.3} rx={0.5} fill={i === lit ? "var(--muted)" : "none"} stroke={c === "，" || c === "。" || c === "↵" ? trace.weights : "var(--border)"} strokeWidth={0.2} /> : null,
          )}
        </g>
      </Svg>
      {chars(text).map((c, i) =>
        i < upTo ? (
          <T key={i} x={x + i * w + w / 2} y={y} size={size} color={color} o={o}>
            {c}
          </T>
        ) : null,
      )}
    </>
  )
}

const typed = (t: number, at: number, dur: number, total: number) => Math.round(total * enter(t, at, dur))

function ChapterOne({ t, b, still }: StageProps) {
  const first = chars(n.first)
  const count = typed(t, b.go, 2.2, first.length)
  const up = still ? (t >= b.random ? 1 : 0) : easeInOut(enter(t, b.random - 0.3, 0.8))
  const shown = first.slice(0, count).join("")
  const cells = span(t, b.random, b.pre - 0.2, 0.4, 0.3)
  const obj = span(t, b.pre, b.ask - 0.2, 0.4, 0.3)
  const road = span(t, b.ask, b.data + 0.2, 0.4, 0.3)
  const after = chars(n.after)
  const y = lerp(27, 13, up)
  return (
    <>
      <T x={50} y={lerp(17, 8, up)} size={2.6} color={MUTED} o={enter(t, b.made - 0.6)}>
        小模型接着「春」往下写（真实输出，第 0 步）
      </T>
      <T x={50} y={27} size={9} weight={600} o={enter(t, 0.6) * (1 - enter(t, b.go - 0.3, 0.3))}>
        春
      </T>
      <T x={50} y={y} size={3.2} o={enter(t, b.go - 0.2) * (1 - enter(t, b.data, 0.4))}>
        {shown.slice(0, 15)}
      </T>
      <T x={50} y={y + 4.4} size={3.2} o={enter(t, b.go) * (1 - enter(t, b.data, 0.4))}>
        {shown.slice(15)}
      </T>
      <T x={50} y={40} size={3.4} weight={600} color={BAD} o={span(t, b.nomark, b.random - 0.2)}>
        没有逗号，没有句号
      </T>
      {cells > 0.01 && (
        <>
          <Svg>
            <g opacity={cells}>
              {Array.from({ length: 144 }, (_, i) => {
                const v = ((i * 73 + 29) % 101) / 101
                return <rect key={i} x={26 + (i % 24) * 2} y={24 + Math.floor(i / 24) * 2} width={1.8} height={1.8} fill={trace.weights} opacity={0.12 + 0.7 * v} />
              })}
            </g>
          </Svg>
          <T x={50} y={41} size={4.6} weight={600} o={cells} scale={lerp(0.9, 1, spring(t, b.params))} className="tabular">
            {n.params} 个参数
          </T>
          <T x={50} y={46.5} size={2.6} color={MUTED} o={enter(t, b.rand) * cells}>
            部分随机初始化，部分设为固定值
          </T>
        </>
      )}
      {obj > 0.01 && (
        <>
          <T x={24} y={32} size={3.6} o={enter(t, b.read) * obj}>
            很多文本
          </T>
          <Svg>
            <path d="M34 32H44M42 30.5L44 32L42 33.5" fill="none" stroke={MUTED} strokeWidth={0.35} opacity={enter(t, b.guess) * obj} />
          </Svg>
          <T x={57} y={32} size={3.6} o={enter(t, b.guess) * obj}>
            猜下一个 token
          </T>
          <Term x={50} y={42} word="预训练" gloss="只练猜下一个 token" o={enter(t, b.term) * obj} />
        </>
      )}
      {road > 0.01 && (
        <>
          <Svg>
            <path d="M50 24.5V35M47.8 32.6L50 35L52.2 32.6" fill="none" stroke={MUTED} strokeWidth={0.4} opacity={enter(t, b.what) * road} />
          </Svg>
          <T x={50} y={29.5} size={2.6} anchor="start" color={MUTED} o={enter(t, b.what) * road}>
            {"　"}中间要经过什么
          </T>
          <T x={50} y={40} size={3.2} o={enter(t, b.what + 0.4) * road}>
            {after.slice(0, 18).join("")}
          </T>
          <T x={50} y={44.4} size={3.2} o={enter(t, b.what + 0.4) * road}>
            {after.slice(18).join("")}
          </T>
          <T x={50} y={49.5} size={2.4} color={MUTED} o={enter(t, b.what + 0.4) * road}>
            同一个小模型训到第 {CHECKPOINTS[CHECKPOINTS.length - 1]} 步后接着「春」写的（真实输出）
          </T>
        </>
      )}
    </>
  )
}

function ChapterTwo({ t, b }: StageProps) {
  const line = `${n.example}↵`
  const w = 5
  const x0 = 50 - (chars(line).length * w) / 2
  const corpus = span(t, b.data, b.step - 0.2, 0.4, 0.3)
  const train = span(t, b.step, b.chance - 0.2, 0.4, 0.3)
  const chance = span(t, b.chance, b.stop + 0.2, 0.4, 0.3)
  const lit = t >= b.newline ? 12 : t >= b.dot ? 11 : t >= b.comma ? 5 : -1
  // the first 12 of a window the model reads: the example couplet of the training text
  const win = chars(`${line}${line}`).slice(0, 12).join("")
  const losses = span(t, b.lossW, b.chance - 0.2)
  return (
    <>
      {corpus > 0.01 && (
        <>
          <T x={50} y={11} size={2.8} color={MUTED} o={enter(t, b.small) * corpus}>
            五言绝句和五言律诗中，字频排前 {TOP_CHARS} 的汉字
          </T>
          <T x={50} y={18} size={5.6} weight={600} o={enter(t, b.count) * corpus} scale={lerp(0.9, 1, spring(t, b.count))} className="tabular">
            {n.couplets} 联
          </T>
          <Boxes x={x0} y={29} w={w} text={line} lit={lit} o={enter(t, b.shape) * corpus} />
          <T x={x0 + 2.5 * w} y={35} size={2.6} color={MUTED} o={enter(t, b.five) * corpus}>
            五个字
          </T>
          <T x={x0 + 8.5 * w} y={35} size={2.6} color={MUTED} o={enter(t, b.comma) * corpus}>
            五个字
          </T>
          <T x={x0 + 12.5 * w} y={35} size={2.6} color={MUTED} o={enter(t, b.newline) * corpus}>
            换行
          </T>
          <Term x={50} y={43} word="一个 token" gloss="这里一个字（或标点、换行）就是一个" o={enter(t, b.token) * corpus} size={3.6} />
          <T x={50} y={51} size={3.6} weight={600} o={enter(t, b.n303) * corpus} className="tabular">
            一共 {n.vocab} 种 token
          </T>
        </>
      )}
      {train > 0.01 && (
        <>
          <T x={50} y={10} size={2.8} color={MUTED} o={enter(t, b.draw) * train}>
            训练一步：抽 {TRAIN.batchSize} 段，每段 {MODEL.blockSize} 个 token（这里画 12 个）
          </T>
          <Boxes x={20} y={18} w={5} text={win} o={train} upTo={typed(t, b.draw, 0.8, 12)} />
          <Boxes x={25} y={27} w={5} text={chars(`${line}${line}`).slice(1, 13).join("")} color={GOOD} o={enter(t, b.each) * train} upTo={typed(t, b.each, 1.6, 12)} />
          <Svg>
            <g opacity={train}>
              {Array.from({ length: typed(t, b.each, 1.6, 12) }, (_, i) => (
                <path key={i} d={`M${23.3 + i * 5} 20.8L${26.3 + i * 5} 24.2M${24.9 + i * 5} 23.8L${26.3 + i * 5} 24.2L${26.2 + i * 5} 22.8`} fill="none" stroke={MUTED} strokeWidth={0.22} />
              ))}
            </g>
          </Svg>
          <T x={16} y={18} size={2.4} anchor="end" color={MUTED} o={train}>
            读到
          </T>
          <T x={21} y={27} size={2.4} anchor="end" color={MUTED} o={enter(t, b.each) * train}>
            要猜
          </T>
          <T x={50} y={35} size={2.6} color={MUTED} o={losses}>
            给正确 token 的概率越低，损失越大
          </T>
          <Svg>
            <g opacity={losses}>
              <path d="M30 41H70" stroke="var(--border)" strokeWidth={1.6} />
              <path d={`M30 41H${lerp(68, 52, easeInOut(enter(t, b.nudge, 1)))}`} stroke={trace.loss} strokeWidth={1.6} />
            </g>
          </Svg>
          <T x={28} y={41} size={3} anchor="end" o={losses}>
            损失
          </T>
          <T x={72} y={41} size={2.4} anchor="start" color={FAINT} o={losses}>
            示意
          </T>
          <T x={50} y={48.5} size={3} o={enter(t, b.grad) * losses}>
            按梯度更新参数，目标是降低损失
          </T>
        </>
      )}
      {chance > 0.01 && (
        <>
          <T x={50} y={10} size={2.8} color={MUTED} o={chance}>
            还没训练时，下一个 token 是谁都差不多
          </T>
          <Svg>
            <g opacity={enter(t, b.guessing) * chance}>
              {Array.from({ length: 60 }, (_, i) => (
                <rect key={i} x={20 + i} y={30 - 4 - ((i * 37) % 7) * 0.12} width={0.6} height={4 + ((i * 37) % 7) * 0.12} fill={trace.data} />
              ))}
              <path d="M19 30H81" stroke="var(--input)" strokeWidth={0.3} />
            </g>
          </Svg>
          <T x={50} y={34} size={2.4} color={FAINT} o={enter(t, b.guessing) * chance}>
            示意：{n.vocab} 种 token 各分到约 1/{n.vocab} 的机会
          </T>
          <T x={50} y={44} size={5.6} weight={600} o={enter(t, b.l57) * chance} scale={lerp(0.9, 1, spring(t, b.l57))} className="tabular">
            损失约 {n.chance.toFixed(1)}
          </T>
        </>
      )}
    </>
  )
}

const RULERS = [
  { name: "常见字", how: `训练联句中最常用的 ${COMMON_CHARS} 个汉字占比` },
  { name: "标点在位", how: "逗号句号落在第 6、12 位" },
  { name: "合格联句", how: "五字，逗号，五字，句号，换行" },
  { name: "搭配见过", how: "半句内的字对，训练联句里见过" },
]

function ChapterThree({ t, b }: StageProps) {
  const head = span(t, b.stop, b.fixed + 0.2, 0.3, 0.3)
  const line = span(t, b.fixed, b.held - 0.2, 0.4, 0.3)
  const q = enter(t, b.orderQ, 0.5)
  const open = span(t, b.r1, b.held - 0.2, 0.4, 0.3)
  const sx = (i: number) => 8 + (84 * i) / (CHECKPOINTS.length - 1)
  const at = [b.m1, b.m2, b.m3, b.m4]
  return (
    <>
      <T x={50} y={24} size={3.6} o={enter(t, b.only) * head}>
        损失变小了
      </T>
      <T x={50} y={33} size={4.4} weight={600} o={enter(t, b.what2) * head}>
        可它学到了什么？
      </T>
      {line > 0.01 && (
        <>
          <Svg>
            <g opacity={line}>
              <path d="M8 13H92" stroke="var(--input)" strokeWidth={0.3} />
              {CHECKPOINTS.map((s, i) => (
                <circle key={s} cx={sx(i)} cy={13} r={0.9 * enter(t, b.fixed + i * 0.08, 0.3) + (i === 5 ? 0.5 * enter(t, b.r1, 0.4) : 0)} fill={i === 5 && t >= b.r1 ? trace.weights : MUTED} />
              ))}
            </g>
          </Svg>
          {[0, 5, CHECKPOINTS.length - 1].map((i) => (
            <T key={i} x={sx(i)} y={17} size={2.4} color={MUTED} o={enter(t, b.write) * line} className="tabular">
              第 {CHECKPOINTS[i]} 步
            </T>
          ))}
          <Term x={50} y={24} word="停靠点" gloss="停下来看它一眼的步数" o={enter(t, b.stopW) * line * (1 - enter(t, b.r1 - 0.3, 0.3))} />
        </>
      )}
      {open > 0.01 && (
        <>
          <Svg>
            <g opacity={enter(t, b.fifty) * open}>
              {Array.from({ length: PROBE_SAMPLES }, (_, i) => (
                <rect key={i} x={6 + (i % 5) * 4} y={22 + Math.floor(i / 5) * 2.7} width={3.4} height={1.7} rx={0.4} fill={trace.weights} opacity={0.55 * enter(t, b.fifty + i * 0.02, 0.2)} />
              ))}
            </g>
          </Svg>
          <T x={15.7} y={51} size={2.6} color={MUTED} o={enter(t, b.fifty) * open} className="tabular">
            试写 {PROBE_SAMPLES} 次
          </T>
          {RULERS.map((r, i) => (
            <Term key={r.name} x={32} y={23 + i * 7.6} word={r.name} gloss={r.how} o={enter(t, at[i]) * open * (i === 2 ? 1 - 0.6 * q : 1)} anchor="start" size={3.2} color={[trace.second, trace.weights, trace.good, trace.data][i]} />
          ))}
          <T x={84} y={33} size={5.6} weight={600} o={q * open} scale={lerp(0.8, 1, spring(t, b.orderQ))}>
            顺序？
          </T>
          <T x={84} y={40} size={2.4} color={MUTED} o={q * open}>
            合格联句除外
          </T>
          <T x={84} y={45} size={2.6} color={MUTED} o={enter(t, b.bet) * open}>
            看完片子先押一个
          </T>
        </>
      )}
    </>
  )
}

const LOSS = { x0: 14, x1: 61, yb: 44, yt: 13, lo: 2.5, hi: 6 }
const lx = (s: number) => LOSS.x0 + ((LOSS.x1 - LOSS.x0) * s) / MAX_STEPS
const ly = (v: number) => LOSS.yb - ((LOSS.yb - LOSS.yt) * (Math.min(LOSS.hi, Math.max(LOSS.lo, v)) - LOSS.lo)) / (LOSS.hi - LOSS.lo)

function ChapterFour({ t, b, still }: StageProps) {
  const split = span(t, b.held, b.val - 0.2, 0.4, 0.3)
  const curves = span(t, b.val, b.big + 0.2, 0.4, 0.3)
  // the page's own reading: means of 25 steps, so the line starts at step 25
  const trainPts = n.train
  const valPts = n.stops.map((s) => ({ step: s.step, loss: s.val }))
  const p = easeInOut(enter(t, b.val + 0.3, b.up - b.val))
  const upTo = (pts: { step: number; loss: number }[]) =>
    pts
      .filter((q) => q.step <= MAX_STEPS * p)
      .map((q, i) => `${i ? "L" : "M"}${lx(q.step).toFixed(2)} ${ly(q.loss).toFixed(2)}`)
      .join("")
  const last = n.stops[n.stops.length - 1]
  const low = Math.min(...n.stops.map((s) => s.val))
  return (
    <>
      {split > 0.01 && (
        <>
          <T x={29} y={12} size={3.4} o={enter(t, b.learn) * split}>
            新联句猜得怎样？
          </T>
          <T x={71} y={12} size={3.4} o={enter(t, b.memo) * split}>
            输出有没有原样重合？
          </T>
          <Svg>
            {Array.from({ length: 100 }, (_, i) => {
              const out = i >= 90
              const moved = out ? (still ? (t >= b.keep ? 1 : 0) : easeInOut(enter(t, b.keep, 0.8))) : 0
              return <rect key={i} x={20 + (i % 10) * 3.4 + moved * 40} y={18 + Math.floor(i / 10) * 2.4 - (out ? moved * 9 : 0)} width={2.8} height={1.8} rx={0.3} fill={out && t >= b.keep ? trace.second : "var(--muted-foreground)"} opacity={0.75 * split} />
            })}
          </Svg>
          <T x={37} y={46} size={3} o={enter(t, b.keep) * split} className="tabular">
            练 {n.trainCouplets} 联
          </T>
          <T x={76} y={38} size={3} color={trace.second} o={enter(t, b.exam) * split} className="tabular">
            留出 {n.heldCouplets} 联作参照
          </T>
          <T x={76} y={43} size={2.4} color={MUTED} o={enter(t, b.exam) * split}>
            另有 {n.couplets - n.trainCouplets - n.heldCouplets} 联正好被切开
          </T>
          <T x={50} y={51} size={2.4} color={FAINT} o={enter(t, b.keep) * split}>
            示意：一个方块约代表十联
          </T>
        </>
      )}
      {curves > 0.01 && (
        <>
          <Svg>
            <g opacity={curves}>
              <path d={`M${LOSS.x0} ${LOSS.yt}V${LOSS.yb}H${LOSS.x1}`} fill="none" stroke="var(--input)" strokeWidth={0.3} />
              <path d={upTo(valPts)} fill="none" stroke={trace.second} strokeWidth={0.6} strokeDasharray="1.4 1" />
              <path d={upTo(trainPts)} fill="none" stroke={trace.loss} strokeWidth={0.6} />
            </g>
          </Svg>
          {[3, 4, 5].map((v) => (
            <T key={v} x={LOSS.x0 - 1.2} y={ly(v)} size={2.4} anchor="end" color={FAINT} o={curves}>
              {v}
            </T>
          ))}
          <T x={LOSS.x0} y={LOSS.yb + 3} size={2.4} color={FAINT} o={curves}>
            0
          </T>
          <T x={LOSS.x1} y={LOSS.yb + 3} size={2.4} color={FAINT} o={curves} className="tabular">
            {MAX_STEPS} 步
          </T>
          <Term x={81} y={15} word="验证损失" gloss="在留出的文本上算" o={enter(t, b.valW) * curves} size={3.4} color={trace.second} />
          <T x={81} y={24} size={3} color={trace.loss} o={enter(t, b.low) * curves} className="tabular">
            训练损失：{loss2(n.train[n.train.length - 1].loss)}
          </T>
          <T x={81} y={30} size={3} color={trace.second} o={enter(t, b.up) * curves} className="tabular">
            验证：{loss2(low)} → {loss2(last.val)}
          </T>
          <Term x={81} y={37} word="过拟合" gloss="训练降、验证持续升是信号" o={enter(t, b.overW) * curves} size={3.4} />
          <T x={37} y={50.5} size={2.4} color={MUTED} o={curves}>
            训练损失每 {LOSS_WINDOW} 步取一次平均
          </T>
        </>
      )}
    </>
  )
}

const ROWS = [
  { k: "目标", us: "猜下一个 token", them: "猜下一个 token", at: "same" },
  { k: "参数", us: `${(n.params / 1e4).toFixed(1)} 万`, them: "4050 亿", at: "params2" },
  { k: "训练读入", us: `约 ${((TRAIN.batchSize * MODEL.blockSize * CHECKPOINTS[CHECKPOINTS.length - 1]) / 1e4).toFixed(1)} 万 token`, them: "15.6 万亿 token", at: "read2" },
  { k: "词表", us: `${n.vocab} 种`, them: "12.8 万种", at: "table" },
]

function ChapterFive({ t, b }: StageProps) {
  const o = span(t, b.big, b.lab + 0.2, 0.4, 0.3)
  return (
    <>
      <T x={44} y={10} size={2.8} weight={600} o={enter(t, b.big) * o}>
        这节课的小模型
      </T>
      <T x={76} y={10} size={2.8} weight={600} o={enter(t, b.big) * o}>
        Llama 3 最大的一个
      </T>
      <T x={76} y={14} size={2.4} color={MUTED} o={enter(t, b.scale) * o}>
        数字来自 2024 年的论文
      </T>
      {ROWS.map((r, i) => {
        // our own reading of the text comes with its own sentence, after the paper's numbers
        const ours = r.at === "read2" ? b.oursRead : b[r.at]
        return (
          <div key={r.k}>
            <T x={8} y={20 + i * 7.3} size={2.6} anchor="start" color={MUTED} o={enter(t, b[r.at] - 0.2) * o}>
              {r.k}
            </T>
            <T x={44} y={20 + i * 7.3} size={3} o={enter(t, ours) * o} className="tabular">
              {r.us}
            </T>
            <T x={76} y={20 + i * 7.3} size={3} weight={600} o={enter(t, b[r.at] + 0.2) * o} className="tabular">
              {r.them}
            </T>
          </div>
        )
      })}
      <T x={44} y={38.3} size={2.4} color={FAINT} o={enter(t, b.oursRead) * o}>
        {MAX_STEPS} 步累计，含重复
      </T>
      <T x={50} y={47} size={2.8} o={enter(t, b.piece) * o}>
        Llama 3 的 token 和汉字不一定一一对应
      </T>
      <T x={50} y={52} size={3.2} weight={600} color={BAD} o={enter(t, b.rule) * o}>
        小模型上看到的现象，不是大模型的通则
      </T>
    </>
  )
}

function Chip({ x, y, w, text, o, on }: { x: number; y: number; w: number; text: string; o: number; on?: boolean }) {
  if (o <= 0.01) return null
  return (
    <>
      <Svg>
        <rect x={x - w / 2} y={y - 2.6} width={w} height={5.2} rx={1.4} fill={on ? FG : "none"} stroke="var(--input)" strokeWidth={0.25} opacity={o} />
      </Svg>
      <T x={x} y={y} size={2.6} color={on ? "var(--background)" : FG} o={o}>
        {text}
      </T>
    </>
  )
}

function ChapterSix({ t, b, still }: StageProps) {
  const lab = span(t, b.lab, b.blind - 0.2, 0.4, 0.3)
  const blind = span(t, b.blind, b.compose - 0.2, 0.4, 0.3)
  const poem = enter(t, b.compose, 0.4)
  const drag = still ? (t >= b.slider + 0.4 ? 1 : 0) : easeInOut(enter(t, b.slider + 0.4, 1.4))
  const sx = 20 + 60 * (1 - 0.7 * drag)
  return (
    <>
      {lab > 0.01 && (
        <>
          <T x={50} y={10} size={3.4} weight={600} o={enter(t, b.train) * lab}>
            亲手训练一个小 GPT
          </T>
          <Chip x={50} y={18} w={18} text="开始训练" o={enter(t, b.startBtn) * lab} on />
          <Svg>
            <g opacity={enter(t, b.slider) * lab}>
              <path d="M20 27H80" stroke="var(--input)" strokeWidth={0.6} />
              <circle cx={sx} cy={27} r={1.3} fill={FG} />
            </g>
          </Svg>
          <T x={50} y={31.5} size={2.4} color={MUTED} o={enter(t, b.slider) * lab}>
            时间轴：拖回看每个停靠点
          </T>
          <T x={33} y={39} size={3} o={enter(t, b.g1) * lab}>
            目标一：合格联句
          </T>
          <T x={70} y={39} size={3} o={enter(t, b.g2) * lab}>
            目标二：验证损失
          </T>
          <Term x={50} y={47} word="存为我的模型" gloss="过关以后，这一次训出的权重" o={enter(t, b.save) * lab} size={3.6} />
        </>
      )}
      {blind > 0.01 && (
        <>
          <T x={50} y={10} size={3.6} weight={600} o={blind}>
            哪几句是原诗
          </T>
          <T x={50} y={21} size={3.6} o={enter(t, b.blindName) * blind}>
            ？？？？？，？？？？？。
          </T>
          {["刚训的小模型", "训得更久的", "唐诗原句"].map((name, i) => (
            <Chip key={name} x={[25, 50, 75][i]} y={31} w={22} text={name} o={enter(t, b.mix + i * 0.25) * blind} />
          ))}
          <T x={50} y={41} size={2.6} color={MUTED} o={enter(t, b.mix + 0.6) * blind}>
            共 6 联，这里只示意 1 联
          </T>
          <T x={50} y={48} size={2.8} color={MUTED} o={enter(t, b.mix + 1) * blind}>
            三个来源混在一起，你来认
          </T>
        </>
      )}
      {poem > 0.01 && (
        <>
          <T x={50} y={10} size={3.6} weight={600} o={poem}>
            用你的模型写一首
          </T>
          <Chip x={50} y={18} w={24} text="开头：你来给" o={enter(t, b.give) * poem} on />
          <Svg>
            <g opacity={enter(t, b.give) * poem}>
              <rect x={14} y={24} width={32} height={22} rx={1.4} fill="none" stroke="var(--border)" strokeWidth={0.25} />
              <rect x={54} y={24} width={32} height={22} rx={1.4} fill="none" stroke={FG} strokeWidth={0.35} />
            </g>
          </Svg>
          <T x={30} y={28} size={2.4} color={MUTED} o={enter(t, b.give) * poem}>
            第 0 步
          </T>
          <T x={70} y={28} size={2.4} color={MUTED} o={enter(t, b.give) * poem}>
            你训的模型
          </T>
          {[0, 1, 2, 3].map((i) => (
            <T key={i} x={70} y={33 + i * 3.6} size={2.6} o={enter(t, b.give + 0.3 + i * 0.2) * poem}>
              ？？？？？{i % 2 ? "。" : "，"}
            </T>
          ))}
          <T x={30} y={38} size={3} color={MUTED} o={enter(t, b.give + 0.3) * poem}>
            ？
          </T>
          <T x={50} y={51} size={2.6} color={MUTED} o={enter(t, b.give + 1) * poem}>
            同一个开头，能写成两联吗？
          </T>
        </>
      )}
    </>
  )
}

export function Stage(props: StageProps) {
  const { t, b } = props
  return (
    <>
      <ChapterMark t={t} chapters={CHAPTERS} />
      {t < b.data + 0.4 && <ChapterOne {...props} />}
      {t >= b.data - 0.2 && t < b.stop + 0.4 && <ChapterTwo {...props} />}
      {t >= b.stop - 0.2 && t < b.held + 0.2 && <ChapterThree {...props} />}
      {t >= b.held - 0.2 && t < b.big + 0.4 && <ChapterFour {...props} />}
      {t >= b.big - 0.2 && t < b.lab + 0.4 && <ChapterFive {...props} />}
      {t >= b.lab - 0.2 && <ChapterSix {...props} />}
    </>
  )
}

export const film: LessonFilmDef = {
  title: "亲手训练一个小 GPT",
  audio,
  timing,
  poster: timing.beats.go + 2.5,
  Stage,
  chapters: CHAPTERS,
}

export default function TrainGptFilm() {
  return <LessonFilm film={film} />
}
