import { trace } from "@/lab/colors"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, T, Term, chaptersOf, easeInOut, enter, lerp, type LessonFilmDef, type StageProps } from "../../kit"
import { Box, FG, Line, MUTED, Part, SUNK, fade } from "../../transformer/chapter-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

const CHAPTERS = chaptersOf(script, timing)

/*
 * 持续学习与记忆, five chapters. All pictures are drawings of the ideas; none shows the experiment's answer
 * (how much A loses, how much replay brings back).
 * 1 训完就定住: a block of weights with a lock; a chat window beside it; a new chat, the block unchanged.
 *   → the block stays: chapter 2.
 * 2 接着训会忘: the same block; batches of new data push it; the old task's mark fades.
 * 3 几种补救: old data mixed into a batch; some weights pinned; an outside notebook.
 * 4 合并与编辑: weights added; one fact edited, a related one not.
 * 5 往下: the two tasks on the plane, outlines only.
 */

const DATA = trace.data
const ATT = trace.good

/** a 6×4 block of weights; `tint(i)` says which are coloured */
function Weights({ x, y, o, tint }: { x: number; y: number; o: number; tint: (i: number) => string }) {
  return (
    <>
      {Array.from({ length: 24 }, (_, i) => (
        <Box key={i} x={x + ((i % 6) - 2.5) * 3.6} y={y + (Math.floor(i / 6) - 1.5) * 3.6} w={3.1} h={3.1} rx={0.3} o={o} stroke={MUTED} fill={tint(i)} />
      ))}
    </>
  )
}

function One({ t, b }: StageProps) {
  if (t > b.teach + 0.6) return null
  const out = fade(t, b.teach)
  const second = enter(t, b.new, 0.4)
  return (
    <>
      <Weights x={28} y={29} o={enter(t, 0.3, 0.4) * out} tint={(i) => ((i * 5) % 7 < 3 ? DATA : SUNK)} />
      <T x={28} y={42} size={2.8} weight={600} o={enter(t, b.fix, 0.3) * out}>
        参数：训完就定住
      </T>
      <Part x={72} y={20} w={32} h={7} label="你：我叫小林" color={ATT} o={enter(t, b.chat, 0.3) * fade(t, b.new - 0.3) * out} />
      <Part x={72} y={29} w={32} h={7} label="模型：好的，小林" color={MUTED} o={enter(t, b.here - 0.4, 0.3) * fade(t, b.new - 0.3) * out} />
      <T x={72} y={39} size={2.8} o={enter(t, b.here, 0.3) * fade(t, b.new - 0.3) * out}>
        这次靠上下文记住
      </T>
      <Part x={72} y={24} w={32} h={7} label="新对话：我叫什么？" color={ATT} o={second * out} />
      <T x={72} y={36} size={2.8} weight={600} o={enter(t, b.nothing, 0.3) * out}>
        参数里没有多记下什么
      </T>
    </>
  )
}

function Two({ t, b }: StageProps) {
  if (t < b.teach - 0.1 || t > b.replay + 0.6) return null
  const out = fade(t, b.replay)
  const wash = easeInOut((t - b.move + 0.2) / 2)
  return (
    <>
      <Weights x={50} y={30} o={enter(t, b.teach, 0.4) * out} tint={(i) => ((i * 5) % 7 < 3 ? (((i * 3) % 8) / 8 < wash ? ATT : DATA) : SUNK)} />
      <Part x={15} y={30} w={18} h={9} label="新数据" color={ATT} o={enter(t, b.more, 0.3) * out} />
      <Line d="M25 30H37" p={enter(t, b.more, 0.6)} o={out} color={ATT} sw={0.6} />
      <Part x={85} y={30} w={18} h={9} label="旧任务" color={DATA} o={enter(t, b.same, 0.3) * out * (1 - 0.6 * wash)} />
      <Line d="M75 30H63" p={enter(t, b.same, 0.6)} o={out * (1 - wash)} color={DATA} sw={0.6} dash="1 1" />
      <T x={50} y={14} size={3} o={enter(t, b.same, 0.3) * out}>
        同一套参数
      </T>
      <T x={50} y={45} size={2.8} o={enter(t, b.only, 0.3) * fade(t, b.forget - 0.3) * out}>
        这一批只算新任务的错误
      </T>
      <Term x={50} y={45} word="灾难性遗忘" gloss="学了新的，旧的一下子丢掉" o={enter(t, b.forget, 0.3) * out} size={3.8} />
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.replay - 0.1 || t > b.merge + 0.6) return null
  const out = fade(t, b.merge)
  const replay = fade(t, b.slow - 0.4)
  const pin = enter(t, b.slow - 0.4, 0.4) * fade(t, b.outside - 0.4)
  const ext = enter(t, b.outside - 0.4, 0.4)
  return (
    <>
      {Array.from({ length: 16 }, (_, i) => {
        const isOld = i % 4 === 1
        return <Box key={i} x={14 + i * 4.8} y={24} w={3.8} h={6} o={enter(t, b.replay + i * 0.04, 0.3) * replay * out * (isOld ? enter(t, b.mix, 0.3) : 1)} fill={isOld ? DATA : ATT} stroke="none" />
      })}
      <T x={50} y={15} size={3} weight={600} o={enter(t, b.mix, 0.3) * replay * out}>
        一批里混进几个旧的
      </T>
      <T x={50} y={35} size={2.8} o={enter(t, b.keep, 0.3) * replay * out}>
        旧数据得留得住
      </T>
      <T x={50} y={41} size={2.8} o={enter(t, b.less, 0.3) * replay * out}>
        旧的占得多，新的就练得少
      </T>
      <T x={50} y={48} size={2.6} color={MUTED} o={enter(t, b.big, 0.3) * replay * out}>
        数据太大或不便保存，就混不了
      </T>
      <Weights x={50} y={28} o={pin * out} tint={(i) => (i % 5 === 0 ? DATA : SUNK)} />
      <T x={50} y={43} size={3} weight={600} o={enter(t, b.slow, 0.3) * pin * out}>
        对旧任务要紧的参数（蓝）动得慢
      </T>
      <Part x={28} y={28} w={22} h={10} label="参数不动" color={MUTED} o={ext * out} fill={SUNK} />
      <Line d="M40 28H60" p={enter(t, b.outside, 0.5)} o={out * ext} color={FG} />
      <Part x={72} y={28} w={22} h={14} label="外面的笔记" color={ATT} o={ext * out} />
      <T x={50} y={44} size={2.8} o={enter(t, b.outside, 0.3) * out * ext}>
        用到时查出来，放进上下文
      </T>
    </>
  )
}

function Four({ t, b }: StageProps) {
  if (t < b.merge - 0.1 || t > b.recap + 0.6) return null
  const out = fade(t, b.recap)
  const join = easeInOut((t - b.one + 0.3) / 0.9)
  const merge = fade(t, b.editw - 0.4)
  const edit = enter(t, b.editw - 0.4, 0.4)
  return (
    <>
      <Part x={lerp(20, 50, join)} y={28} w={18} h={10} label={join > 0.9 ? "合起来" : "本事甲"} color={DATA} o={enter(t, b.merge, 0.3) * merge * out} />
      <Part x={lerp(80, 50, join)} y={28} w={18} h={10} label="本事乙" color={ATT} o={enter(t, b.merge + 0.2, 0.3) * merge * out * (join > 0.9 ? 0 : 1)} />
      <T x={50} y={28} size={4} o={enter(t, b.add, 0.3) * merge * out * (1 - join)}>
        +
      </T>
      <T x={50} y={42} size={2.8} o={enter(t, b.add, 0.3) * merge * out}>
        同一模型分别微调，按比例加减
      </T>
      <Term x={50} y={13} word="模型编辑" gloss="只想改一条事实" o={enter(t, b.editw, 0.3) * out} size={3.8} />
      <Part x={30} y={30} w={30} h={8} label="原话：改对了" color={ATT} o={enter(t, b.editw + 0.3, 0.3) * out} />
      <Part x={70} y={30} w={30} h={8} label="相关推论：还是旧的" color={trace.error} o={enter(t, b.quote - 0.2, 0.3) * out} />
      <Line d="M45 30H55" p={enter(t, b.quote, 0.5)} o={out * edit} dash="1 1" />
      <T x={50} y={43} size={2.8} color={MUTED} o={enter(t, b.right, 0.3) * fade(t, b.hard - 0.4) * out}>
        Cohen 等 2023 的测试
      </T>
      <T x={50} y={46} size={3.4} weight={600} o={enter(t, b.hard - 0.2, 0.3) * out}>
        边用边学又不忘旧的：还是难题
      </T>
    </>
  )
}

function Five({ t, b }: StageProps) {
  if (t < b.recap - 0.1) return null
  return (
    <>
      <Box x={32} y={30} w={30} h={30} o={enter(t, b.recap, 0.4)} stroke={MUTED} />
      <Box x={68} y={30} w={30} h={30} o={enter(t, b.recap, 0.4)} stroke={MUTED} />
      <Line d="M32 20A10 10 0 1 1 31.9 20" p={enter(t, b.a, 0.8)} color={DATA} sw={0.8} />
      <Line d="M53 30Q60.5 20 68 30T83 30" p={enter(t, b.b, 0.8)} color={ATT} sw={0.8} />
      <T x={32} y={50} size={3} o={enter(t, b.a, 0.3)}>
        甲：圆圈里
      </T>
      <T x={68} y={50} size={3} o={enter(t, b.b, 0.3)}>
        乙：波浪线上方
      </T>
      <T x={50} y={11} size={2.8} o={enter(t, b.sep, 0.3) * fade(t, b.left - 0.3)}>
        一个点都不重叠
      </T>
      <T x={32} y={11} size={3.2} weight={600} color={DATA} o={enter(t, b.left, 0.3) * fade(t, b.save - 0.3)}>
        盯住这半边
      </T>
      <T x={50} y={11} size={3.2} weight={600} o={enter(t, b.save, 0.3)}>
        混旧数据，看能救回多少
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

export const film: LessonFilmDef = { title: "持续学习与记忆", audio, timing, poster: timing.beats.forget + 1, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
