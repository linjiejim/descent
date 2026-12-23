import * as React from "react"
import { trace } from "@/lab/colors"
import { FILM_DATA } from "@/widgets/tokens/tokenization-data"
import { ANSWER_LABEL, LAB_TITLE, NEXT_LABEL } from "@/widgets/tokens/TokenizationGameLab"
import { CORPUS_FIELD, MERGE_FIELD, TYPE_TITLE } from "@/widgets/tokens/TokenizationTypeLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 分词, six chapters. The actor is a row of boxes (the pieces text is cut into): they split, carry ids, merge.
 *
 * 1 token        the poem line stands as one string; at 切成 it pulls apart into the eleven tokens the lesson's own
 *   tokenizer gives, and ids drop under them (编号). token / 分词器 (Term). A frame closes around the row (上下文按
 *   token 数). 疑是 lights up as one box (合成了一个).
 * 2 按词按字母    the row glides up and fades as word boxes come in (按词), a new word lands as 「?」; the sentence
 *   splits into single letters (很长), then letters close up into pieces (合成一块, 示意) and collect into 词表.
 * 3 BPE          the word boxes become three tiny words hop / hope / hoping (carry: letter boxes). A pair counter on
 *   the right; h+o glide together, then ho+p. The merge list grows; hopper is cut by replaying it; a second corpus
 *   gives a different cut.
 * 4 字节         the letter boxes turn into bytes: 床 = E5 BA 8A, three boxes fuse into one token 1044; a, and the
 *   rare character that stays in pieces.
 * 5 代价         ids only; strawberry → st raw berry (paper); two long numbers cut left to right, then commas
 *   realign the groups.
 * 6 动手         the two experiments by their names on the page.
 *
 * Times come only from beats. The line's tokens, ids, 床's bytes and the toy merges are FILM_DATA, recomputed by the
 * widget tests with the lesson's engine.
 */

const CHAPTERS = chaptersOf(script, timing)
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const DATA = trace.data
const NEW = trace.weights
const BAD = trace.error
const GOOD = trace.good

type Beats = StageProps["b"]
const during = (t: number, a: number, z: number, fin = 0.4, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
const fx = (v: number) => v.toFixed(2)

function Box({ x, y, w, h = 6, o = 1, stroke = "var(--border)", fill = "var(--background)", text, size = 3, color = FG, sw = 0.22, dash }: { x: number; y: number; w: number; h?: number; o?: number; stroke?: string; fill?: string; text?: React.ReactNode; size?: number; color?: string; sw?: number; dash?: boolean }) {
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

// ── 1: the line cut into tokens ──────────────────────────────────────────────
const CW = 6.6
/** Width of each token box: a two-character token is wider. */
const widths = FILM_DATA.line.map((t) => (t.text.length > 1 ? 10 : CW))
/** Centres of the eleven tokens with `gap` between them, centred on the stage. */
function centres(gap: number) {
  const total = widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1)
  let x = 50 - total / 2
  return widths.map((w) => {
    const c = x + w / 2
    x += w + gap
    return c
  })
}

function ChapterOne({ t, b, still }: { t: number; b: Beats; still: boolean }) {
  const o = enter(t, 0.3, 0.5) * (1 - enter(t, b.words - 0.1, 0.5))
  if (o <= 0.002) return null
  const split = move(t, b.cut, 0.9, still)
  const tight = centres(-0.6)
  const open = centres(1.4)
  const up = move(t, b.window - 0.2, 0.8, still) - move(t, b.example - 0.2, 0.8, still)
  const y = lerp(25, 22, up)
  return (
    <>
      <T x={50} y={11} size={2.8} color={MUTED} o={o * during(t, b.hook, b.cut)}>
        一句话，进模型之前
      </T>
      <T x={50} y={11} size={2.8} color={MUTED} o={o * enter(t, b.cut, 0.4)}>
        用唐诗训练的小分词器 · 2000 条合并规则
      </T>
      {FILM_DATA.line.map((tok, i) => {
        const x = lerp(tight[i], open[i], split)
        const joined = tok.text.length > 1 ? Math.max(pulse(t, b.joined, 1.4), enter(t, b.joined, 0.4)) : 0
        const single = tok.text.length === 1 && !/[，。]/.test(tok.text) ? pulse(t, b.single, 1.4) : 0
        return (
          <React.Fragment key={i}>
            <Box x={x} y={y} w={widths[i] * lerp(1.08, 1, split)} h={8} o={o * split} stroke={joined > 0.3 ? NEW : single > 0.05 ? DATA : "var(--border)"} sw={0.22 + 0.4 * Math.max(joined, single)} />
            <T x={x} y={y} size={3.6} weight={600} color={joined > 0.3 ? NEW : FG} o={o}>
              {tok.text}
            </T>
            <T x={x} y={y + 7} size={2.4} color={DATA} o={o * enter(t, b.number + i * 0.06, 0.3)} className="tabular">
              {tok.id}
            </T>
          </React.Fragment>
        )
      })}
      <T x={50} y={39} size={2.6} color={DATA} o={o * during(t, b.number, b.tok - 0.1)}>
        每一段换成一个编号
      </T>
      <Term x={38} y={41} word="token" gloss="切出来的一段" o={o * during(t, b.word, b.window - 0.3)} size={4.4} scale={lerp(1.15, 1, spring(t, b.word))} />
      <Term x={66} y={41} word="分词器" gloss="负责切分的程序" o={o * during(t, b.tokenizer, b.window - 0.3)} size={4.4} scale={lerp(1.15, 1, spring(t, b.tokenizer))} />
      <Svg>
        <rect x={3} y={fx(y - 7)} width={94} height={18} rx={2} fill="none" stroke={DATA} strokeWidth={0.35} opacity={o * during(t, b.len - 0.2, b.example - 0.3)} />
      </Svg>
      <T x={50} y={40} size={3.2} weight={600} o={o * during(t, b.len, b.example - 0.3)}>
        模型一次能读多长
      </T>
      <T x={50} y={45.5} size={2.8} color={DATA} o={o * during(t, b.byTokens, b.example - 0.3)} className="tabular">
        GPT-2 按 token 数算（这句在小分词器里是 {FILM_DATA.line.length} 个）
      </T>
      <T x={50} y={42} size={2.8} color={MUTED} o={o * during(t, b.single, b.joined - 0.1)}>
        多数字：一个字一个 token
      </T>
      <T x={50} y={42} size={3.2} weight={600} color={NEW} o={o * enter(t, b.joined, 0.4)}>
        「疑」和「是」合成了一个 token
      </T>
    </>
  )
}

// ── 2: words, letters, and in between ────────────────────────────────────────
const SENT = "the newest model"
const LETTERS = Array.from(SENT)
const PIECE_OF = [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 3, 3]
const PIECES = ["the", " new", "est", " model"]

function ChapterTwo({ t, b, still }: { t: number; b: Beats; still: boolean }) {
  const o = enter(t, b.words + 0.2, 0.5) * (1 - enter(t, b.bpe - 0.1, 0.5))
  if (o <= 0.002) return null
  const asWords = 1 - move(t, b.chars - 0.1, 0.8, still)
  const closed = move(t, b.common - 0.2, 0.9, still)
  const step = 5
  const lx = (i: number) => 50 + (i - (LETTERS.length - 1) / 2) * step
  const gap = 4
  const pieceW = PIECES.map((p) => p.length * 3.4)
  const total = pieceW.reduce((a, x) => a + x, 0) + gap * 3
  const px = (k: number) => 50 - total / 2 + pieceW.slice(0, k).reduce((a, x) => a + x + gap, 0) + pieceW[k] / 2
  const words = ["the", "new", "newer", "newest", "model", "models", "modeled", "modeling", "remodel", "newness"]
  const toVocab = move(t, b.vocab - 0.2, 0.9, still)
  return (
    <>
      {/* by word */}
      <T x={50} y={10} size={3.2} weight={600} o={o * asWords * enter(t, b.byWord, 0.4)}>
        按词切：一个词一个 token
      </T>
      {words.map((w, i) => (
        <Box key={w} x={14 + (i % 5) * 18} y={20 + Math.floor(i / 5) * 8} w={16} h={6} o={o * asWords * enter(t, b.byWord + 0.1 + i * 0.12, 0.3)} text={w} size={2.6} />
      ))}
      <T x={50} y={36} size={2.8} color={BAD} o={o * asWords * enter(t, b.tooMany, 0.4)}>
        词的数量太多（示意：只摆出几个）
      </T>
      <Box x={50} y={44} w={22} o={o * asWords * enter(t, b.unseen - 0.3, 0.3)} stroke={BAD} dash text="newish → ？" size={3} color={BAD} />
      <T x={50} y={50} size={2.6} color={BAD} o={o * asWords * enter(t, b.unseen, 0.4)}>
        没收进去的新词，认不出来
      </T>
      {/* by letter, then in pieces */}
      <T x={50} y={10} size={3.2} weight={600} o={o * (1 - asWords) * (1 - enter(t, b.middle - 0.2, 0.4))}>
        按单个字母切
      </T>
      <T x={50} y={10} size={3.2} weight={600} o={o * (1 - asWords) * enter(t, b.middle, 0.4)}>
        折中：常见的合成一块
      </T>
      {PIECES.map((p, k) => (
        <Box key={p} x={lerp(px(k), 30 + k * 13, toVocab)} y={lerp(23, 41, toVocab)} w={lerp(pieceW[k] + 1.2, 12, toVocab)} o={o * closed} stroke={NEW} />
      ))}
      {LETTERS.map((c, i) => {
        const k = PIECE_OF[i]
        const inK = PIECE_OF.slice(0, i).filter((x) => x === k).length
        const x = lerp(lx(i), px(k) - pieceW[k] / 2 + 1.7 + inK * 3.4, closed)
        return (
          <React.Fragment key={i}>
            <Box x={lx(i)} y={23} w={4.4} o={o * (1 - asWords) * (1 - closed)} />
            <T x={x} y={23} size={3} weight={600} o={o * (1 - asWords) * enter(t, b.byChar + i * 0.04, 0.2) * (1 - toVocab)}>
              {c === " " ? "␣" : c}
            </T>
          </React.Fragment>
        )
      })}
      {PIECES.map((p, k) => (
        <T key={p} x={30 + k * 13} y={41} size={2.8} weight={600} o={o * enter(t, b.vocab + 0.45, 0.3)}>
          {p.replace(" ", "␣")}
        </T>
      ))}
      <T x={50} y={33} size={2.8} color={MUTED} o={o * (1 - asWords) * during(t, b.small, b.long - 0.1)} className="tabular">
        英文字母只有 26 个，能用的块很少
      </T>
      <T x={50} y={33} size={2.8} color={BAD} o={o * (1 - asWords) * during(t, b.long, b.middle - 0.2)} className="tabular">
        这几个词就要 {LETTERS.length} 块
      </T>
      <T x={50} y={31} size={2.6} color={MUTED} o={o * closed * (1 - toVocab)}>
        少见的仍旧拆开（示意）
      </T>
      <Svg>
        <rect x={20} y={35} width={60} height={13} rx={1.5} fill="none" stroke={NEW} strokeWidth={0.3} opacity={o * toVocab} />
      </Svg>
      <T x={50} y={31} size={2.8} color={MUTED} o={o * enter(t, b.liao, 0.4)}>
        学词表用的文字，叫语料
      </T>
      <T x={50} y={46} size={2.2} color={MUTED} o={o * enter(t, b.vocab + 0.5, 0.4)}>
        这里只画了几项
      </T>
      <Term x={50} y={52} word="词表" o={o * enter(t, b.vocab, 0.4)} size={3.6} color={NEW} scale={lerp(1.15, 1, spring(t, b.vocab))} />
    </>
  )
}

// ── 3: BPE ───────────────────────────────────────────────────────────────────
const TOY = FILM_DATA.toyA.words.map((w) => Array.from(w))

/** A word drawn as symbol boxes starting at x0; `merge` (0–1) closes the first `n` letters into one box. */
function WordRow({ x0, y, letters, m1, m2, o, hot1, hot2 }: { x0: number; y: number; letters: string[]; m1: number; m2: number; o: number; hot1: number; hot2: number }) {
  const step = 5.6
  const group = m2 > 0.5 ? 3 : m1 > 0.5 ? 2 : 1
  return (
    <>
      {group > 1 && <Box x={x0 + ((group - 1) * (step - 1.4)) / 2} y={y} w={4.8 + (group - 1) * (step - 1.4)} o={o} stroke={hot2 > 0.1 ? DATA : NEW} sw={hot2 > 0.1 ? 0.6 : 0.4} />}
      {letters.map((c, i) => {
        const squeeze = (i >= 1 ? 1.4 * m1 : 0) + (i >= 2 ? 1.4 * m2 : 0)
        const inGroup = group > 1 && i < group
        return (
          <React.Fragment key={i}>
            {!inGroup && <Box x={x0 + i * step - squeeze} y={y} w={4.8} o={o} stroke={(i < 2 && hot1 > 0.1) || (i === 2 && hot2 > 0.1) ? DATA : "var(--border)"} sw={(i < 2 && hot1 > 0.1) || (i === 2 && hot2 > 0.1) ? 0.6 : 0.22} />}
            <T x={x0 + i * step - squeeze} y={y} size={3} weight={600} color={inGroup ? NEW : FG} o={o}>
              {c}
            </T>
          </React.Fragment>
        )
      })}
    </>
  )
}

function ChapterThree({ t, b, still }: { t: number; b: Beats; still: boolean }) {
  const o = enter(t, b.bpe + 0.2, 0.5) * (1 - enter(t, b.bytes - 0.1, 0.5))
  if (o <= 0.002) return null
  const m1 = move(t, b.ho + 1.6, 0.8, still)
  const m2 = move(t, b.hop + 1.6, 0.8, still)
  const toy = enter(t, b.count, 0.4) * (1 - enter(t, b.apply - 0.3, 0.4))
  const applyO = enter(t, b.newText - 0.2, 0.4) * (1 - enter(t, b.depends - 0.3, 0.4))
  const a1 = move(t, b.newText + 1.2, 0.8, still)
  const a2 = move(t, b.newText + 2.4, 0.8, still)
  const dep = enter(t, b.depends - 0.1, 0.4)
  const stage = t >= b.hop + 2.4 ? 2 : t >= b.ho + 2.4 ? 1 : 0
  return (
    <>
      <Term x={50} y={17} word="BPE" gloss="字节对编码" o={o * during(t, b.name, b.count - 0.3)} size={6} color={NEW} scale={lerp(1.15, 1, spring(t, b.name))} />
      <T x={50} y={31} size={3} o={o * during(t, b.compress, b.count - 0.3)}>
        原本：压缩数据的办法
      </T>
      <T x={50} y={37} size={3} weight={600} color={DATA} o={o * during(t, b.mt, b.count - 0.3)}>
        后来：Sennrich 等人用来给机器翻译切词
      </T>
      {/* the toy corpus */}
      <T x={23} y={10} size={2.8} color={MUTED} o={o * toy}>
        小语料：三个词
      </T>
      <T x={23} y={42} size={2.4} color={MUTED} o={o * toy * enter(t, b.each, 0.4)}>
        起步：26 个小写字母各是一块
      </T>
      {TOY.map((w, r) => (
        <WordRow key={r} x0={12} y={18 + r * 9} letters={w} m1={m1} m2={m2} o={o * toy * enter(t, b.threeW + r * 0.25, 0.3)} hot1={during(t, b.pairs, b.ho + 1.6)} hot2={during(t, b.again, b.hop + 1.6)} />
      ))}
      {/* the counter */}
      <T x={72} y={14} size={2.8} color={MUTED} o={o * toy * enter(t, b.pairs, 0.4)}>
        挨在一起最多的一对
      </T>
      <T x={72} y={22} size={4.4} weight={600} color={DATA} o={o * toy * during(t, b.ho, b.again - 0.1)} className="tabular">
        h + o：3 次
      </T>
      <T x={72} y={22} size={4.4} weight={600} color={DATA} o={o * toy * during(t, b.hop, b.repeat - 0.2)} className="tabular">
        ho + p：3 次
      </T>
      <T x={72} y={28} size={2.4} color={MUTED} o={o * toy * during(t, b.ho + 0.6, b.again - 0.1)}>
        本例并列取先出现的
      </T>
      {/* the vocabulary and the merge record */}
      <T x={72} y={36} size={2.8} color={MUTED} o={o * toy * enter(t, b.grow - 0.4, 0.4)}>
        合并记录
      </T>
      <Box x={72} y={42} w={32} o={o * toy * enter(t, b.ho + 2.4, 0.3)} stroke={NEW} text="第 1 条：h + o → ho" size={2.6} />
      <Box x={72} y={49} w={32} o={o * toy * enter(t, b.hop + 2.4, 0.3)} stroke={NEW} text="第 2 条：ho + p → hop" size={2.6} />
      <T x={23} y={48} size={2.8} weight={600} color={NEW} o={o * toy * enter(t, b.grow, 0.4)} className="tabular">
        词表多了 {stage} 个
      </T>
      <T x={23} y={53} size={2.4} color={MUTED} o={o * toy * enter(t, b.order, 0.4)}>
        先后顺序也记下
      </T>
      {/* replay on a new word */}
      <T x={50} y={12} size={3.2} weight={600} o={o * applyO}>
        新词 hopper：按记录的顺序合
      </T>
      <WordRow x0={36} y={27} letters={Array.from(FILM_DATA.newWord)} m1={a1} m2={a2} o={o * applyO} hot1={0} hot2={0} />
      <T x={50} y={40} size={3} color={NEW} o={o * applyO * enter(t, b.rest - 0.6, 0.4)}>
        切成 {FILM_DATA.toyA.cut.join(" | ")}
      </T>
      {/* another corpus, another cut */}
      <T x={50} y={11} size={3.2} weight={600} o={o * dep}>
        同一个词，两份语料
      </T>
      <T x={50} y={16} size={2.4} color={MUTED} o={o * dep}>
        都先放好 26 个小写字母，各学两条合并规则
      </T>
      {[FILM_DATA.toyA, FILM_DATA.toyB].map((toyC, k) => (
        <React.Fragment key={k}>
          <Box x={28 + k * 44} y={23} w={38} h={9} o={o * dep * enter(t, k ? b.swap : b.follow, 0.4)} text={toyC.words.join(" · ")} size={3} />
          <T x={28 + k * 44} y={33} size={2.6} color={MUTED} o={o * dep * enter(t, k ? b.swap : b.follow, 0.4)}>
            学两次合并后，hopper 切成
          </T>
          <T x={28 + k * 44} y={41} size={4.2} weight={600} color={k ? DATA : NEW} o={o * dep * enter(t, k ? b.swap + 0.5 : b.follow + 0.5, 0.4)}>
            {toyC.cut.join(" | ")}
          </T>
        </React.Fragment>
      ))}
    </>
  )
}

// ── 4: bytes ─────────────────────────────────────────────────────────────────
function ChapterFour({ t, b, still }: { t: number; b: Beats; still: boolean }) {
  const o = enter(t, b.bytes + 0.2, 0.5) * (1 - enter(t, b.trouble - 0.1, 0.5))
  if (o <= 0.002) return null
  const intro = 1 - enter(t, b.utf - 0.2, 0.4)
  const main = enter(t, b.utf - 0.2, 0.4) * (1 - enter(t, b.few - 0.2, 0.4))
  const fuse = move(t, b.one - 0.2, 0.9, still)
  const c = FILM_DATA.chuang
  const last = enter(t, b.few, 0.4)
  return (
    <>
      <T x={50} y={14} size={3.2} weight={600} o={o * intro * enter(t, b.bytes + 0.3, 0.4)}>
        起步的 token：一个个字节
      </T>
      <T x={50} y={27} size={9} weight={600} color={NEW} o={o * intro * enter(t, b.n256, 0.4)} scale={lerp(1.15, 1, spring(t, b.n256))} className="tabular">
        256
      </T>
      <T x={50} y={35} size={2.8} color={MUTED} o={o * intro * enter(t, b.n256 + 0.3, 0.4)}>
        种字节
      </T>
      <T x={50} y={45} size={3} o={o * intro * enter(t, b.any, 0.4)}>
        什么文字都能写成一串字节
      </T>
      <T x={32} y={11} size={3} color={MUTED} o={o * main * enter(t, b.utf8, 0.4)}>
        UTF-8 编码 · 字节用十六进制写
      </T>
      <T x={14} y={25} size={8} weight={600} o={o * main}>
        床
      </T>
      {c.bytes.map((h, i) => (
        <Box key={h} x={lerp(30 + i * 12, 42, fuse)} y={25} w={10} h={8} o={o * main * enter(t, b.threeB + i * 0.25, 0.3) * (1 - fuse)} text={h} size={3.4} stroke={DATA} />
      ))}
      <Box x={42} y={25} w={19} h={9} o={o * main * fuse} stroke={NEW} sw={0.5} text={`编号 ${c.id}`} size={3.2} color={NEW} />
      <T x={42} y={33} size={2.8} color={DATA} o={o * main * during(t, b.threeTok, b.one - 0.2)}>
        还没合并：一格一个 token，共 3 个
      </T>
      <T x={42} y={33} size={2.8} weight={600} color={NEW} o={o * main * enter(t, b.one + 0.3, 0.4)}>
        合并够多：并成 1 个 token（小分词器）
      </T>
      <Box x={82} y={18} w={7} h={7} o={o * main * enter(t, b.oneByte - 0.6, 0.4)} text="a" size={3.4} />
      <Box x={82} y={28} w={9} h={7} o={o * main * enter(t, b.oneByte, 0.4)} text="61" size={3.2} stroke={DATA} />
      <T x={82} y={35} size={2.4} color={MUTED} o={o * main * enter(t, b.oneByte, 0.4)}>
        字节 61（十六进制）
      </T>
      <T x={14} y={45} size={7} weight={600} o={o * main * enter(t, b.rareChar, 0.4)}>
        {FILM_DATA.rare.text}
      </T>
      {FILM_DATA.rare.pieces.map((p, i) => (
        <Box key={p} x={32 + i * 14} y={45} w={i ? 8 : 13} h={7} o={o * main * enter(t, b.rareChar + 0.3 + i * 0.2, 0.3)} text={p} size={3} stroke={BAD} dash />
      ))}
      <T x={66} y={45} size={2.8} color={BAD} o={o * main * enter(t, b.rareChar + 0.6, 0.4)}>
        这次「龘」仍分两块
      </T>
      <T x={50} y={15} size={3.2} weight={600} o={o * last}>
        这个小分词器只在唐诗上学过
      </T>
      <T x={50} y={20} size={2.6} color={MUTED} o={o * last}>
        等长文字的 token 数（示意）
      </T>
      {[1, 0.35].map((f, i) => (
        <React.Fragment key={i}>
          <T x={28} y={26 + i * 11} size={2.8} anchor="end" o={o * last * enter(t, i ? b.mine + 0.8 : b.mine, 0.4)}>
            {i ? "语料里少见的组合" : "语料里常见的组合"}
          </T>
          <Svg>
            <rect x={31} y={fx(23.5 + i * 11)} width={fx(52 * enter(t, i ? b.shatter : b.mine, 0.8) * (i ? 1 : f * 0.38))} height={5} rx={0.6} fill={i ? BAD : NEW} opacity={o * last} />
          </Svg>
        </React.Fragment>
      ))}
      <T x={50} y={48} size={3} color={BAD} o={o * last * enter(t, b.moreTok, 0.4)}>
        少见的组合，可能切得更碎
      </T>
    </>
  )
}

// ── 5: what it costs ─────────────────────────────────────────────────────────
const { l2r: L2R, r2l: R2L } = FILM_DATA.addition
const ROW_Y = [18, 25.6, 34]

function ChapterFive({ t, b, still }: { t: number; b: Beats; still: boolean }) {
  const o = enter(t, b.trouble + 0.2, 0.5) * (1 - enter(t, b.lab1 - 0.1, 0.5))
  if (o <= 0.002) return null
  const first = 1 - enter(t, b.straw - 0.6, 0.4)
  const straw = enter(t, b.straw - 0.2, 0.4) * (1 - enter(t, b.math - 0.2, 0.4))
  const num = enter(t, b.math - 0.2, 0.4)
  const realign = move(t, b.right - 0.2, 0.9, still)
  const flip = move(t, b.ids - 0.1, 0.8, still)
  const cxs = centres(1.4)
  return (
    <>
      <T x={50} y={12} size={3.2} weight={600} o={o * first * enter(t, b.cost, 0.4)}>
        模型拿到的是编号
      </T>
      {FILM_DATA.line.map((tok, i) => (
        <React.Fragment key={i}>
          <Box x={cxs[i]} y={26} w={widths[i]} h={8} o={o * first} text={flip > 0.5 ? tok.id : tok.text} size={flip > 0.5 ? 2.4 : 3.4} color={flip > 0.5 ? DATA : FG} />
        </React.Fragment>
      ))}
      <T x={50} y={40} size={3} color={BAD} o={o * first * enter(t, b.letters, 0.4)}>
        编号里看不出有哪些字母、哪些笔画
      </T>
      <T x={50} y={11} size={2.8} color={MUTED} o={o * straw * enter(t, b.paper, 0.4)}>
        论文里的例子：GPT-4o 的分词器
      </T>
      {["st", "raw", "berry"].map((p, i) => (
        <Box key={p} x={32 + i * 18} y={24} w={16} h={10} o={o * straw * enter(t, b.pieces + i * 0.2, 0.3)} stroke={NEW} text={p} size={5} />
      ))}
      <T x={50} y={24} size={5} weight={600} o={o * straw * (1 - enter(t, b.pieces - 0.1, 0.3))}>
        strawberry
      </T>
      <T x={50} y={40} size={3.2} weight={600} color={BAD} o={o * straw * enter(t, b.howMany, 0.4)}>
        有些模型会数错单词里的字母
      </T>
      <T x={50} y={50} size={2.8} color={MUTED} o={o * straw * enter(t, b.open, 0.4)}>
        原因还没有定论，切法是被怀疑的一个
      </T>
      <T x={50} y={9.5} size={2.8} color={MUTED} o={o * num}>
        Singh 与 Strouse 的研究：GPT-3.5、GPT-4
      </T>
      <T x={14} y={20} size={2.8} color={BAD} o={o * num * enter(t, b.left, 0.4) * (1 - realign)}>
        从左起切
      </T>
      <T x={14} y={20} size={2.8} color={GOOD} o={o * num * realign}>
        从右往左分组
      </T>
      {(realign > 0.5 ? R2L : L2R).map((row, r) =>
        row.map((g, i) => {
          // left-to-right: groups start at the first digit; right-to-left: they line up from the end
          const right = realign > 0.5
          const x = right ? [32, 46, 63][i] : [38, 53, 66][i]
          const w = right ? (i ? 14 : 8) : i === 2 ? 3 + 2.6 * g.length : 13
          const at = r < 2 ? b.arith + 0.3 + r * 0.3 : b.left + 1
          const tail = !right && i === 2 && t >= b.tail
          return <Box key={`${r}-${i}`} x={x} y={ROW_Y[r]} w={w} h={6.6} o={o * num * enter(t, at, 0.3)} stroke={right ? GOOD : tail ? BAD : "var(--border)"} sw={tail ? 0.6 : 0.22} text={g} size={3.6} />
        }),
      )}
      {(realign > 0.5 ? R2L : L2R).map((row, r) => (
        <T key={r} x={83} y={ROW_Y[r]} size={2.6} color={realign > 0.5 ? GOOD : BAD} o={o * num * enter(t, b.tail + r * 0.2, 0.3)} className="tabular">
          末组 {row[2].length} 位
        </T>
      ))}
      <T x={26} y={ROW_Y[1]} size={3.4} o={o * num * enter(t, b.arith + 0.6, 0.4)}>
        +
      </T>
      <Svg>
        <line x1={23} x2={73} y1={29.8} y2={29.8} stroke="var(--foreground)" strokeWidth={0.25} opacity={o * num * enter(t, b.left + 1, 0.3)} />
      </Svg>
      <T x={50} y={41.5} size={3} o={o * num * enter(t, b.addComma, 0.4)} className="tabular">
        加逗号写成 8,302,080 和 3,529,456
      </T>
      <T x={50} y={46.8} size={3.4} weight={600} color={GOOD} o={o * num * enter(t, b.up, 0.4)} className="tabular">
        加法题正确率：GPT-4 84.4% → 98.9%
      </T>
      <T x={50} y={52} size={2.3} color={MUTED} o={o * num * enter(t, b.left + 1, 0.4)}>
        图里只画数字组，逗号另占 token · 论文测的是 2023 年 3 月版模型
      </T>
    </>
  )
}

// ── 6: over to the reader ────────────────────────────────────────────────────
function ChapterSix({ t, b }: { t: number; b: Beats }) {
  const o = enter(t, b.lab1 + 0.2, 0.5)
  if (o <= 0.002) return null
  const two = enter(t, b.lab2 - 0.2, 0.5)
  const chips = ["春", "花", "秋", "月", "夜"]
  return (
    <>
      <T x={50} y={11} size={3.6} weight={600} o={o * (1 - two)}>
        {LAB_TITLE}
      </T>
      <T x={24} y={23} size={2.4} color={MUTED} o={o * (1 - two) * enter(t, b.play, 0.3)}>
        示意
      </T>
      {chips.map((c, i) => (
        <Box key={c} x={34 + i * 8} y={23} w={7} h={8} o={o * (1 - two) * enter(t, b.play + i * 0.1, 0.3)} text={c} size={3.6} stroke={i < 2 && t >= b.pick ? DATA : "var(--border)"} sw={i < 2 ? 0.22 + 0.4 * pulse(t, b.pick, 1.2) : 0.22} />
      ))}
      <T x={50} y={35} size={3} o={o * (1 - two) * enter(t, b.compare, 0.4)}>
        你和 BPE：谁剩下的 token 少
      </T>
      <T x={50} y={42} size={2.8} color={MUTED} o={o * (1 - two) * enter(t, b.hidden, 0.4)}>
        合完自动对答案 · 也能点「{ANSWER_LABEL}」「{NEXT_LABEL}」
      </T>
      <T x={50} y={10} size={3.6} weight={600} o={o * two}>
        {TYPE_TITLE}
      </T>
      <Box x={50} y={21} w={70} h={9} o={o * two * enter(t, b.type, 0.4)} text="在框里打字" size={3} color={MUTED} />
      <Box x={32} y={33} w={32} h={7} o={o * two * enter(t, b.corpus, 0.4)} text={CORPUS_FIELD} size={2.4} />
      <Box x={68} y={33} w={32} h={7} o={o * two * enter(t, b.slider, 0.4)} text={MERGE_FIELD} size={2.6} />
      <T x={50} y={43} size={3.4} weight={600} color={DATA} o={o * two * enter(t, b.watch, 0.4)}>
        盯住 token 数
      </T>
      <T x={50} y={50} size={3} o={o * two * enter(t, b.bet, 0.4)}>
        动手前，先押一个结果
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
      <ChapterFour t={t} b={b} still={still} />
      <ChapterFive t={t} b={b} still={still} />
      <ChapterSix t={t} b={b} />
    </>
  )
}

export const film: LessonFilmDef = { title: "分词：模型读到的是什么", audio, timing, chapters: CHAPTERS, poster: timing.beats.joined + 0.8, Stage }

export default function Film() {
  return <LessonFilm film={film} />
}
