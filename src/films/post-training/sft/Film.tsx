import { trace } from "@/lab/colors"
import n from "@/widgets/post-training/sft-numbers.json"
import { A, DATA_SIZES, END, GOAL_FOLLOW, Q, SEQ, SPECIAL, show } from "@/widgets/post-training/sft-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, span, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 指令微调, five chapters. One thing carries the film: a row of tokens. It starts as the model writing on and on,
 * gets the three template tokens around the request, then shows where the loss is counted, then where the data
 * comes from. The film gives no result of any run (the reader's bet is about them): data sizes show as question marks.
 *
 * 1 预训练练续写      the model's line goes on and on → a request card and the two things the program checks →
 *   the real answer of the base model to the template, marked wrong.
 * 2 聊天模板        the request 月 moves into a row; <问> <答> <完> drop in around it → a whole training couplet
 *   fills the 16 boxes → the name of the template.
 * 3 有监督微调      the same row: arrows to the next token → the loss marks only the answer boxes → every parameter
 *   may change → a couplet of the corpus gives its first character to the question slot.
 * 4 数据决定学到什么 three data sizes, each with two unread meters → parameters are not a knowledge base →
 *   what one study found about feeding new facts by fine-tuning.
 * 5 动手微调一次    the lab in miniature: the button, before/after columns, sizes, the two readings, an unseen
 *   character, the card.
 *
 * Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
const FG = "var(--foreground)"
const BAD = trace.error
const GOOD = trace.good

const chars = (s: string) => Array.from(s)
const SEQUENCE = [Q, chars(n.example)[0], A, ...chars(n.example), END]

/** For the tests. */
export const FILM_NUMBERS = { special: SPECIAL.length, seq: SEQ, length: SEQUENCE.length, sizes: DATA_SIZES, goal: GOAL_FOLLOW, example: n.example, baseAnswer: n.baseAnswer }

const W = 5.6
const LEFT = 50 - (SEQ * W) / 2

/** One box of the token row, at slot i (0…15). */
function Box({ i, y, text, o = 1, color = FG, fill = "none", stroke = "var(--border)", x }: { i: number; y: number; text: string; o?: number; color?: string; fill?: string; stroke?: string; x?: number }) {
  if (o <= 0.01) return null
  const at = x ?? LEFT + i * W
  const special = (SPECIAL as readonly string[]).includes(text)
  return (
    <>
      <Svg>
        <rect x={at + 0.2} y={y - 2.8} width={W - 0.4} height={5.6} rx={0.7} fill={fill} stroke={special ? trace.weights : stroke} strokeWidth={0.25} opacity={o} />
      </Svg>
      <T x={at + W / 2} y={y} size={special ? 2.4 : 3} color={special ? trace.weights : color} o={o}>
        {show(text)}
      </T>
    </>
  )
}

function ChapterOne({ t, b }: StageProps) {
  const base = chars(n.baseAnswer).map(show)
  const fade = 1 - enter(t, b.task - 0.3, 0.3)
  const on = chars("春风吹古道，落日照空城。明月出山上")
  const typed = Math.round(on.length * enter(t, b.go, 3.5))
  const task = span(t, b.task, b.nohelp - 0.2, 0.4, 0.3)
  const miss = enter(t, b.nohelp, 0.4)
  return (
    <>
      <T x={50} y={14} size={3} color={MUTED} o={enter(t, b.small - 0.8) * fade}>
        小模型练的是续写（示意）
      </T>
      <T x={50} y={25} size={3.8} o={fade}>
        {on.slice(0, typed).join("")}
        <span style={{ color: MUTED }}>▏</span>
      </T>
      <Term x={50} y={38} word="猜下一个 token" gloss="训练里只练过这一件事" o={enter(t, b.guess0) * (1 - enter(t, b.want - 0.2, 0.3))} />
      <T x={50} y={38} size={3.6} o={span(t, b.ask, b.task - 0.3)}>
        提一个要求 → 照着回答
      </T>
      {task > 0.01 && (
        <>
          <T x={50} y={18} size={4.4} weight={600} o={enter(t, b.couplet) * task} scale={lerp(0.9, 1, spring(t, b.couplet))}>
            写一联诗，开头是「月」
          </T>
          <T x={50} y={28} size={3} color={MUTED} o={enter(t, b.prog) * task}>
            对不对，程序来判
          </T>
          <T x={30} y={38} size={2.8} color={GOOD} o={enter(t, b.f1) * task}>
            ① 五个汉字，五个汉字。
          </T>
          <T x={72} y={38} size={3.2} color={GOOD} o={enter(t, b.f2) * task}>
            ② 开头是「月」
          </T>
        </>
      )}
      {miss > 0.01 && (
        <>
          <T x={50} y={17} size={2.8} color={MUTED} o={miss}>
            还没微调，就给它「月」字的要求（真实输出）
          </T>
          <T x={50} y={29} size={3.6} o={enter(t, b.never) * miss}>
            {base.join("")}
          </T>
          <T x={50} y={40} size={3.6} weight={600} color={BAD} o={enter(t, b.lost) * miss}>
            ✗ 格式不对，开头也不对
          </T>
        </>
      )}
    </>
  )
}

function ChapterTwo({ t, b, still }: StageProps) {
  const move = still ? (t >= b.add ? 1 : 0) : easeInOut(enter(t, b.add - 0.4, 0.7))
  const full = enter(t, b.one, 0.4)
  const reveal = (i: number) => (i === 3 ? b.one : i < 15 ? b.s2 + (i - 4) * 0.08 : b.s3)
  return (
    <>
      <T x={50} y={13} size={3.6} o={span(t, b.where - 0.8, b.add - 0.3)}>
        哪里是要求，哪里该回答？
      </T>
      <Box i={1} y={lerp(25, 30, move)} x={lerp(50 - W / 2, LEFT + W, move)} text="月" o={enter(t, b.where - 0.4)} />
      {(
        [
          [0, Q, b.q, "问"],
          [2, A, b.a, "答"],
          [15, END, b.e, "完"],
        ] as const
      ).map(([i, ch, at]) => (
        <Box key={i} i={i} y={lerp(22, 30, spring(t, at))} text={ch} o={enter(t, at, 0.25)} />
      ))}
      <T x={50} y={13} size={3} color={trace.weights} o={span(t, b.add, b.one - 0.2)}>
        词表里新加 {SPECIAL.length} 个特殊 token
      </T>
      {SEQUENCE.slice(3, 15).map((c, i) => (
        <Box key={i} i={i + 3} y={30} text={c} o={enter(t, reveal(i + 3), 0.25) * full} />
      ))}
      <T x={LEFT + W * 1.5} y={37.5} size={2.6} color={MUTED} o={enter(t, b.s1)}>
        题目字
      </T>
      <T x={LEFT + W * 9} y={37.5} size={2.6} color={MUTED} o={enter(t, b.s2)}>
        回答：10 个汉字和 2 个标点
      </T>
      <T x={50} y={17} size={2.8} color={MUTED} o={enter(t, b.one)}>
        一条训练数据：共 {SEQ} 个 token
      </T>
      <Term x={50} y={45} word="聊天模板" gloss="拼完仍然是一串 token" o={enter(t, b.term)} scale={lerp(0.9, 1, spring(t, b.term))} />
    </>
  )
}

function ChapterThree({ t, b, still }: StageProps) {
  const rowY = 24
  const counted = enter(t, b.only2, 0.4)
  const fromCorpus = span(t, b.corpus - 0.2, b.data + 1, 0.4, 0.3)
  const fly = still ? (t >= b.first ? 1 : 0) : easeInOut(enter(t, b.first, 0.8))
  const line = chars(n.example)
  return (
    <>
      {SEQUENCE.map((c, i) => (
        <Box key={i} i={i} y={rowY} text={c} o={i === 1 && t >= b.first ? fly : 1} fill={i >= 3 && counted > 0.5 ? "var(--muted)" : "none"} stroke={i >= 3 && counted > 0.5 ? GOOD : "var(--border)"} />
      ))}
      <Term x={50} y={12} word="有监督微调" gloss="用示范的问答接着训练" o={span(t, b.term2 - 0.4, b.corpus - 0.4)} />
      {t >= b.guess && t < b.corpus && (
        <>
          <Svg>
            {Array.from({ length: SEQ - 1 }, (_, i) => (
              <path key={i} d={`M${LEFT + i * W + W / 2} ${rowY + 3.4}q${W / 2} 4 ${W} 0`} fill="none" stroke={i >= 2 && counted > 0.5 ? GOOD : MUTED} strokeWidth={0.3} opacity={enter(t, b.guess + i * 0.05, 0.3) * (i < 2 ? 1 - 0.75 * counted : 1)} />
            ))}
          </Svg>
          <T x={50} y={33.5} size={2.8} color={MUTED} o={enter(t, b.guess + 0.4)}>
            每个位置猜下一个 token
          </T>
        </>
      )}
      <T x={50} y={40} size={3.2} o={span(t, b.lossW, b.all - 0.2)}>
        损失还是同一种：−ln（给正确 token 的概率）
      </T>
      {t >= b.all && t < b.only && (
        <>
          <Svg>
            {Array.from({ length: 120 }, (_, i) => (
              <rect key={i} x={30 + (i % 24) * 1.7} y={38 + Math.floor(i / 24) * 1.7} width={1.5} height={1.5} fill={trace.weights} opacity={(0.15 + 0.6 * (((i * 73 + 29) % 101) / 101)) * enter(t, b.all)} />
            ))}
          </Svg>
          <T x={50} y={50} size={2.8} o={enter(t, b.allp)}>
            这一次，原有的参数全都可以改
          </T>
        </>
      )}
      <T x={50} y={40} size={3.2} color={GOOD} o={span(t, b.only2, b.corpus - 0.3)}>
        绿框这 {SEQ - 3} 个计入损失
      </T>
      <T x={LEFT + W} y={32} size={2.6} color={MUTED} o={span(t, b.skip, b.corpus - 0.3)}>
        不用猜
      </T>
      {fromCorpus > 0.01 && (
        <>
          <T x={50} y={50} size={2.6} color={MUTED} o={fromCorpus}>
            语料里的一联
          </T>
          <T x={50} y={44} size={3.6} o={fromCorpus}>
            <span style={{ color: trace.data, fontWeight: 600 }}>{line[0]}</span>
            {line.slice(1).join("")}
          </T>
          <T x={lerp(50 - 3.6 * 5.5, LEFT + W * 1.5, fly)} y={lerp(44, rowY, fly)} size={3.6} weight={600} color={trace.data} o={span(t, b.first, b.first + 1.2, 0.1, 0.3)}>
            {line[0]}
          </T>
          <T x={LEFT + W * 1.5} y={32} size={2.6} color={trace.data} o={enter(t, b.first + 0.6) * fromCorpus}>
            题目
          </T>
        </>
      )}
    </>
  )
}

function ChapterFour({ t, b }: StageProps) {
  const sizes = span(t, b.data, b.not - 0.2, 0.4, 0.3)
  const kb = span(t, b.not, b.fact - 0.2, 0.4, 0.3)
  const fact = span(t, b.fact, b.lab - 0.1, 0.4, 0.3)
  return (
    <>
      {sizes > 0.01 && (
        <>
          {[...DATA_SIZES].map((d, i) => (
            <T key={d} x={22 + i * 28} y={17} size={4} weight={600} o={enter(t, b.many + i * 0.25) * sizes}>
              {d} 联
            </T>
          ))}
          {[...DATA_SIZES].map((d, i) => (
            <T key={d} x={22 + i * 28} y={29} size={3} o={enter(t, b.rate) * sizes}>
              听话率 ？
            </T>
          ))}
          {[...DATA_SIZES].map((d, i) => (
            <T key={d} x={22 + i * 28} y={37} size={3} color={trace.fourth} o={enter(t, b.copy) * sizes}>
              照抄 ？
            </T>
          ))}
          <T x={50} y={47} size={2.8} color={MUTED} o={enter(t, b.copy + 0.4) * sizes}>
            照抄：回答和本次微调的某一联一字不差
          </T>
        </>
      )}
      {kb > 0.01 && (
        <>
          <T x={28} y={22} size={3.6} o={enter(t, b.change) * kb}>
            微调改的是参数
          </T>
          <Svg>
            {Array.from({ length: 60 }, (_, i) => (
              <rect key={i} x={19 + (i % 10) * 1.8} y={27 + Math.floor(i / 10) * 1.8} width={1.6} height={1.6} fill={trace.weights} opacity={(0.15 + 0.7 * (((i * 37 + 11) % 61) / 61)) * enter(t, b.change) * kb} />
            ))}
            <g opacity={enter(t, b.kb) * kb}>
              {[0, 1, 2, 3].map((i) => (
                <rect key={i} x={62} y={27 + i * 3} width={20} height={2.6} fill="none" stroke={MUTED} strokeWidth={0.25} />
              ))}
              <path d="M60 25L84 41M84 25L60 41" stroke={BAD} strokeWidth={0.6} fill="none" />
            </g>
          </Svg>
          <T x={72} y={22} size={3.6} color={MUTED} o={enter(t, b.kb) * kb}>
            不是装一个知识库
          </T>
        </>
      )}
      {fact > 0.01 && (
        <>
          <T x={50} y={17} size={2.8} color={MUTED} o={enter(t, b.study) * fact}>
            有研究发现：用微调灌新知识
          </T>
          <T x={34} y={31} size={4} weight={600} o={enter(t, b.slow) * fact}>
            学得慢
          </T>
          <T x={66} y={31} size={4} weight={600} color={BAD} o={enter(t, b.make) * fact}>
            胡编增多
          </T>
          <T x={50} y={43} size={2.6} color={MUTED} o={enter(t, b.make + 0.3) * fact}>
            Gekhman 等，2024
          </T>
        </>
      )}
    </>
  )
}

function ChapterFive({ t, b }: StageProps) {
  const goal = enter(t, b.goal, 0.4)
  return (
    <>
      <T x={50} y={11} size={3} o={enter(t, b.bet) * (1 - goal)}>
        先押一个，再动手
      </T>
      <Svg>
        <g opacity={1 - goal}>
          <rect x={39} y={15} width={22} height={6} rx={1} fill={FG} opacity={enter(t, b.btn) * spring(t, b.btn)} />
          <rect x={14} y={24} width={34} height={14} rx={1} fill="none" stroke="var(--border)" strokeWidth={0.3} opacity={enter(t, b.cols)} />
          <rect x={52} y={24} width={34} height={14} rx={1} fill="none" stroke="var(--border)" strokeWidth={0.3} opacity={enter(t, b.cols + 0.2)} />
        </g>
      </Svg>
      <T x={50} y={18} size={3} color="var(--background)" o={enter(t, b.btn) * (1 - goal)}>
        开始微调
      </T>
      <T x={31} y={31} size={3} o={enter(t, b.cols) * (1 - goal)}>
        微调前
      </T>
      <T x={69} y={31} size={3} o={enter(t, b.cols + 0.2) * (1 - goal)}>
        微调后
      </T>
      <T x={50} y={43} size={3} o={enter(t, b.three) * (1 - goal)}>
        {DATA_SIZES.join(" 联 / ")} 联
      </T>
      <T x={50} y={49} size={2.8} color={MUTED} o={enter(t, b.watch) * (1 - enter(t, b.unseen - 0.3, 0.3))}>
        盯住：听话率、照抄本次微调数据
      </T>
      <T x={50} y={49} size={2.8} color={trace.data} o={enter(t, b.unseen) * (1 - goal)}>
        没当过开头的题目字，它还听话吗？
      </T>
      {goal > 0.01 && (
        <>
          <T x={50} y={24} size={5} weight={600} color={GOOD} o={enter(t, b.eighty)} scale={lerp(0.9, 1, spring(t, b.eighty))}>
            听话率 ≥ {Math.round(GOAL_FOLLOW * 100)}%
          </T>
          <T x={50} y={37} size={3.6} o={enter(t, b.save)}>
            → 存为我的模型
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
      {t < b.tmpl && <ChapterOne {...props} />}
      {t >= b.tmpl && t < b.sft && <ChapterTwo {...props} />}
      {t >= b.sft && t < b.data && <ChapterThree {...props} />}
      {t >= b.data && t < b.lab && <ChapterFour {...props} />}
      {t >= b.lab && <ChapterFive {...props} />}
    </>
  )
}

export const film: LessonFilmDef = {
  title: "指令微调",
  audio,
  timing,
  poster: timing.beats.term + 0.6,
  Stage,
  chapters: CHAPTERS,
}

export default function SftFilm() {
  return <LessonFilm film={film} />
}
