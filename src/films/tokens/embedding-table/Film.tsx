import * as React from "react"
import { trace } from "@/lab/colors"
import { TABLE_DATA as D } from "@/widgets/tokens/embedding-table-data"
import { LAB_TITLE as GUESS_TITLE } from "@/widgets/tokens/EmbeddingTableGuessLab"
import { LAB_TITLE as SHUFFLE_TITLE } from "@/widgets/tokens/EmbeddingTableShuffleLab"
import { cellColor } from "@/widgets/tokens/EmbeddingTableRow"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 向量表, five chapters. The actor is a row of 64 coloured cells (one number each).
 *
 * 1 编号   the first five characters of the course's sentence stand as tiles; ids drop under them. 916 > 300 is
 *   struck out. The other tiles leave; 床's id glides left and becomes a row number; its row strip appears.
 * 2 向量表  that strip flies into row 916 of the table (carry). Shape and count on the right. The row is copied out
 *   below; then a column of 0/0/1/0 lines up with the rows (one-hot) and the same copied row lights.
 * 3 训练   the copied strip rises and becomes 「二」's row before training, with its three nearest rows; the strips
 *   cross-fade to the trained ones and the neighbour list turns into 六八七.
 * 4 出口   the last vector of the prefix meets four rows: score = dot product, then probability. The whole table
 *   frames; then one table with two arrows (in, out), and the 69% bar.
 * 5 动手   the two experiments by their names on the page; no answers.
 *
 * Every number comes from TABLE_DATA, recomputed from the model by src/widgets/tokens/embedding-table.test.tsx.
 */

const CHAPTERS = chaptersOf(script, timing)
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const DATA = trace.data
const W = trace.weights
const BAD = trace.error

type Beats = StageProps["b"]
const during = (t: number, a: number, z: number, fin = 0.4, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
const fx = (v: number) => v.toFixed(2)

function Strip({ x, y, w, h = 3, values, o = 1, lit = 0 }: { x: number; y: number; w: number; h?: number; values: readonly number[]; o?: number; lit?: number }) {
  if (o <= 0.002) return null
  const cw = w / values.length
  return (
    <Svg>
      <g opacity={o}>
        {values.map((v, i) => (
          <rect key={i} x={fx(x + i * cw)} y={fx(y - h / 2)} width={fx(cw * 0.92)} height={fx(h)} style={{ fill: cellColor(v), stroke: "none" }} />
        ))}
        {/* rows of small numbers are nearly blank: the outline keeps them visible */}
        <rect x={fx(x - 0.25)} y={fx(y - h / 2 - 0.25)} width={fx(w + 0.5)} height={fx(h + 0.5)} rx={0.3} fill="none" stroke="var(--border)" strokeWidth={0.2} />
        {lit > 0 && <rect x={fx(x - 0.6)} y={fx(y - h / 2 - 0.6)} width={fx(w + 1.2)} height={fx(h + 1.2)} rx={0.5} fill="none" stroke={W} strokeWidth={0.45} opacity={lit} />}
      </g>
    </Svg>
  )
}

function Frame({ x, y, w, h, o = 1, stroke = "var(--border)", sw = 0.22 }: { x: number; y: number; w: number; h: number; o?: number; stroke?: string; sw?: number }) {
  if (o <= 0.002) return null
  return (
    <Svg>
      <rect x={fx(x)} y={fx(y)} width={fx(w)} height={fx(h)} rx={0.7} fill="none" stroke={stroke} strokeWidth={sw} opacity={o} />
    </Svg>
  )
}

// ── 1: the ids ───────────────────────────────────────────────────────────────
const FIVE = D.sentence.slice(0, 5)
const tileX = (i: number) => 22 + i * 14

function ChapterOne({ t, b, still }: { t: number; b: Beats; still: boolean }) {
  const o = enter(t, 0.3, 0.5) * (1 - enter(t, b.table - 0.05, 0.3))
  if (o <= 0.002) return null
  const go = move(t, b.rowNo - 0.1, 0.9, still)
  return (
    <>
      <T x={50} y={11} size={2.8} color={MUTED} o={o * during(t, b.hook, b.rowNo - 0.3)}>
        这个小模型：一个字一个 token
      </T>
      {FIVE.map((s, i) => {
        const keep = i === 0
        const fade = keep ? 1 : 1 - enter(t, b.rowNo - 0.2, 0.4)
        const x = keep ? lerp(tileX(i), 20, go) : tileX(i)
        const hot = (i === 0 ? pulse(t, b.bed, 1.6) : 0) + (i === 1 ? pulse(t, b.front, 1.6) : 0)
        return (
          <React.Fragment key={i}>
            <Frame x={x - 4.5} y={15} w={9} h={9} o={o * fade} stroke={hot > 0.05 ? DATA : "var(--border)"} sw={0.22 + 0.45 * hot} />
            <T x={x} y={19.5} size={4.4} weight={600} o={o * fade}>
              {s.ch}
            </T>
            <T x={x} y={29} size={3.6} weight={600} color={DATA} o={o * fade * enter(t, b.ids + i * 0.12, 0.3)} className="tabular">
              {s.id}
            </T>
          </React.Fragment>
        )
      })}
      <T x={50} y={37} size={2.8} color={MUTED} o={o * during(t, b.codeOrder, b.rowNo - 0.3)}>
        按字符的编码顺序给号
      </T>
      <T x={50} y={45} size={5} weight={600} o={o * during(t, b.bigger - 1.2, b.rowNo - 0.3)} className="tabular">
        916 ＞ 300
      </T>
      <Svg>
        <line x1={39} x2={fx(39 + 22 * enter(t, b.bigger, 0.4))} y1={45} y2={45} stroke={BAD} strokeWidth={0.6} opacity={o * during(t, b.bigger, b.rowNo - 0.3)} />
      </Svg>
      <T x={50} y={52} size={3} color={BAD} o={o * during(t, b.bigger, b.rowNo - 0.3)}>
        大小不带意思
      </T>
      <T x={20} y={37} size={3} color={W} weight={600} o={o * enter(t, b.rowNo + 0.6, 0.4)}>
        行号
      </T>
      <T x={62} y={40} size={2.8} o={o * enter(t, b.code, 0.4)}>
        像取件码：只管找到格子
      </T>
      <T x={62} y={45} size={2.6} color={MUTED} o={o * enter(t, b.code + 1.2, 0.4)}>
        码本身不说明里面是什么
      </T>
      <T x={62} y={23} size={2.8} color={MUTED} o={o * enter(t, b.takeRow, 0.4)}>
        取出表里第 916 行
      </T>
      <Strip x={38} y={29} w={48} h={4.4} values={D.sentence[0].row} o={o * enter(t, b.takeRow + 0.1, 0.5)} />
    </>
  )
}

// ── 2: the table ─────────────────────────────────────────────────────────────
const LINES: { id: number; ch: string; row: readonly number[] | null }[] = [
  { id: 0, ch: "换行", row: D.rows["\n"] },
  { id: 1, ch: "。", row: D.rows["。"] },
  { id: -1, ch: "⋮", row: null },
  { id: D.sentence[1].id, ch: "前", row: D.sentence[1].row },
  { id: -2, ch: "⋮", row: null },
  { id: D.sentence[0].id, ch: "床", row: D.sentence[0].row },
  { id: -3, ch: "⋮", row: null },
  { id: D.sentence[5].id, ch: "，", row: D.sentence[5].row },
]
const lineY = (k: number) => 13 + k * 4.3
const BED = 5
const TX = 22
const TW = 38

function ChapterTwo({ t, b, still }: { t: number; b: Beats; still: boolean }) {
  const o = enter(t, b.table - 0.1, 0.3) * (1 - enter(t, b.random - 0.2, 0.4))
  if (o <= 0.002) return null
  const land = move(t, b.table - 0.05, 0.9, still)
  const shape = o * (1 - enter(t, b.zeros - 0.4, 0.3))
  const hot = enter(t, b.bedRow - 0.2, 0.3)
  const copy = move(t, b.copy, 0.8, still)
  const oh = o * enter(t, b.zeros, 0.4)
  return (
    <>
      <T x={8} y={8.6} size={2.4} color={MUTED} anchor="start" o={o}>
        字
      </T>
      <T x={17} y={8.6} size={2.4} color={MUTED} o={o}>
        行号
      </T>
      {LINES.map((l, k) => {
        const appear = o * enter(t, b.table + 0.15 + k * 0.08, 0.3)
        const isBed = k === BED
        return (
          <React.Fragment key={l.id}>
            <T x={10} y={lineY(k)} size={2.6} weight={isBed && hot ? 600 : 400} color={isBed && hot > 0.5 ? W : FG} o={l.row ? appear : appear * 0.6}>
              {l.ch}
            </T>
            {l.row && (
              <T x={17} y={lineY(k)} size={2.4} color={MUTED} o={appear} className="tabular">
                {l.id}
              </T>
            )}
            {l.row && !isBed && <Strip x={TX} y={lineY(k)} w={TW} h={3.2} values={l.row} o={appear} />}
          </React.Fragment>
        )
      })}
      {/* 床's row arrives from the last scene */}
      <Strip x={lerp(38, TX, land)} y={lerp(29, lineY(BED), land)} w={lerp(48, TW, land)} h={lerp(4.4, 3.2, land)} values={D.sentence[0].row} o={o} lit={hot} />
      <Term x={80} y={16} word="向量表" gloss="每个 token 占一行" o={shape * enter(t, b.name, 0.4)} size={4.4} scale={lerp(1.15, 1, spring(t, b.name))} />
      <T x={80} y={28} size={3} o={shape * enter(t, b.vocab, 0.4)} className="tabular">
        {D.vocab} 行
      </T>
      <T x={80} y={33} size={3} o={shape * enter(t, b.width, 0.4)} className="tabular">
        每行 {D.width} 个数（宽度）
      </T>
      <T x={80} y={40} size={3.4} weight={600} color={W} o={shape * enter(t, b.total, 0.4)} className="tabular">
        共 {D.tableParams} 个
      </T>
      <T x={80} y={45} size={2.8} color={W} o={shape * enter(t, b.param, 0.4)}>
        全是模型的参数
      </T>
      <T x={80} y={52} size={2.6} o={shape * during(t, b.times, b.look - 0.4)} className="tabular">
        {D.vocab} × {D.width} = {D.tableParams}
      </T>
      <Svg>
        <rect x={TX - 0.8} y={10.6} width={fx(TW + 1.6)} height={35} rx={0.6} fill="none" stroke={W} strokeWidth={0.4} opacity={shape * during(t, b.widthWord, b.look - 0.3)} />
      </Svg>
      {/* copy of row 916 */}
      <Strip x={TX} y={lerp(lineY(BED), 49.5, copy)} w={TW} h={3.2} values={D.sentence[0].row} o={o * enter(t, b.copy, 0.2)} lit={enter(t, b.same, 0.3)} />
      <T x={TX + TW + 2} y={49.5} size={2.6} anchor="start" o={o * enter(t, b.copy + 0.5, 0.3)}>
        「床」取到的这一行
      </T>
      {LINES.map((l, k) => (
        <T key={l.id} x={65} y={lineY(k)} size={3} weight={600} color={k === BED ? W : MUTED} o={oh * enter(t, b.zeros + k * 0.07, 0.25) * (k === BED ? enter(t, b.one, 0.25) : 1)} className="tabular">
          {!l.row ? "⋮" : k === BED ? "1" : "0"}
        </T>
      ))}
      <T x={65} y={8.6} size={2.4} color={MUTED} o={oh}>
        乘
      </T>
      <T x={83} y={45} size={2.8} o={o * enter(t, b.direct, 0.4)}>
        程序里：按编号直接取
      </T>
      <Term x={83} y={20} word="one-hot" gloss="只有一位是 1" o={o * enter(t, b.oh, 0.4)} size={4.2} scale={lerp(1.15, 1, spring(t, b.oh))} />
      <T x={83} y={33} size={2.8} o={o * enter(t, b.same - 0.6, 0.4)}>
        其他行都乘了 0
      </T>
      <T x={83} y={38} size={2.8} weight={600} color={W} o={o * enter(t, b.same, 0.4)}>
        剩下第 916 行
      </T>
    </>
  )
}

// ── 3: training ──────────────────────────────────────────────────────────────
const F = D.film
const NY = [30, 36.5, 43]

function ChapterThree({ t, b, still }: { t: number; b: Beats; still: boolean }) {
  const o = enter(t, b.random - 0.2, 0.4) * (1 - enter(t, b.out - 0.2, 0.4))
  if (o <= 0.002) return null
  const up = move(t, b.random - 0.2, 0.8, still)
  const after = enter(t, b.inIt, 0.8)
  const list = enter(t, b.afterList - 0.1, 0.4)
  const two = enter(t, b.two, 0.4)
  return (
    <>
      <T x={39} y={9.5} size={3} weight={600} color={after > 0.5 ? W : FG} o={o * enter(t, b.nobody, 0.4)}>
        {after > 0.5 ? "训练后" : t < b.rand ? "这些数不是人填的" : "训练前：随机数"}
      </T>
      <T x={11} y={17} size={6} weight={600} o={o * two} scale={lerp(1.15, 1, spring(t, b.two))}>
        {F.ch}
      </T>
      {/* the copied row leaves; the untrained rows of the table come in, and 二's stays */}
      <Strip x={lerp(TX, 19, up)} y={lerp(49.5, 17, up)} w={lerp(TW, 40, up)} h={4} values={D.sentence[0].row} o={o * (1 - enter(t, b.nobody, 0.4))} />
      {F.beforeRows.map((row, i) => (
        <Strip key={i} x={19} y={NY[i]} w={40} h={3.2} values={row} o={o * during(t, b.rand + i * 0.15, b.two - 0.1)} />
      ))}
      <Strip x={19} y={17} w={40} h={4} values={F.rowBefore} o={o * enter(t, b.nobody + 0.2, 0.4) * (1 - after)} />
      <Strip x={19} y={17} w={40} h={4} values={F.rowAfter} o={o * after} />
      <T x={11} y={24} size={2.4} color={MUTED} o={o * enter(t, b.beforeList - 0.4, 0.4)}>
        最近的行
      </T>
      {NY.map((y, i) => {
        const a = o * enter(t, b.beforeList + i * 0.25, 0.3)
        const before = a * (1 - list)
        const then = o * enter(t, b.afterList + i * 0.25, 0.3)
        return (
          <React.Fragment key={i}>
            <T x={13} y={y} size={3.6} weight={600} o={before}>
              {F.before[i].ch}
            </T>
            <Strip x={19} y={y} w={40} h={3.2} values={F.beforeRows[i]} o={before} />
            <T x={64} y={y} size={2.6} color={MUTED} o={before} className="tabular">
              {F.before[i].cos.toFixed(2)}
            </T>
            <T x={13} y={y} size={3.6} weight={600} color={W} o={then}>
              {F.after[i].ch}
            </T>
            <Strip x={19} y={y} w={40} h={3.2} values={F.afterRows[i]} o={then} />
            <T x={64} y={y} size={2.6} color={MUTED} o={then} className="tabular">
              {F.after[i].cos.toFixed(2)}
            </T>
          </React.Fragment>
        )
      })}
      <T x={39} y={50} size={2.8} color={BAD} o={o * during(t, b.junkWord, b.guess - 0.3)}>
        和数字不沾边，相似度也只有 0.4 上下
      </T>
      <T x={39} y={50} size={2.8} color={MUTED} o={o * during(t, b.cos, b.junkWord - 0.2)}>
        余弦相似度：两行的方向有多像，越接近 1 越像
      </T>
      <Term x={83} y={18} word="训练任务" gloss="猜下一个字" o={o * enter(t, b.guess, 0.4)} size={3.6} />
      <T x={83} y={29} size={2.8} o={o * enter(t, b.all, 0.4)}>
        按损失的梯度
      </T>
      <T x={83} y={33.5} size={2.8} weight={600} color={W} o={o * enter(t, b.all, 0.4)}>
        所有参数一起改
      </T>
      <T x={83} y={53} size={2.4} color={MUTED} o={o * during(t, b.which, b.inIt - 0.2)}>
        梯度：往哪边改，损失变小
      </T>
      <T x={83} y={39} size={2.6} color={W} o={o * enter(t, b.inIt, 0.4)}>
        向量表也在里面
      </T>
      <Frame x={8} y={27.3} w={61} h={5.4} o={o * during(t, b.best, b.noLabel - 0.2)} stroke={W} sw={0.5} />
      <T x={39} y={50} size={2.8} color={W} o={o * during(t, b.sameRow, b.noLabel - 0.2)}>
        行号没变，变的是行里的数
      </T>
      <T x={39} y={50} size={2.8} o={o * enter(t, b.noLabel, 0.4)}>
        训练数据里没有标过哪些字是数字
      </T>
      <T x={83} y={47} size={2.6} color={MUTED} o={o * enter(t, b.once, 0.4)}>
        这一次训练的结果
      </T>
    </>
  )
}

// ── 4: the same table at the way out ─────────────────────────────────────────
const TOP = D.top
const RY = [27, 33.5, 40, 46.5]

function ChapterFour({ t, b }: { t: number; b: Beats }) {
  const o = enter(t, b.out - 0.1, 0.4) * (1 - enter(t, b.tie - 0.5, 0.4))
  if (o <= 0.002) return null
  const max = Math.max(...TOP.map((s) => s.pct))
  const prob = enter(t, b.sm, 0.5)
  return (
    <>
      <T x={50} y={9} size={3} weight={600} o={o * during(t, b.again, b.last - 0.2)}>
        同一张向量表，用第二次
      </T>
      <T x={50} y={16} size={3.4} color={W} o={o * during(t, b.exit, b.last - 0.2)}>
        模型的出口
      </T>
      {/* the table waits under the title until the last vector arrives */}
      {[0, 1, 2, 3].map((i) => (
        <Strip key={i} x={26} y={27 + i * 6.5} w={48} h={3.2} values={D.topRows[i]} o={o * during(t, b.again + i * 0.12, b.dotp - 0.3)} />
      ))}
      <T x={50} y={8.5} size={2.6} color={MUTED} o={o * enter(t, b.last, 0.4)}>
        读完一个换行和「{D.prefix}」，算出的 {D.width} 个数
      </T>
      <Strip x={20} y={14.5} w={48} h={4} values={D.last} o={o * enter(t, b.last, 0.5)} />
      <T x={8} y={22} size={2.4} color={MUTED} o={o * enter(t, b.dotp, 0.4)}>
        每个字
      </T>
      <T x={44} y={22} size={2.4} color={MUTED} o={o * enter(t, b.dotp, 0.4)}>
        和它那一行做点积
      </T>
      <T x={76} y={22} size={2.4} color={MUTED} o={o * enter(t, b.score, 0.4)}>
        分数
      </T>
      <T x={88} y={22} size={2.4} color={MUTED} o={o * prob}>
        概率
      </T>
      {TOP.map((s, i) => {
        const a = o * enter(t, b.dotp + i * 0.2, 0.3)
        return (
          <React.Fragment key={s.ch}>
            <T x={8} y={RY[i]} size={3.4} weight={600} o={a}>
              {s.ch}
            </T>
            <Strip x={20} y={RY[i]} w={48} h={3.2} values={D.topRows[i]} o={a} lit={pulse(t, b.everyRow + i * 0.1, 1.4)} />
            <T x={76} y={RY[i]} size={3} o={o * enter(t, b.score + i * 0.15, 0.3)} className="tabular">
              {s.score.toFixed(2)}
            </T>
            <Svg>
              <rect x={82} y={fx(RY[i] - 1)} width={fx((s.pct / max) * 8 * prob)} height={2} rx={0.4} style={{ fill: W }} opacity={o * prob} />
            </Svg>
            <T x={95} y={RY[i]} size={2.4} o={o * enter(t, b.pr, 0.3)} className="tabular">
              {s.pct}%
            </T>
          </React.Fragment>
        )
      })}
      <T x={44} y={19} size={2.4} o={o * during(t, b.pairwise, b.sm - 0.2)}>
        点积：对位相乘，再全部加起来
      </T>
      <T x={87} y={52} size={2.4} color={W} o={o * during(t, b.higher, b.whole - 0.2)}>
        分数越高，概率越大
      </T>
      <T x={44} y={52} size={2.4} color={MUTED} o={o * during(t, b.dotp, b.whole - 0.2)}>
        全部 {D.vocab} 个 token 都打分，这里只画最高的 4 个
      </T>
      <Frame x={5} y={24} w={66} h={26} o={o * enter(t, b.whole, 0.4)} stroke={W} sw={0.5} />
      <T x={50} y={53} size={3} weight={600} color={W} o={o * enter(t, b.everyRow, 0.4)}>
        打分用到每一行 → 训练时每一行都会被改到
      </T>
    </>
  )
}

function ChapterShare({ t, b }: { t: number; b: Beats }) {
  const o = enter(t, b.tie - 0.1, 0.4) * (1 - enter(t, b.labs - 0.3, 0.4))
  if (o <= 0.002) return null
  const share = D.tableParams / D.params
  return (
    <>
      <T x={50} y={9} size={3.4} weight={600} color={W} o={o}>
        权重共享
      </T>
      <Frame x={37} y={15} w={26} h={16} o={o} stroke={W} sw={0.5} />
      {[0, 1, 2, 3].map((i) => (
        <Strip key={i} x={39} y={18 + i * 3.4} w={22} h={2.4} values={D.sentence[i].row} o={o} />
      ))}
      <T x={18} y={20} size={2.8} o={o}>
        进口
      </T>
      <T x={18} y={25} size={2.6} color={MUTED} o={o}>
        按编号取一行
      </T>
      <T x={82} y={20} size={2.8} o={o}>
        出口
      </T>
      <T x={82} y={25} size={2.6} color={MUTED} o={o}>
        和每一行做点积
      </T>
      <Svg>
        <line x1={29} x2={36} y1={22} y2={22} stroke="var(--foreground)" strokeWidth={0.3} opacity={o} />
        <line x1={64} x2={71} y1={22} y2={22} stroke="var(--foreground)" strokeWidth={0.3} opacity={o} />
      </Svg>
      <T x={50} y={36} size={2.8} color={MUTED} o={o * enter(t, b.twoTables, 0.4)}>
        也有模型用两张表：进口一张，出口一张
      </T>
      <Svg>
        <rect x={15} y={42} width={70} height={4.5} rx={0.6} fill="var(--muted)" opacity={o * enter(t, b.pct - 0.3, 0.3)} />
        <rect x={15} y={42} width={fx(70 * share * enter(t, b.pct - 0.2, 0.7))} height={4.5} rx={0.6} style={{ fill: W }} opacity={o * enter(t, b.pct - 0.3, 0.3)} />
      </Svg>
      <T x={50} y={51.5} size={3} o={o * enter(t, b.pct, 0.4)} className="tabular">
        这个小模型：{D.tableParams} / {D.params} 个参数，表占 {D.sharePct}%
      </T>
    </>
  )
}

// ── 5: over to the reader ────────────────────────────────────────────────────
function ChapterFive({ t, b }: { t: number; b: Beats }) {
  const o = enter(t, b.labs - 0.1, 0.5)
  if (o <= 0.002) return null
  const two = enter(t, b.shuffleLab - 0.3, 0.5)
  const one = o * (1 - two)
  return (
    <>
      <T x={50} y={28} size={3.8} weight={600} o={o * during(t, b.labs, b.guessLab - 0.2, 0.3, 0.2)}>
        往下有两个实验
      </T>
      <T x={50} y={11} size={3.8} weight={600} o={one * enter(t, b.guessLab, 0.4)}>
        {GUESS_TITLE}
      </T>
      {Array.from({ length: 6 }, (_, i) => {
        const x = 27.5 + i * 9
        const picked = i % 2 === 0 ? enter(t, b.three + i * 0.1, 0.3) : 0
        return (
          <React.Fragment key={i}>
            <Frame x={x - 3.5} y={20} w={7} h={8} o={one * enter(t, b.guessLab + i * 0.08, 0.3)} stroke={picked > 0.5 ? DATA : "var(--border)"} sw={0.22 + 0.4 * picked} />
            <T x={x} y={24} size={3.4} color={MUTED} o={one * enter(t, b.guessLab + i * 0.08, 0.3)}>
              ？
            </T>
          </React.Fragment>
        )
      })}
      <T x={50} y={34} size={2.8} o={one * enter(t, b.three, 0.4)}>
        挑出行最接近的三个字
      </T>
      <T x={50} y={43} size={3.2} weight={600} color={W} o={one * enter(t, b.partners, 0.4)}>
        常挨着出现的字，
      </T>
      <T x={50} y={48.5} size={3.2} weight={600} color={W} o={one * enter(t, b.rowNear, 0.4)}>
        行是不是也最接近？
      </T>
      <T x={50} y={11} size={3.8} weight={600} o={o * two * enter(t, b.shuffleLab, 0.4)}>
        {SHUFFLE_TITLE}
      </T>
      {FIVE.map((s, i) => (
        <React.Fragment key={i}>
          <T x={30 + i * 10} y={23} size={4} weight={600} o={o * two}>
            {s.ch}
          </T>
          <T x={30 + i * 10} y={31} size={3} color={DATA} o={o * two * (1 - enter(t, b.shuffleLab + 0.6, 0.3))} className="tabular">
            {s.id}
          </T>
          <T x={30 + i * 10} y={31} size={3.6} color={W} weight={600} o={o * two * enter(t, b.shuffleLab + 0.7 + i * 0.1, 0.3)}>
            ？
          </T>
        </React.Fragment>
      ))}
      <T x={50} y={43} size={3.4} weight={600} o={o * two * enter(t, b.change, 0.4)}>
        换一套编号，模型算出的数变不变？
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
      <ChapterThree t={t} b={b} still={still} />
      <ChapterFour t={t} b={b} />
      <ChapterShare t={t} b={b} />
      <ChapterFive t={t} b={b} />
    </>
  )
}

export const film: LessonFilmDef = { title: "向量表：编号变成一行数", audio, timing, chapters: CHAPTERS, poster: timing.beats.same + 0.6, Stage }

export default function Film() {
  return <LessonFilm film={film} />
}
