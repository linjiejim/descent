import { Fragment } from "react"
import { trace } from "@/lab/colors"
import n from "@/widgets/post-training/lora-numbers.json"
import { RANKS, factorCount } from "@/widgets/post-training/lora-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, span, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 高效微调, five chapters. One thing carries the film: a square of numbers (a 32 × 32 matrix of the model). It is
 * changed all over, then its change is split into a tall strip times a flat strip, then the square is locked and
 * only the strips move. The film gives no result of the sweep: how well each rank does is the reader's bet.
 *
 * 1 全量微调改得太多  the square, every cell changing → ten copies for ten tasks → the square stays, a small change.
 * 2 低秩改动          the change pulls apart into B (32 × r) and A (r × 32) → the counts 1024 and 256 → 秩, LoRA →
 *   the original still has to be there.
 * 3 冻住，只训小的    a lock on the square, the strips move → B zero: same model → the product slides back in →
 *   the counts of this lesson's model at rank 1 and 8.
 * 4 为什么可能够用    a hypothesis, what the paper saw and what it does not promise → measure it yourself.
 * 5 动手选秩          the rank buttons, the two readings, a picked cell.
 *
 * Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
const count = (rank: number) => n.rows.find((r) => r.rank === rank)!.trainable

/** For the tests. */
export const FILM_NUMBERS = { full: 32 * 32, rank4: factorCount(32, 32, 4), total: n.total, count1: count(1), count8: count(8), ranks: [...RANKS] }

/** A block of cells, cols × rows, each `c` wide, shaded by a fixed pattern (a picture, not data). */
function Cells({ x, y, cols, rows, c, color, o = 1, seed = 1 }: { x: number; y: number; cols: number; rows: number; c: number; color: string; o?: number; seed?: number }) {
  if (o <= 0.01) return null
  return (
    <Svg>
      <g opacity={o}>
        {Array.from({ length: cols * rows }, (_, i) => (
          <rect key={i} x={x + (i % cols) * c} y={y + Math.floor(i / cols) * c} width={c * 0.88} height={c * 0.88} fill={color} opacity={0.15 + 0.7 * (((i * 73 + seed * 29) % 101) / 101)} />
        ))}
      </g>
    </Svg>
  )
}

const C = 1.5
const SIDE = 16 * C

function ChapterOne({ t, b }: StageProps) {
  const copies = span(t, b.ten, b.keep - 0.2, 0.4, 0.3)
  const small = span(t, b.small, b.low + 0.2, 0.4, 0.2)
  return (
    <>
      <Cells x={38} y={14} cols={16} rows={16} c={C} color={trace.weights} o={enter(t, 0.6) * (1 - copies)} />
      <T x={50} y={44} size={3.4} o={span(t, b.each, b.ten - 0.2)}>
        每个参数都可以改
      </T>
      {copies > 0.01 && (
        <>
          {Array.from({ length: 10 }, (_, i) => (
            <Cells key={i} x={15 + (i % 5) * 15} y={15 + Math.floor(i / 5) * 13} cols={8} rows={8} c={1.2} color={trace.weights} o={copies * enter(t, b.ten + i * 0.08)} seed={i + 2} />
          ))}
          <T x={50} y={46} size={3.4} o={enter(t, b.sets) * copies}>
            10 个任务分别微调、各存一份
          </T>
        </>
      )}
      <Cells x={38} y={14} cols={16} rows={16} c={C} color={MUTED} o={span(t, b.keep, b.low + 0.2) * 0.7} />
      <Cells x={38 + 10 * C} y={14 + 3 * C} cols={4} rows={4} c={C} color={trace.data} o={small} />
      <T x={50} y={44} size={3.4} o={enter(t, b.keep) * (1 - enter(t, b.low - 0.2, 0.3))}>
        原来的一个不动，只加一小块改动
      </T>
    </>
  )
}

function ChapterTwo({ t, b, still }: StageProps) {
  const split = still ? (t >= b.two ? 1 : 0) : easeInOut(enter(t, b.two - 0.3, 0.9))
  return (
    <>
      <T x={50} y={10} size={3.2} o={span(t, b.big, b.m - 0.2)}>
        一个大矩阵的改动 = 两个小矩阵相乘
      </T>
      <Cells x={lerp(38, 63, split)} y={16} cols={16} rows={16} c={C} color={trace.data} o={1} />
      <Cells x={14} y={16} cols={2} rows={16} c={C} color={trace.data} o={split} seed={5} />
      <Cells x={26} y={16} cols={16} rows={2} c={C} color={trace.data} o={split} seed={9} />
      <T x={20} y={28} size={4} o={split}>
        ×
      </T>
      <T x={56} y={28} size={4} o={split}>
        =
      </T>
      <T x={15.5} y={43} size={2.6} color={MUTED} o={enter(t, b.shape)}>
        B：32×4
      </T>
      <T x={38} y={23} size={2.6} color={MUTED} o={enter(t, b.shape)}>
        A：4×32
      </T>
      <T x={75} y={43} size={2.6} color={MUTED} o={enter(t, b.m)}>
        改动：32×32
      </T>
      <T x={75} y={49} size={3.4} o={enter(t, b.full)} className="tabular">
        {FILM_NUMBERS.full} 个数
      </T>
      <T x={30} y={49} size={3.4} weight={600} color={trace.data} o={enter(t, b.n256)} scale={lerp(0.9, 1, spring(t, b.n256))} className="tabular">
        只要 {FILM_NUMBERS.rank4} 个
      </T>
      <Term x={38} y={33} word="宽度 r = 4" gloss="改动的秩最多为 4" o={span(t, b.rk, b.less - 0.3)} />
      <T x={38} y={33} size={3} o={span(t, b.less, b.still - 0.2)}>
        能拼出的花样，比随便改少
      </T>
      <T x={38} y={33} size={3} o={enter(t, b.still)}>
        原参数照样要用
      </T>
      <T x={38} y={38} size={2.6} color={MUTED} o={enter(t, b.save)}>
        省下的只是要训练的数
      </T>
      <T x={50} y={10} size={3.6} weight={600} o={enter(t, b.lora)}>
        LoRA：低秩适配
      </T>
    </>
  )
}

function ChapterThree({ t, b, still }: StageProps) {
  const back = still ? (t >= b.add ? 1 : 0) : easeInOut(enter(t, b.add - 0.2, 0.9))
  const counts = enter(t, b.tot - 2.4, 0.4)
  return (
    <>
      {counts < 0.99 && (
        <>
          <Cells x={14} y={16} cols={16} rows={16} c={C} color={MUTED} o={(1 - counts) * 0.8} />
          <T x={14 + SIDE / 2} y={44} size={3} o={enter(t, b.lock) * (1 - counts)}>
            原矩阵：冻住
          </T>
          <Cells x={lerp(50, 14, back)} y={16} cols={2} rows={16} c={C} color={trace.data} o={(1 - counts) * (1 - 0.7 * back) * (t >= b.z && t < b.add - 0.3 ? 0.15 : 1)} seed={5} />
          <Cells x={lerp(62, 14, back)} y={16} cols={16} rows={2} c={C} color={trace.data} o={(1 - counts) * (1 - 0.7 * back)} seed={9} />
          <T x={56} y={32} size={4} o={(1 - counts) * (1 - back)}>
            ×
          </T>
          <T x={74} y={25} size={3} color={trace.data} o={enter(t, b.upd) * (1 - counts) * (1 - back)}>
            只更新这两个
          </T>
          <T x={74} y={32} size={3} o={span(t, b.z, b.add - 0.3)}>
            B 从全零开始
          </T>
          <T x={74} y={38} size={3} color={MUTED} o={span(t, b.same, b.add - 0.3)}>
            初始改动的秩为 0
          </T>
          <T x={68} y={28} size={3.2} o={enter(t, b.add) * (1 - counts)}>
            训好后：加回原矩阵
          </T>
          <T x={68} y={35} size={3} color={MUTED} o={enter(t, b.nofee) * (1 - counts)}>
            推理时不多算一步
          </T>
        </>
      )}
      {counts > 0.01 && (
        <>
          <T x={50} y={13} size={3} color={MUTED} o={counts}>
            训练参数量（LoRA 只训新增矩阵和模板向量）
          </T>
          {(
            [
              ["全量", n.total, b.tot, MUTED],
              ["秩 1", count(1), b.c1, trace.data],
              ["秩 8", count(8), b.c8, trace.data],
            ] as const
          ).map(([label, value, at, color], i) => (
            <Fragment key={label}>
              <T x={20} y={23 + i * 10} size={3} o={enter(t, at)}>
                {label}
              </T>
              <Svg>
                <rect x={28} y={21.5 + i * 10} width={Math.max(0.4, (48 * value) / n.total) * enter(t, at, 0.6)} height={3} fill={color} opacity={enter(t, at)} />
              </Svg>
              <T x={86} y={23 + i * 10} size={3.2} o={enter(t, at)} className="tabular">
                {value}
              </T>
            </Fragment>
          ))}
        </>
      )}
    </>
  )
}

function ChapterFour({ t, b }: StageProps) {
  return (
    <>
      <T x={50} y={14} size={4} weight={600} o={enter(t, b.why)}>
        只改这么一点，为什么可能够？
      </T>
      <T x={50} y={24} size={3.2} o={enter(t, b.g)}>
        一种猜测：任务需要的改动本身很简单
      </T>
      <T x={50} y={34} size={3} o={enter(t, b.bigm)}>
        论文（2021）：在很大的模型上，很小的秩就管用
      </T>
      <T x={50} y={40} size={3} color={trace.error} o={enter(t, b.notall)}>
        论文也写明：不指望每个任务都行
      </T>
      <T x={50} y={50} size={3.6} weight={600} o={enter(t, b.meas)}>
        多大的秩，要在自己的任务上量
      </T>
    </>
  )
}

function ChapterFive({ t, b }: StageProps) {
  return (
    <>
      <T x={50} y={11} size={3} o={enter(t, b.bet)}>
        先押一个，再动手
      </T>
      {["秩 1", "秩 2", "秩 4", "秩 8", "全量"].map((label, i) => (
        <Fragment key={label}>
          <Svg>
            <rect x={17 + i * 13.5} y={15} width={12} height={6} rx={1} fill="none" stroke="var(--border)" strokeWidth={0.3} opacity={enter(t, b.pick + i * 0.08)} />
          </Svg>
          <T x={23 + i * 13.5} y={18} size={3} o={enter(t, b.pick + i * 0.08)}>
            {label}
          </T>
        </Fragment>
      ))}
      <T x={50} y={27} size={3.4} weight={600} o={enter(t, b.btn)}>
        开始训练
      </T>
      <T x={30} y={36} size={3} o={enter(t, b.c)}>
        能改的参数：几个？
      </T>
      <T x={70} y={36} size={3} o={enter(t, b.f)}>
        听话率：多高？
      </T>
      <Cells x={44} y={40} cols={8} rows={8} c={1.5} color={trace.data} o={enter(t, b.cellw)} />
      <Svg>
        <rect x={48.5} y={43} width={1.6} height={1.6} fill="none" stroke="var(--foreground)" strokeWidth={0.4} opacity={enter(t, b.mul)} />
      </Svg>
      <T x={74} y={46} size={2.8} color={MUTED} o={enter(t, b.mul)}>
        选秩后点 ΔW 看乘法
      </T>
    </>
  )
}

export function Stage(props: StageProps) {
  const { t, b } = props
  return (
    <>
      <ChapterMark t={t} chapters={CHAPTERS} />
      {t < b.low && <ChapterOne {...props} />}
      {t >= b.low && t < b.freeze && <ChapterTwo {...props} />}
      {t >= b.freeze && t < b.why && <ChapterThree {...props} />}
      {t >= b.why && t < b.lab && <ChapterFour {...props} />}
      {t >= b.lab && <ChapterFive {...props} />}
    </>
  )
}

export const film: LessonFilmDef = {
  title: "高效微调",
  audio,
  timing,
  poster: timing.beats.n256 + 0.8,
  Stage,
  chapters: CHAPTERS,
}

export default function LoraFilm() {
  return <LessonFilm film={film} />
}
