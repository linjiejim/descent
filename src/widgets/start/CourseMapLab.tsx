import * as React from "react"
import { ArrowRight, Check, Circle, Sprout } from "lucide-react"
import { Link } from "react-router"
import { useLocalePath, useOptionalCourse } from "jim-learn/kit"
import { catVar, cn } from "jim-learn/kit/lib"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, Source, SwitchField, trace, useMyModel } from "@/lab"
import { lessonPath, STAGES, type Level, type LessonRef } from "@/curriculum/curriculum"
import { MAP, MY_MODEL_ON_MAP, START_CHAPTER, chapterRef, chapterStats, downstream, farthest, mapChapter, stageName, upstream, usesOf, type MapChapter } from "./map"

/*
 * 「点一章，看它用到前面哪几章」: the whole course as a map, one row per stage, one button per chapter, one dot per
 * lesson, all read from the catalogue (map.ts). The reader picks a chapter; the chapters it builds on light up,
 * directly or (switch) all the way back. Whichever chapter is picked, everything lit sits before it: the rule the
 * course is ordered by. The dots say whether a lesson is written yet (the catalogue and the lesson files, live) or
 * its level; 「我的模型」's six stops are ringed, and the reader's own saved models are ticked.
 *
 * Numbers: the stages, chapters, lessons, minutes, levels and what is written are the catalogue's; which chapter
 * uses which is this lesson's reading of the outline, hand-made, so the experiment is marked 示意.
 */

export const LAB_TITLE = "点一章，看它用到前面哪几章"
export const ALL_BACK_LABEL = "顺着往回找"

export const USE_C = trace.data
const USE_FILL = catVar("blue", true)
export const MINE_C = trace.weights
export const LEVEL_C: Record<Level, string> = { 入门: trace.good, 基础: trace.second, 进阶: trace.loss }

type DotMode = "written" | "level"
const DOT_MODES: { value: DotMode; label: string }[] = [
  { value: "written", label: "写好没有" },
  { value: "level", label: "难度" },
]

const MINE_BY_KEY = new Map(MY_MODEL_ON_MAP.map((s) => [s.ref.key, s]))

export type ChapterState = "picked" | "direct" | "back" | "before" | "after"

/** How a chapter is drawn when `picked` is picked. Exported for the tests. */
export function stateOf(id: string, picked: string, allBack: boolean): ChapterState {
  if (id === picked) return "picked"
  if (usesOf(picked).uses.includes(id)) return "direct"
  if (allBack && upstream(picked, true).includes(id)) return "back"
  return mapChapter(id).order < mapChapter(picked).order ? "before" : "after"
}

/** The sentence under the map. Exported for the tests. */
export function note(picked: string, allBack: boolean): string {
  const c = mapChapter(picked)
  const name = `「${c.chapter.title}」`
  const direct = upstream(picked, false)
  const down = downstream(picked).length
  const later = down ? `后面有 ${down} 章直接用到它。` : "后面没有哪一章直接用到它。"
  if (!direct.length) return `${name}不用到别的章。${later}`
  const list = direct.map((id) => `「${mapChapter(id).chapter.title}」`).join("")
  if (!allBack) return `${name}直接用到 ${direct.length} 章：${list}，都排在它前面。${later}`
  const all = upstream(picked, true)
  const far = farthest(picked)!
  return `顺着往回找，${name}一共连到 ${all.length} 章，最早到${chapterRef(far)}，全都排在它前面。${later}`
}

function Dots({ lessons, mode, isWritten, saved }: { lessons: LessonRef[]; mode: DotMode; isWritten: (k: string) => boolean; saved: Set<string> }) {
  return (
    <svg width={lessons.length * 11 + 2} height={14} className="block shrink-0 overflow-visible" aria-hidden>
      {lessons.map((l, i) => {
        const x = 7 + i * 11
        const mine = MINE_BY_KEY.get(l.key)
        const written = isWritten(l.key)
        const color = mode === "level" ? LEVEL_C[l.lesson.level] : "currentColor"
        const filled = mode === "level" || written
        return (
          <g key={l.key}>
            {mine && <circle cx={x} cy={7} r={6} fill="none" stroke={MINE_C} strokeWidth={1.5} strokeDasharray={saved.has(mine.id) ? undefined : "2 2"} />}
            <circle cx={x} cy={7} r={3.25} fill={filled ? color : "none"} stroke={color} strokeWidth={1.25} />
          </g>
        )
      })}
    </svg>
  )
}

const ChapterButton = React.memo(function ChapterButton({ c, state, mode, isWritten, saved, onPick }: { c: MapChapter; state: ChapterState; mode: DotMode; isWritten: (k: string) => boolean; saved: Set<string>; onPick: (id: string) => void }) {
  const written = c.lessons.filter((l) => isWritten(l.key)).length
  const role = { picked: "选中的这一章", direct: "直接用到", back: "往回找连到", before: "排在前面", after: "排在后面" }[state]
  return (
    <button
      type="button"
      aria-pressed={state === "picked"}
      aria-label={`${c.number ? `${c.number} ` : ""}${c.chapter.title}：${role}；${c.lessons.length} 节，已写 ${written} 节`}
      onClick={() => onPick(c.chapter.id)}
      data-chapter={c.chapter.id}
      data-state={state}
      className={cn(
        "flex min-w-0 flex-col items-start gap-1 rounded-md border px-2 py-1.5 text-left text-small transition-colors duration-(--duration-fast) hover:bg-accent",
        state === "picked" && "border-foreground font-medium text-foreground",
        state === "before" && "text-muted-foreground",
        state === "after" && "text-faint-foreground",
        state === "back" && "border-dashed",
      )}
      style={state === "direct" ? { borderColor: USE_C, background: USE_FILL } : state === "back" ? { borderColor: USE_C } : undefined}
    >
      <span className="flex items-baseline gap-1.5">
        {c.number && <span className="tabular text-caption text-faint-foreground">{c.number}</span>}
        <span>{c.chapter.title}</span>
      </span>
      <Dots lessons={c.lessons} mode={mode} isWritten={isWritten} saved={saved} />
    </button>
  )
})

function Legend({ mode }: { mode: DotMode }) {
  const dot = (fill: boolean, color = "currentColor") => (
    <svg width={12} height={12} aria-hidden className="inline-block align-[-1px]">
      <circle cx={6} cy={6} r={3.25} fill={fill ? color : "none"} stroke={color} strokeWidth={1.25} />
    </svg>
  )
  return (
    <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-caption text-muted-foreground">
      {mode === "written" ? (
        <>
          <span>{dot(true)} 已写</span>
          <span>{dot(false)} 编写中</span>
        </>
      ) : (
        (Object.keys(LEVEL_C) as Level[]).map((lv) => (
          <span key={lv}>
            {dot(true, LEVEL_C[lv])} {lv}
          </span>
        ))
      )}
      <span>
        <svg width={14} height={14} aria-hidden className="inline-block align-[-2px]">
          <circle cx={7} cy={7} r={6} fill="none" stroke={MINE_C} strokeWidth={1.5} />
        </svg>{" "}
        「我的模型」存在这一节（虚线：还没存）
      </span>
      <span>
        <span className="inline-block h-3 w-4 rounded-sm border border-foreground align-[-1px]" /> 选中的这一章
      </span>
      <span>
        <span className="inline-block h-3 w-4 rounded-sm border align-[-1px]" style={{ borderColor: USE_C, background: USE_FILL }} /> 直接用到（蓝底）
      </span>
      <span>
        <span className="inline-block h-3 w-4 rounded-sm border border-dashed align-[-1px]" style={{ borderColor: USE_C }} /> 往回找连到（蓝色虚线框）
      </span>
    </p>
  )
}

function LessonLink({ l, isWritten }: { l: LessonRef; isWritten: (k: string) => boolean }) {
  const localePath = useLocalePath()
  const mine = MINE_BY_KEY.get(l.key)
  const written = isWritten(l.key)
  return (
    <li className="flex flex-wrap items-baseline gap-x-2">
      <Link to={localePath(lessonPath(l.key))} className="text-foreground underline decoration-input underline-offset-4 hover:decoration-foreground">
        {l.lesson.title}
      </Link>
      <span className="tabular text-caption text-muted-foreground">
        {l.lesson.level} · {l.lesson.minutes} 分钟 · {written ? "已写" : "编写中"}
      </span>
      {mine && (
        <span className="inline-flex items-center gap-1 text-caption" style={{ color: MINE_C }}>
          <Sprout aria-hidden className="size-3" />
          我的模型第 {mine.n} 站：{mine.title}
        </span>
      )}
    </li>
  )
}

function Detail({ picked, isWritten }: { picked: string; isWritten: (k: string) => boolean }) {
  const c = mapChapter(picked)
  const direct = upstream(picked, false)
  return (
    <div className="flex flex-col gap-2 text-small" data-detail={picked}>
      <p className="m-0 text-caption text-muted-foreground">
        {stageName(c.stage)}
        {c.number && <span className="tabular"> · {c.number}</span>}
      </p>
      <p className="m-0 text-body font-medium text-foreground">{c.chapter.title}</p>
      <p className="m-0 text-muted-foreground">为什么排在这里：{usesOf(picked).why}</p>
      {direct.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-caption text-muted-foreground">直接用到</span>
          {direct.map((id) => (
            <span key={id} className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-caption" style={{ borderColor: USE_C, background: USE_FILL }}>
              {mapChapter(id).number && <span className="tabular text-faint-foreground">{mapChapter(id).number}</span>}
              {mapChapter(id).chapter.title}
            </span>
          ))}
        </div>
      )}
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {c.lessons.map((l) => (
          <LessonLink key={l.key} l={l} isWritten={isWritten} />
        ))}
      </ul>
    </div>
  )
}

function MyModelStrip({ saved }: { saved: Set<string> }) {
  const localePath = useLocalePath()
  return (
    <div className="flex flex-col gap-1.5 text-small" aria-label="我的模型的六站">
      <p className="m-0 flex items-center gap-1.5 font-medium text-foreground">
        <Sprout aria-hidden className="size-4" style={{ color: MINE_C }} />
        我的模型：计划中的六个保存点
      </p>
      <ol className="m-0 grid list-none grid-cols-1 gap-x-4 gap-y-1 p-0 @md:grid-cols-2">
        {MY_MODEL_ON_MAP.map((s) => (
          <li key={s.id} className="flex items-baseline gap-1.5">
            {saved.has(s.id) ? <Check aria-label="已存" className="size-3.5 shrink-0 self-center" style={{ color: MINE_C }} /> : <Circle aria-label="还没存" className="size-3 shrink-0 self-center text-faint-foreground" />}
            <span className="tabular text-caption text-muted-foreground">{s.n}</span>
            <span className="font-medium">{s.title}</span>
            <Link to={localePath(lessonPath(s.ref.key))} className="inline-flex min-w-0 items-center gap-0.5 text-muted-foreground underline decoration-input underline-offset-4 hover:text-foreground">
              <span className="tabular">{s.chapter.number}</span> {s.ref.lesson.title}
              <ArrowRight aria-hidden className="size-3 shrink-0" />
            </Link>
          </li>
        ))}
      </ol>
    </div>
  )
}

export function CourseMapLab({ written }: { written?: (key: string) => boolean } = {}) {
  const course = useOptionalCourse()
  const isWritten = React.useMemo(() => written ?? course?.isWritten.bind(course) ?? (() => false), [written, course])
  const [picked, setPicked] = React.useState(START_CHAPTER)
  const [allBack, setAllBack] = React.useState(false)
  const [mode, setMode] = React.useState<DotMode>("written")
  const { saves } = useMyModel()
  const saved = React.useMemo(() => new Set(Object.keys(saves)), [saves])

  const direct = upstream(picked, false)
  const back = upstream(picked, true)
  const lit = allBack ? back : direct
  const path = chapterStats([...lit, picked], isWritten)
  const reset = () => {
    setPicked(START_CHAPTER)
    setAllBack(false)
    setMode("written")
  }

  return (
    <Lab
      title={LAB_TITLE}
      hint="点地图上任意一章；打开「顺着往回找」，看它一路连到哪里。"
      onReset={reset}
      actions={
        <Source
          kind="illustrative"
          detail="阶段、章、节、难度、时长和写没写完，都从课程目录和课文文件读出来，不手打。「哪一章用到前面哪几章」是这节课按大纲整理的，不是算出来的，所以标示意；每一条的理由在事实底稿 docs/facts/start/map.md。"
        />
      }
    >
      <LabStage plain>
        <div className="@container">
          <div className="flex flex-col gap-3" role="group" aria-label="全课地图：每一行是一个阶段，每个按钮是一章">
            {STAGES.map((stage) => (
              <div key={stage.id} className="flex flex-col gap-1.5 @lg:flex-row @lg:items-start @lg:gap-3">
                <p className="m-0 shrink-0 text-caption font-medium text-muted-foreground @lg:w-28 @lg:pt-1.5">{stageName(stage)}</p>
                <div className="flex min-w-0 flex-wrap gap-1.5">
                  {MAP.filter((c) => c.stage.id === stage.id).map((c) => (
                    <ChapterButton key={c.chapter.id} c={c} state={stateOf(c.chapter.id, picked, allBack)} mode={mode} isWritten={isWritten} saved={saved} onPick={setPicked} />
                  ))}
                </div>
              </div>
            ))}
          </div>
          <Legend mode={mode} />
        </div>
      </LabStage>
      <LabControls columns={2}>
        <SwitchField label={ALL_BACK_LABEL} checked={allBack} onChange={setAllBack} hint="连间接用到的章也亮起来（虚线框）" />
        <ControlField label="小圆点表示">
          <Segmented aria-label="小圆点表示" value={mode} onValueChange={setMode} options={DOT_MODES} />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="直接用到" value={`${direct.length} 章`} color={USE_C} />
        <Readout label="顺着往回找" value={`${back.length} 章`} color={USE_C} />
        <Readout label="后面直接用到它" value={`${downstream(picked).length} 章`} />
        <Readout label="亮起来的连同这一章" value={`${path.lessons} 节，已写 ${path.written} 节`} />
      </LabReadouts>
      <LabNote>{note(picked, allBack)}</LabNote>
      <div className="@container flex flex-col gap-5 px-4 py-3">
        <Detail picked={picked} isWritten={isWritten} />
        <MyModelStrip saved={saved} />
      </div>
    </Lab>
  )
}
