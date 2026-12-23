import * as React from "react"
import { trace } from "@/lab/colors"
import { rotate2 } from "@/engine"
import { LAB_TITLE as BLIND_TITLE, PICK_LABEL } from "@/widgets/tokens/PositionBlindLab"
import { LAB_TITLE as ROPE_TITLE } from "@/widgets/tokens/PositionRopeLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import { BEFORE, ROPE, ROPE_DOT, ROPE_MOVED, TOY, TOY_AFTER, TOY_BEFORE } from "./film-data"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 位置, six chapters. The actor is a row of character boxes that trade places; what does and doesn't move with
 * them is the whole lesson.
 *
 * 1 问题        狗咬人: the boxes 狗 and 人 swap under each other (意思反过来). Each box gets its two numbers (示意),
 *   arcs carry weights into the last box, two boxes trade seats and the weights ride along (分数一点不变). The row
 *   gets an output row under it (no position, no mask) that swaps with it; with the last box still, its output
 *   number stays. The front boxes slide into one bag.
 * 2 位置向量     the bag opens into the line 床前看月; a second table of position rows slides in; each pair of strips
 *   merges (逐个数相加). 位置编码 / 位置向量 (Term); the table is tagged 学出来的.
 * 3 因果掩码     the boxes rise into the header of a triangle grid: each row sees one more (1…5). Paper card, then the
 *   claim with its condition.
 * 4 正弦与旋转   two sine waves sampled at the positions; they bend into the unit circle where q and k turn with the
 *   engine's rotate2; both move from (1,3) to (6,8) and the dot stays.
 * 5 更长         the table's rows run out; the waves go on past the line, then the measured note.
 * 6 动手         the two experiments by their names on the page.
 *
 * Times come only from beats. Chapter 1's weights and outputs and chapter 4's dots are computed in film-data.ts.
 */

const CHAPTERS = chaptersOf(script, timing)
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const DATA = trace.data
const POS = trace.weights
const BAD = trace.error
const GOOD = trace.good

type Beats = StageProps["b"]
const during = (t: number, a: number, z: number, fin = 0.4, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
const fx = (v: number) => v.toFixed(2)
const f2 = (v: number) => v.toFixed(2).replace("-", "−")

function Box({ x, y, w, h = 7, o = 1, stroke = "var(--border)", fill = "var(--background)", text, size = 3, color = FG, sw = 0.22, dash }: { x: number; y: number; w: number; h?: number; o?: number; stroke?: string; fill?: string; text?: React.ReactNode; size?: number; color?: string; sw?: number; dash?: boolean }) {
  if (o <= 0.002) return null
  return (
    <>
      <Svg>
        <rect x={fx(x - w / 2)} y={fx(y - h / 2)} width={fx(w)} height={fx(h)} rx={0.7} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash ? "0.9 0.7" : undefined} opacity={o} />
      </Svg>
      {text !== undefined && (
        <T x={x} y={y} size={size} weight={600} color={color} o={o} className="tabular">
          {text}
        </T>
      )}
    </>
  )
}

// ── 1: order is invisible to attention ───────────────────────────────────────
const SEAT = [30, 50, 70]
const vecText = (c: string) => `[${TOY[c][0]}, ${TOY[c][1]}]`
const outText = (v: number[]) => `[${v.map(f2).join(", ")}]`

function ChapterOne({ t, b, still }: { t: number; b: Beats; still: boolean }) {
  const o = enter(t, 0.3, 0.5) * (1 - enter(t, b.fix - 0.1, 0.5))
  if (o <= 0.002) return null
  // 狗咬人 → 人咬狗: the first and last characters trade places
  const flip = move(t, b.flip - 0.3, 1, still)
  const hook = 1 - enter(t, b.vec - 0.3, 0.4)
  const main = enter(t, b.vec - 0.2, 0.4) * (1 - enter(t, b.perm - 0.2, 0.4))
  const trade = move(t, b.seat, 1, still)
  const bare = enter(t, b.perm - 0.1, 0.5)
  const swapPerm = move(t, b.swap - 0.1, 1, still) - move(t, b.last - 0.4, 0.6, still)
  const swapLast = move(t, b.mix - 0.1, 1, still)
  const bag = move(t, b.bag - 0.2, 0.9, still)
  // where 人, 咬, 狗 sit: first swap in the attention scene, then the two swaps of the bare model
  const sw = t < b.perm - 0.1 ? trade : t < b.last - 0.4 ? swapPerm : swapLast
  const seatOf = [lerp(SEAT[0], SEAT[1], sw), lerp(SEAT[1], SEAT[0], sw), SEAT[2]]
  const hop = still ? 0 : Math.sin(Math.PI * Math.min(1, Math.max(0, sw))) * 4
  const y = 19
  return (
    <>
      {hook > 0 &&
        ["狗", "咬", "人"].map((c, i) => {
          const to = i === 0 ? 2 : i === 2 ? 0 : 1
          const x = lerp(SEAT[i], SEAT[to], flip)
          const dy = still || i === 1 ? 0 : Math.sin(Math.PI * flip) * (i === 0 ? -9 : 9)
          return <Box key={c} x={x} y={24 + dy} w={13} h={13} o={o * hook} text={c} size={7} stroke={i === 1 ? "var(--border)" : DATA} />
        })}
      <T x={50} y={40} size={3.4} o={o * hook * enter(t, b.three, 0.4)}>
        {flip > 0.5 ? "人咬狗" : "狗咬人"}：同样 3 个字
      </T>
      <T x={50} y={46} size={3.2} weight={600} color={BAD} o={o * hook * enter(t, b.flip + 0.3, 0.4)}>
        差别只在谁在前面
      </T>

      {BEFORE.map((c, i) => {
        const x = seatOf[i]
        const yy = y - (i === 0 ? hop : i === 1 ? -hop : 0)
        const w = TOY_BEFORE.weights[i]
        // the small labels step aside while two boxes cross
        const still2 = i === 2 ? 1 : 1 - Math.sin(Math.PI * Math.min(1, Math.max(0, sw)))
        const gather = i < 2 ? bag : 0
        return (
          <React.Fragment key={c}>
            <Box x={lerp(x, 30 + i * 9, gather)} y={lerp(yy, 30, gather)} w={lerp(11, 8, gather)} h={8} o={o * (main + bare)} text={c} size={4.4} stroke={i === 2 ? DATA : "var(--border)"} sw={i === 2 ? 0.5 : 0.22} />
            <T x={x} y={yy + 7} size={2.4} color={MUTED} o={o * main * still2 * enter(t, b.strip + i * 0.12, 0.3)} className="tabular">
              {vecText(c)}
            </T>
            <Svg>
              <path d={`M ${fx(x)} ${fx(y + 13.8)} Q ${fx((x + SEAT[2]) / 2)} ${fx(i === 2 ? 35 : 42)} ${fx(SEAT[2])} ${fx(37)}`} fill="none" stroke={DATA} strokeWidth={fx(0.2 + w * 1.4)} opacity={o * main * enter(t, b.weights, 0.5) * 0.7} />
            </Svg>
            <T x={x} y={yy + 11.5} size={2.6} color={DATA} weight={600} o={o * main * still2 * enter(t, b.weights + 0.2, 0.4)} className="tabular">
              权重 {w.toFixed(2)}
            </T>
          </React.Fragment>
        )
      })}
      <T x={50} y={8.5} size={2.6} color={MUTED} o={o * main * enter(t, b.table, 0.4)}>
        每个字按编号查表，得到一串数字（这里是示意的 2 个）
      </T>
      <Box x={70} y={41} w={34} h={8} o={o * main * enter(t, b.sum, 0.4)} text={`加权和 ${outText(trade > 0.5 ? TOY_AFTER.out : TOY_BEFORE.out)}`} size={2.8} stroke={t >= b.same ? GOOD : DATA} sw={0.22 + 0.5 * pulse(t, b.same, 1.4)} />
      <Term x={20} y={40} word="注意力" gloss="按权重加起来" size={4} o={o * main * during(t, b.attnWord, b.content - 0.2)} />
      <T x={20} y={41} size={2.8} color={MUTED} o={o * main * during(t, b.content, b.seat - 0.1)}>
        分数只看内容
      </T>
      <T x={22} y={41} size={3.2} weight={600} color={GOOD} o={o * main * enter(t, b.same, 0.4)}>
        换座位，分数不变
      </T>

      {/* no position, no mask: the outputs travel with the inputs */}
      <T x={50} y={8.5} size={2.8} weight={600} o={o * bare * (1 - enter(t, b.bag - 0.2, 0.3))}>
        不加位置信息，也不遮住任何位置
      </T>
      {BEFORE.map((c, i) => (
        <Box key={c} x={seatOf[i]} y={38 - (i === 0 ? hop : i === 1 ? -hop : 0)} w={13} h={7} o={o * bare * enter(t, b.follow - 0.4, 0.4) * (1 - enter(t, b.keep - 0.3, 0.3))} text={`${c} 的输出`} size={2.4} color={POS} stroke={POS} />
      ))}
      <T x={50} y={47} size={2.8} color={POS} o={o * bare * during(t, b.follow, b.keep - 0.3)}>
        输入换了顺序，输出跟着换
      </T>
      <Box x={70} y={39} w={34} h={8} o={o * bare * enter(t, b.keep, 0.4) * (1 - bag)} text={`狗的输出 ${outText(swapLast > 0.5 ? TOY_AFTER.out : TOY_BEFORE.out)}`} size={2.6} stroke={t >= b.nochange ? GOOD : DATA} sw={0.22 + 0.5 * pulse(t, b.nochange, 1.4)} />
      <T x={50} y={48} size={3} weight={600} color={GOOD} o={o * bare * during(t, b.nochange, b.bag - 0.2)}>
        最后一个字不动，它的输出一个数都不变
      </T>
      <Svg>
        <ellipse cx={34.5} cy={30} rx={13} ry={8.5} fill="none" stroke={DATA} strokeWidth={0.3} strokeDasharray="1.2 0.8" opacity={o * bare * enter(t, b.sack - 0.2, 0.4)} />
      </Svg>
      <T x={34.5} y={44} size={3} o={o * bare * enter(t, b.sack, 0.4)}>
        前面是一袋字
      </T>
      <T x={34.5} y={49} size={2.8} color={MUTED} o={o * bare * enter(t, b.order, 0.4)}>
        有哪些看得出，先后看不出
      </T>
    </>
  )
}

// ── 2: position vectors ──────────────────────────────────────────────────────
const LINE = ["床", "前", "看", "月"]
const COL = [26, 42, 58, 74]

function Strip({ x, y, color, o, n = 4, seed }: { x: number; y: number; color: string; o: number; n?: number; seed: number }) {
  if (o <= 0.002) return null
  return (
    <Svg>
      {Array.from({ length: n }, (_, i) => (
        <rect key={i} x={fx(x - (n * 2.6) / 2 + i * 2.6)} y={fx(y - 1.3)} width={2.4} height={2.6} rx={0.3} fill={color} opacity={o * (0.3 + 0.7 * (((seed * 7 + i * 5) % 11) / 10))} />
      ))}
    </Svg>
  )
}

function ChapterTwo({ t, b, still }: { t: number; b: Beats; still: boolean }) {
  const o = enter(t, b.fix + 0.2, 0.5) * (1 - enter(t, b.mask - 0.1, 0.5))
  if (o <= 0.002) return null
  const add = move(t, b.sumup - 0.2, 1.1, still)
  const table = enter(t, b.rows - 0.1, 0.5)
  return (
    <>
      <T x={50} y={8.5} size={2.8} color={MUTED} o={o * enter(t, b.write, 0.4)}>
        把位置也写进去（色块是示意的数）
      </T>
      {LINE.map((c, i) => (
        <React.Fragment key={c}>
          <Box x={COL[i]} y={15} w={9} h={7.5} o={o} text={c} size={4.2} />
          <Strip x={COL[i]} y={22.5} color={DATA} o={o * enter(t, b.write + i * 0.1, 0.3)} seed={i + 1} />
          <T x={COL[i]} y={lerp(29, 27.5, add)} size={3} o={o * table * (1 - add)}>
            +
          </T>
          <Strip x={COL[i]} y={lerp(34, 23, add)} color={POS} o={o * enter(t, b.rows + i * 0.2, 0.3) * (1 - enter(t, b.sumup + 0.8, 0.3))} seed={i + 5} />
          <T x={COL[i]} y={lerp(38.5, 30, add)} size={2.4} color={POS} o={o * enter(t, b.rows + i * 0.2, 0.3)}>
            第 {i + 1} 位
          </T>
          <Strip x={COL[i]} y={22.5} color={POS} o={o * enter(t, b.sumup + 0.8, 0.3) * 0.6} seed={i + 5} />
        </React.Fragment>
      ))}
      <T x={12} y={22.5} size={2.4} color={DATA} o={o * enter(t, b.write, 0.4)}>
        字向量
      </T>
      <T x={12} y={34} size={2.4} color={POS} o={o * table * (1 - add)}>
        位置向量
      </T>
      <T x={50} y={43} size={3} weight={600} o={o * during(t, b.sumup + 0.4, b.name - 0.2)}>
        逐个数相加，再送进模型
      </T>
      <Term x={32} y={41} word="位置编码" gloss="给模型补上顺序" size={4.2} o={o * during(t, b.code, b.train - 0.2)} scale={lerp(1.15, 1, spring(t, b.code))} />
      <Term x={70} y={41} word="位置向量" gloss="表里的每一行" size={4.2} o={o * during(t, b.posvec, b.train - 0.2)} scale={lerp(1.15, 1, spring(t, b.posvec))} />
      <T x={50} y={41} size={3.4} weight={600} color={POS} o={o * enter(t, b.train, 0.4)}>
        学出来的位置向量
      </T>
      <T x={50} y={46.5} size={2.8} color={MUTED} o={o * enter(t, b.train + 0.3, 0.4)}>
        和模型的其他数字一起训练
      </T>
      <T x={50} y={51} size={2.8} o={o * enter(t, b.ours, 0.4)}>
        这门课的小模型用的就是它
      </T>
    </>
  )
}

// ── 3: the causal mask leaks some order ──────────────────────────────────────
const CELL = 5.4
const gx = (i: number) => 22 + i * CELL
const gy = (i: number) => 16 + i * CELL

function ChapterThree({ t, b }: { t: number; b: Beats }) {
  const o = enter(t, b.mask + 0.2, 0.5) * (1 - enter(t, b.sin - 0.1, 0.5))
  if (o <= 0.002) return null
  const grid = 1 - enter(t, b.paper - 0.2, 0.4)
  const paper = enter(t, b.paper - 0.1, 0.4) * (1 - enter(t, b.caveat - 0.2, 0.4))
  const claim = enter(t, b.caveat - 0.1, 0.4)
  return (
    <>
      <Term x={76} y={18} word="因果掩码" gloss="不许看后面" size={4.2} o={o * grid * enter(t, b.maskName, 0.4)} scale={lerp(1.15, 1, spring(t, b.maskName))} />
      {["床", "前", "看", "月", "光"].map((c, i) => (
        <React.Fragment key={c}>
          <T x={gx(i)} y={11} size={3} weight={600} o={o * grid}>
            {c}
          </T>
          <T x={15} y={gy(i)} size={3} weight={600} o={o * grid}>
            {c}
          </T>
          <Svg>
            {Array.from({ length: 5 }, (_, j) => {
              const sees = j <= i
              return <rect key={j} x={fx(gx(j) - 2.5)} y={fx(gy(i) - 2.5)} width={5} height={5} rx={0.6} fill={sees ? DATA : "var(--muted)"} opacity={o * grid * (sees ? 0.25 + 0.55 * enter(t, b.tri + i * 0.15, 0.3) : 1)} />
            })}
          </Svg>
          <T x={56} y={gy(i)} size={2.8} color={POS} o={o * grid * enter(t, i === 0 ? b.one : i === 4 ? b.five : b.one + i * 0.3, 0.3)} className="tabular">
            看得到 {i + 1} 个
          </T>
        </React.Fragment>
      ))}
      <T x={50} y={46} size={3.2} weight={600} color={POS} o={o * grid * enter(t, b.leaked, 0.4)}>
        看到的不一样，就有了顺序的线索
      </T>

      <T x={50} y={13} size={2.8} color={MUTED} o={o * paper * enter(t, b.year, 0.4)}>
        Haviv 等，2022 年
      </T>
      <Box x={50} y={23} w={62} h={9} o={o * paper * enter(t, b.nopos, 0.4)} text="训练：带掩码，不加位置编码" size={3.2} />
      <T x={50} y={35} size={3.4} weight={600} color={GOOD} o={o * paper * enter(t, b.close, 0.4)}>
        在他们的实验里，和加了的相比仍有竞争力
      </T>

      <Box x={50} y={20} w={66} h={10} o={o * claim} text="「没有位置编码，就完全分不出顺序」" size={3.2} />
      <T x={50} y={34} size={3.6} weight={600} color={POS} o={o * claim * enter(t, b.cond, 0.4)} scale={lerp(1.15, 1, spring(t, b.cond))}>
        要带条件：不带掩码
      </T>
      <T x={50} y={42} size={2.8} color={MUTED} o={o * claim * enter(t, b.cond + 0.5, 0.4)}>
        带掩码的多层模型，有机会分辨出一部分顺序
      </T>
    </>
  )
}

// ── 4: sines and rotation ────────────────────────────────────────────────────
const wave = (freq: number, x0: number, x1: number, y: number, amp: number) =>
  Array.from({ length: 80 }, (_, i) => {
    const u = i / 79
    return `${i ? "L" : "M"}${fx(x0 + u * (x1 - x0))} ${fx(y - amp * Math.sin(u * freq))}`
  }).join(" ")

function Arrow({ cx, cy, r, v, angle, color, o, dash }: { cx: number; cy: number; r: number; v: readonly [number, number]; angle: number; color: string; o: number; dash?: boolean }) {
  if (o <= 0.002) return null
  const [a, c] = rotate2([v[0], v[1]], angle)
  const x = cx + a * r
  const y = cy - c * r
  return (
    <Svg>
      <line x1={fx(cx)} y1={fx(cy)} x2={fx(x)} y2={fx(y)} stroke={color} strokeWidth={dash ? 0.3 : 0.6} strokeDasharray={dash ? "0.8 0.6" : undefined} opacity={o} strokeLinecap="round" />
      <circle cx={fx(x)} cy={fx(y)} r={dash ? 0.6 : 1} fill={color} opacity={o} />
    </Svg>
  )
}

function ChapterFour({ t, b, still }: { t: number; b: Beats; still: boolean }) {
  const o = enter(t, b.sin + 0.2, 0.5) * (1 - enter(t, b.long - 0.1, 0.5))
  if (o <= 0.002) return null
  const sines = 1 - enter(t, b.rope - 0.2, 0.4)
  const rope = enter(t, b.rope - 0.1, 0.4)
  const turn = move(t, b.rot - 0.1, 1.2, still)
  const slide = move(t, b.moved - 0.1, 1.2, still)
  const m = lerp(ROPE.at[0], ROPE.moved[0], slide)
  const n = lerp(ROPE.at[1], ROPE.moved[1], slide)
  const th = (ROPE.deg * Math.PI) / 180
  const [cx, cy, r] = [30, 29, 15]
  return (
    <>
      <T x={50} y={9} size={3.2} weight={600} o={o * sines}>
        正弦位置编码：按公式算，不训练
      </T>
      <Svg>
        <path d={wave(14, 14, 86, 21, 5)} fill="none" stroke={POS} strokeWidth={0.5} opacity={o * sines * enter(t, b.sinus, 0.6)} />
        <path d={wave(6, 14, 86, 37, 5)} fill="none" stroke={DATA} strokeWidth={0.5} opacity={o * sines * enter(t, b.sinus + 0.3, 0.6)} />
      </Svg>
      <T x={50} y={47} size={2.8} color={MUTED} o={o * sines * enter(t, b.formula, 0.4)}>
        横轴是第几位。每个频率占两格：一格正弦，一格余弦
      </T>

      <Term x={74} y={13} word="旋转位置编码" gloss="RoPE" size={3.6} o={o * rope * enter(t, b.ropeName, 0.4)} scale={lerp(1.15, 1, spring(t, b.ropeName))} />
      <Svg>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--border)" strokeWidth={0.25} opacity={o * rope} />
      </Svg>
      <Arrow cx={cx} cy={cy} r={r} v={ROPE.q} angle={0} color={DATA} o={o * rope * 0.5} dash />
      <Arrow cx={cx} cy={cy} r={r} v={ROPE.k} angle={0} color={POS} o={o * rope * 0.5} dash />
      <Arrow cx={cx} cy={cy} r={r} v={ROPE.q} angle={turn * m * th} color={DATA} o={o * rope} />
      <Arrow cx={cx} cy={cy} r={r} v={ROPE.k} angle={turn * n * th} color={POS} o={o * rope} />
      <T x={74} y={24} size={2.8} color={MUTED} o={o * rope * during(t, b.noadd, b.rot - 0.2)}>
        不往字的向量上加东西
      </T>
      <T x={74} y={24} size={2.8} color={DATA} o={o * rope * enter(t, b.rot, 0.4)}>
        查询按位置转：第 {Math.round(m)} 位
      </T>
      <T x={74} y={29} size={2.8} color={POS} o={o * rope * enter(t, b.steps, 0.4)}>
        键按位置转：第 {Math.round(n)} 位
      </T>
      <T x={74} y={36} size={2.8} o={o * rope * during(t, b.score2, b.value - 0.6, 0.4, 0.3)}>
        打分用点积
      </T>
      <T x={74} y={41} size={3} weight={600} color={GOOD} o={o * rope * during(t, b.rel, b.value - 0.6, 0.4, 0.3)}>
        点积只看位置差，谁在前也算
      </T>
      <T x={74} y={38} size={4.2} weight={600} color={GOOD} o={o * rope * enter(t, b.value, 0.4)} scale={1 + 0.15 * pulse(t, b.again, 1.4)} className="tabular">
        点积 {f2(slide < 0.99 ? ROPE_DOT : ROPE_MOVED)}
      </T>
      <T x={74} y={45} size={2.6} color={MUTED} o={o * rope * enter(t, b.value, 0.4)} className="tabular">
        相隔 2 位 · 每位转 {ROPE.deg}°
      </T>
    </>
  )
}

// ── 5: longer than anything in training ──────────────────────────────────────
/** One sine, from x0 to x1, in the same phase whichever piece of it is drawn. */
const longWave = (x0: number, x1: number) =>
  Array.from({ length: 50 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / 49
    return `${i ? "L" : "M"}${fx(x)} ${fx(24 - 6 * Math.sin((x - 14) * 0.37))}`
  }).join(" ")

function ChapterFive({ t, b }: { t: number; b: Beats }) {
  const o = enter(t, b.long + 0.2, 0.5) * (1 - enter(t, b.lab1 - 0.1, 0.5))
  if (o <= 0.002) return null
  const table = 1 - enter(t, b.long2 - 0.2, 0.4)
  const go = enter(t, b.long2 - 0.1, 0.4)
  return (
    <>
      <T x={50} y={9} size={3.2} weight={600} o={o}>
        比训练时见过的更长
      </T>
      {[1, 2, 3, 4, 5, 6].map((i) => {
        const out = i > 4
        return <Box key={i} x={14 + i * 12} y={24} w={10} h={9} o={o * table * enter(t, b.beyond + i * 0.12, 0.3)} dash={out} stroke={out ? BAD : POS} color={out ? BAD : FG} text={out ? "？" : `第 ${i} 行`} size={2.4} />
      })}
      <T x={50} y={36} size={2.8} color={BAD} o={o * table * enter(t, b.rowsEnd, 0.4)}>
        学出来的表只有那么多行（这里画 4 行，示意）
      </T>
      <Svg>
        <line x1={62} x2={62} y1={15} y2={33} stroke={BAD} strokeWidth={0.3} strokeDasharray="1 0.8" opacity={o * go} />
        <path d={longWave(14, 62)} fill="none" stroke={POS} strokeWidth={0.5} opacity={o * go} />
        <path d={longWave(62, 86)} fill="none" stroke={POS} strokeWidth={0.5} strokeDasharray="1.4 1" opacity={o * go * enter(t, b.goon, 0.6)} />
      </Svg>
      <T x={62} y={35.5} size={2.4} color={BAD} o={o * go}>
        训练长度（示意）
      </T>
      <T x={50} y={42} size={2.8} color={MUTED} o={o * go * enter(t, b.goon, 0.4)}>
        正弦和旋转：公式能一直算下去
      </T>
      <T x={50} y={48} size={3.2} weight={600} color={BAD} o={o * go * enter(t, b.worse, 0.4)}>
        但论文的实验里，超出后效果明显变差
      </T>
      <T x={50} y={53} size={2.3} color={MUTED} o={o * go * enter(t, b.worse, 0.4)}>
        Press 等，在 WikiText-103 上
      </T>
    </>
  )
}

// ── 6: over to the reader ────────────────────────────────────────────────────
function ChapterSix({ t, b }: { t: number; b: Beats }) {
  const o = enter(t, b.lab1 + 0.2, 0.5)
  if (o <= 0.002) return null
  const two = enter(t, b.lab2 - 0.2, 0.5)
  return (
    <>
      <T x={50} y={11} size={3.6} weight={600} o={o * (1 - two)}>
        {BLIND_TITLE}
      </T>
      {["甲", "乙"].map((s, i) => (
        <React.Fragment key={s}>
          <Box x={32 + i * 36} y={25} w={28} h={15} o={o * (1 - two) * enter(t, b.both + i * 0.15, 0.3)} />
          <T x={32 + i * 36} y={21} size={3.2} weight={600} o={o * (1 - two) * enter(t, b.both, 0.3)}>
            模型{s}
          </T>
          <T x={32 + i * 36} y={28} size={2.4} color={MUTED} o={o * (1 - two) * enter(t, b.both + 0.3, 0.3)}>
            原句 · 打乱后
          </T>
        </React.Fragment>
      ))}
      <T x={50} y={39} size={3} color={DATA} o={o * (1 - two) * enter(t, b.eye, 0.4)}>
        盯住打乱前后，哪些条形动了
      </T>
      <T x={50} y={45} size={2.8} color={MUTED} o={o * (1 - two) * enter(t, b.eye + 0.6, 0.4)}>
        再点「{PICK_LABEL[0]}」或「{PICK_LABEL[1]}」
      </T>
      <T x={50} y={51} size={2.8} color={MUTED} o={o * (1 - two) * enter(t, b.layers, 0.4)}>
        单层和两层，答法不一样
      </T>
      <T x={50} y={14} size={3.6} weight={600} o={o * two * enter(t, b.lab2b, 0.4)}>
        {ROPE_TITLE}
      </T>
      <Arrow cx={50} cy={31} r={11} v={ROPE.q} angle={0.5 * enter(t, b.move, 1)} color={DATA} o={o * two} />
      <Arrow cx={50} cy={31} r={11} v={ROPE.k} angle={0.5 * enter(t, b.move, 1)} color={POS} o={o * two} />
      <T x={50} y={47} size={3.2} weight={600} color={DATA} o={o * two * enter(t, b.move, 0.4)}>
        挪动两个位置，盯住点积
      </T>
    </>
  )
}

function Stage({ t, b, still }: StageProps) {
  return (
    <>
      <ChapterMark t={t} chapters={CHAPTERS} />
      <ChapterOne t={t} b={b} still={still} />
      <ChapterTwo t={t} b={b} still={still} />
      <ChapterThree t={t} b={b} />
      <ChapterFour t={t} b={b} still={still} />
      <ChapterFive t={t} b={b} />
      <ChapterSix t={t} b={b} />
    </>
  )
}

export const film: LessonFilmDef = { title: "位置：谁在前，谁在后", audio, timing, chapters: CHAPTERS, poster: timing.beats.flip + 1, Stage }

export default function Film() {
  return <LessonFilm film={film} />
}
