import { MY_MODEL_STAGES } from "@/lab/MyModel"
import { LESSONS as ALL_LESSONS, OPTIONAL_STAGE, STAGES as ALL_STAGES, type Chapter, type LessonRef, type Stage } from "@/curriculum/curriculum"

/*
 * The course map of start/map, read from the catalogue (src/curriculum/curriculum.ts): stages, chapters, lessons,
 * minutes and levels are never typed here. What this file adds is the one thing the catalogue does not hold: which
 * earlier chapters each chapter uses (USES), with one line on why it sits where it does. That part is this lesson's
 * reading of docs/OUTLINE.md, not computed, so the experiment marks it 示意; docs/facts/start/map.md gives the reason
 * for every edge. The experiment, the text and the film all take their numbers from here; map.test.tsx checks them,
 * and checks the rule the lesson teaches: every chapter a chapter uses comes before it.
 */

/** The course proper, without the optional stage after it: what the map shows and counts. */
export const STAGES = ALL_STAGES.filter((s) => s.id !== OPTIONAL_STAGE)
export const LESSONS = ALL_LESSONS.filter((l) => l.stage.id !== OPTIONAL_STAGE)

/** The two stages that are not numbered: the prologue and the maths that can be skipped. */
export const PROLOGUE = "prologue"
export const PREREQ = "prereq"

export interface MapChapter {
  chapter: Chapter
  stage: Stage
  /** Position among all chapters, from 0. */
  order: number
  /** "1.1", "7.3" as docs/OUTLINE.md numbers them; "" for the prologue and the maths. */
  number: string
  lessons: LessonRef[]
}

/** Every chapter in course order. */
export const MAP: MapChapter[] = (() => {
  const out: MapChapter[] = []
  let main = 0
  for (const stage of STAGES) {
    const numbered = stage.id !== PROLOGUE && stage.id !== PREREQ
    if (numbered) main++
    stage.chapters.forEach((chapter, ci) => {
      out.push({
        chapter,
        stage,
        order: out.length,
        number: numbered ? `${main}.${ci + 1}` : "",
        lessons: LESSONS.filter((l) => l.chapter.id === chapter.id),
      })
    })
  }
  return out
})()

const BY_ID = new Map(MAP.map((c) => [c.chapter.id, c]))

export function mapChapter(id: string): MapChapter {
  const c = BY_ID.get(id)
  if (!c) throw new Error(`no chapter "${id}" in the curriculum`)
  return c
}

/** The numbered stages: 一 · 机器怎么学 … 八 · 前沿. */
export const MAIN_STAGES = STAGES.filter((s) => s.id !== PROLOGUE && s.id !== PREREQ)

/** A stage's title without the bracketed note: 「八 · 前沿（持续更新）」 → 「八 · 前沿」. */
export const stageName = (s: Stage) => s.title.replace(/（[^）]*）$/, "")

/** The numeral a numbered stage is called by: 「一」…「八」; the prologue and the maths by their short names. */
export function stageMark(s: Stage): string {
  if (s.id === PROLOGUE) return "序章"
  if (s.id === PREREQ) return "数学"
  return s.title.split(" · ")[0]
}

export const SHAPE = {
  lessons: LESSONS.length,
  chapters: MAP.length,
  /** Numbered stages, without the prologue and the maths. */
  stages: MAIN_STAGES.length,
  mathLessons: mapChapter("math").lessons.length,
  /** How many lessons the catalogue gives 10 minutes. */
  tenMinutes: LESSONS.filter((l) => l.lesson.minutes === 10).length,
  minutes: LESSONS.reduce((s, l) => s + l.lesson.minutes, 0),
}

export interface Uses {
  /** The earlier chapters this one builds on directly. */
  uses: string[]
  /** Why it sits where it does, in one line. */
  why: string
}

/**
 * Which earlier chapters each chapter builds on, and why it is where it is. Edges are the direct ones only; the
 * experiment can follow them back. docs/facts/start/map.md gives each edge's reason in docs/OUTLINE.md.
 */
export const USES: Record<string, Uses> = {
  start: { uses: [], why: "先玩一个只会接下一个字的小模型，再看这张地图。" },
  math: { uses: [], why: "可以跳过：这里是后面要用的数学，缺哪块补哪块。" },
  fit: { uses: ["math"], why: "正课从这里起：带旋钮的函数、衡量错误的损失、拧旋钮的梯度下降。梯度下降要用到导数。" },
  generalize: { uses: ["fit", "math"], why: "输出从数字换成类别，要用到概率和对数；还要分清背下来和学会了。" },
  classic: { uses: ["generalize"], why: "神经网络之外的几类方法；好不好，照样用上一章的办法来量。" },
  neurons: { uses: ["fit", "generalize", "math"], why: "神经元先做点积；网络是更大的带旋钮的函数，能分开一条直线分不开的数据。" },
  training: { uses: ["neurons", "fit", "math"], why: "训练网络照样用梯度下降；反向传播用链式法则，算出每个旋钮的梯度。" },
  representations: { uses: ["training", "neurons"], why: "训练好的网络里，那些数在表示什么：词向量、卷积、循环网络，最后引出注意力。" },
  tokens: { uses: ["representations"], why: "文字进模型之前先变成数字：切成 token，每个 token 对应向量表里的一行。" },
  attention: { uses: ["tokens", "representations", "generalize", "math"], why: "每个位置给看得到的位置打分（用点积），softmax 把分数变成权重，再按权重合并信息。" },
  transformer: { uses: ["attention", "training", "neurons"], why: "注意力加上小网络，再用残差和归一化一层层叠起来，就是 Transformer。" },
  pretraining: { uses: ["transformer", "generalize", "training"], why: "先在大量文字上训练模型。这门课的小 GPT 学的是接下一个 token，损失是交叉熵，照样用梯度下降。" },
  inference: { uses: ["pretraining", "math"], why: "课里的模型怎么生成：每一步先算出下一个 token 的概率，再挑一个接上去。" },
  rl: { uses: ["fit", "math"], why: "没有标准答案、只有奖励时怎么学。排在后训练前面，因为后训练里的 RLHF 这类做法要用到它。" },
  "post-training": { uses: ["pretraining", "rl", "inference"], why: "一种做法：先用示范做指令微调，再按人的偏好，用强化学习接着训练，让回答更像人想要的助手。" },
  diffusion: { uses: ["training", "representations", "transformer"], why: "从一团噪声一步步去噪出图；例如这章的潜空间扩散，文字那一路的编码器用到了 Transformer。" },
  multimodal: { uses: ["transformer", "pretraining", "representations"], why: "把图像切成小块，当 token 交给 Transformer；再把图像和语音接进语言模型。" },
  interpretability: { uses: ["transformer", "pretraining"], why: "打开训练好的 Transformer，看里面存了什么、一个回答是怎么一步步算出来的。" },
  evals: { uses: ["inference", "math"], why: "量模型好不好：分数本身有误差，要用抽样与估计来算有多大。" },
  context: { uses: ["inference", "post-training", "attention"], why: "历史消息要进入这一次的上下文，模型这次才看得到：放什么、放多少；输入变长通常更费算力，视注意力实现而定。" },
  retrieval: { uses: ["context", "representations", "math"], why: "按意思找东西：把文字变成向量，按相近程度找出来，再放进上下文。" },
  agent: { uses: ["context", "inference", "post-training"], why: "这里的 Agent 是一套让模型在循环里选择工具的程序：程序调用模型，执行它要的工具，把结果放回去，再调用。" },
  "agent-systems": { uses: ["agent", "evals"], why: "几个 Agent 分工、会用电脑、长时间自己跑，以及怎么评它们、它们怎么出事。" },
  ship: { uses: ["agent", "evals", "post-training"], why: "上线前要算清的几笔账：提示注入、成本和延迟、AI 安全，以及怎么审 AI 的产出。" },
  frontier: { uses: ["transformer", "post-training", "multimodal", "agent-systems", "evals"], why: "还在变的方向：注意力之外的架构、边用边学、AI 做科研、具身智能、AGI。每节标着日期。" },
}

export const usesOf = (id: string): Uses => {
  const u = USES[id]
  if (!u) throw new Error(`USES has no entry for chapter "${id}"`)
  return u
}

const UPSTREAM = new Map<string, string[]>()

/** The chapters `id` builds on: directly, or (`all`) following every edge back. In course order. */
export function upstream(id: string, all: boolean): string[] {
  const key = `${id}:${all}`
  const hit = UPSTREAM.get(key)
  if (hit) return hit
  const out = walkBack(id, all)
  UPSTREAM.set(key, out)
  return out
}

function walkBack(id: string, all: boolean): string[] {
  const seen = new Set<string>()
  const walk = (c: string) => {
    for (const u of usesOf(c).uses) {
      if (seen.has(u)) continue
      seen.add(u)
      if (all) walk(u)
    }
  }
  walk(id)
  return [...seen].sort((a, b) => mapChapter(a).order - mapChapter(b).order)
}

/** The chapters that build on `id` directly. */
export const downstream = (id: string) => MAP.filter((c) => usesOf(c.chapter.id).uses.includes(id)).map((c) => c.chapter.id)

/** The earliest chapter reached by following `id` back, or null when it uses nothing. */
export function farthest(id: string): MapChapter | null {
  const up = upstream(id, true)
  return up.length ? mapChapter(up[0]) : null
}

/** What a set of chapters holds, as the experiment reads it out. */
export function chapterStats(ids: string[], isWritten: (key: string) => boolean) {
  const lessons = ids.flatMap((id) => mapChapter(id).lessons)
  return {
    chapters: ids.length,
    lessons: lessons.length,
    written: lessons.filter((l) => isWritten(l.key)).length,
    minutes: lessons.reduce((s, l) => s + l.lesson.minutes, 0),
    stages: [...new Set(ids.map((id) => mapChapter(id).stage.id))],
  }
}

/** 「我的模型」's six stops, each where it is saved: its lesson and chapter on the map. */
export const MY_MODEL_ON_MAP = MY_MODEL_STAGES.map((s, i) => {
  const ref = LESSONS.find((l) => l.key === s.lesson)
  if (!ref) throw new Error(`我的模型 stop "${s.id}" is saved in ${s.lesson}, which is not in the curriculum`)
  return { ...s, n: i + 1, ref, chapter: mapChapter(ref.chapter.id) }
})

/** The stages the six stops sit in, in order, without repeats. */
export const MY_MODEL_STAGE_IDS = [...new Set(MY_MODEL_ON_MAP.map((s) => s.chapter.stage.id))]

/** Pairs of neighbouring lessons where the catalogue's level goes down: 「进阶」 then 「基础」, say. */
const LEVEL_RANK = { 入门: 0, 基础: 1, 进阶: 2 } as const
export const LEVEL_DROPS = LESSONS.slice(1)
  .map((l, i) => ({ before: LESSONS[i], after: l }))
  .filter(({ before, after }) => LEVEL_RANK[after.lesson.level] < LEVEL_RANK[before.lesson.level])

/** The chapter the experiment opens on, and the one the prediction asks about. */
export const START_CHAPTER = "attention"
export const PREDICT_CHAPTER = "agent"

/** Hours, to one decimal place, from minutes: 1 210 → 「20.2」. */
export const hours = (min: number) => (Math.round((min / 60) * 10) / 10).toFixed(1).replace(/\.0$/, "")

/** A chapter named for a reader: 「第七阶段的「Agent 的解剖」」, or just 「数学补给」 where the stage and chapter share a name. */
export const chapterRef = (c: MapChapter) => (stageName(c.stage).endsWith(c.chapter.title) ? `「${c.chapter.title}」` : `${stageName(c.stage)}的「${c.chapter.title}」`)
