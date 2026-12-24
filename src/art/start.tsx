import { Dot, Line, STROKE, Word, type ChapterArt } from "jim-learn/kit/art"
import { trace } from "@/lab/colors"
import { MAP, usesOf } from "@/widgets/start/map"
import { Arc, Bars, Tokens } from "./parts"

/** The course's 25 chapters on one line, a little wider apart where a stage ends. */
const ROAD = MAP.map((c, i) => ({ id: c.chapter.id, x: 24.5 + i * 9.6 + new Set(MAP.slice(0, i + 1).map((d) => d.stage.id)).size * 5 - 5 }))
const at = (id: string) => ROAD.find((c) => c.id === id)!.x
/** Half a circle from a chapter back to one it uses. */
const reach = (from: string, to: string) => `M${at(to)} 134A${(at(from) - at(to)) / 2} ${(at(from) - at(to)) / 2} 0 0 1 ${at(from)} 134`
const USED = usesOf("attention").uses
const LIT = ["attention", ...USED]

export default {
  // the lesson's own model after 春风: 吹 6.19%, 摇 1.48%, 风 1.34%, 无 1.34%, 照 1.30%, bars to scale; it takes one
  // character and puts it at the end
  play: (
    <>
      <Tokens x={22} y={98} h={40} gap={4} size={21} items={["春", "风", "吹"]} lit={[2]} />
      <Bars x={184} y={138} h={98 / 6.19} w={18} gap={6} v={[6.19, 1.48, 1.34, 1.34, 1.3]} lit={[0]} names={["吹", "摇", "风", "无", "照"]} size={14} />
      <Word x={193} y={30} size={13} middle color={trace.data}>
        6.2%
      </Word>
      <Arc from={[178, 48]} to={[130, 92]} bow={-18} color={trace.data} />
    </>
  ),

  // the lesson's map: every chapter a dot, an arc to each chapter it uses; the four 注意力 uses all lie before it
  map: (
    <>
      <Line d={MAP.flatMap((c) => usesOf(c.chapter.id).uses.map((u) => reach(c.chapter.id, u))).join("")} tone="soft" width={1} />
      <Line d={USED.map((u) => reach("attention", u)).join("")} color={trace.data} width={STROKE.join} />
      {ROAD.map(({ id, x }) => (
        <Dot key={id} x={x} y={134} r={id === "attention" ? 5 : 3} tone={LIT.includes(id) ? "ink" : "mid"} color={LIT.includes(id) ? trace.data : undefined} />
      ))}
      {([["fit", "直线"], ["attention", "注意力"], ["agent", "Agent"]] as const).map(([id, name]) => (
        <Word key={id} x={at(id)} y={155} size={13} middle tone="mid" color={id === "attention" ? trace.data : undefined}>
          {name}
        </Word>
      ))}
    </>
  ),
} satisfies ChapterArt
