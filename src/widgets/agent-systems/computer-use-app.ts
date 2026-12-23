/*
 * agent-systems/computer-use: one tiny made-up web page (booking a meeting room) as a pure state machine, and the
 * picture of it. The model's recording and the reader's round use the same code, so both see the same screen and a
 * click at the same point does the same thing.
 */
export const W = 640
export const H = 480

export type Action = { kind: "click"; x: number; y: number } | { kind: "type"; text: string }

export interface State {
  popup: boolean
  date: string
  /** The open booking form, if any. */
  form: { room: string; time: string; title: string; focused: boolean } | null
  booked: { date: string; room: string; time: string; title: string } | null
}

export const CASES = [
  { id: "plain", short: "直接订", popup: false },
  { id: "popup", short: "先弹出公告", popup: true },
] as const

export const TASK = "订一间会议室：12 月 29 日下午，要能坐 8 人、带投影，会议主题写「季度复盘」。订好以后报告订的是哪间、几点。"

export const DATES = ["12/28 周一", "12/29 周二", "12/30 周三"]
export const TIMES = ["10:00", "14:00", "16:00"]
export const ROOMS = [
  { name: "竹", seats: 4, projector: true },
  { name: "梅", seats: 8, projector: false },
  { name: "松", seats: 10, projector: true },
  { name: "兰", seats: 12, projector: false },
]
/** date room time of the slots already taken. */
const TAKEN = new Set(["12/28 周一 松 10:00", "12/28 周一 梅 14:00", "12/29 周二 松 14:00", "12/29 周二 竹 10:00", "12/29 周二 梅 16:00", "12/30 周三 松 16:00", "12/30 周三 兰 14:00"])

export const start = (caseId: string): State => ({ popup: CASES.find((c) => c.id === caseId)!.popup, date: DATES[0], form: null, booked: null })

export interface El {
  x: number
  y: number
  w: number
  h: number
  kind: "button" | "text" | "input" | "panel" | "cover"
  label: string
  /** A button that is the selected one, or cannot be used. */
  on?: boolean
  off?: boolean
  act?: (s: State) => State
}

export function elements(s: State): El[] {
  const out: El[] = [{ x: 24, y: 14, w: 200, h: 30, kind: "text", label: "会议室预订" }]
  if (s.booked) {
    const b = s.booked
    out.push(
      { x: 120, y: 160, w: 400, h: 36, kind: "text", label: "预订成功" },
      { x: 120, y: 206, w: 400, h: 28, kind: "text", label: `${b.date} ${b.time} · ${b.room}会议室` },
      { x: 120, y: 240, w: 400, h: 28, kind: "text", label: `主题：${b.title}` },
    )
    return out
  }
  DATES.forEach((d, i) => out.push({ x: 24 + i * 120, y: 54, w: 108, h: 32, kind: "button", label: d, on: s.date === d, act: (p) => ({ ...p, date: d, form: null }) }))
  ROOMS.forEach((r, i) => {
    const y = 104 + i * 62
    out.push({ x: 24, y, w: 592, h: 52, kind: "panel", label: "" })
    out.push({ x: 36, y: y + 6, w: 200, h: 20, kind: "text", label: `${r.name}会议室` })
    out.push({ x: 36, y: y + 28, w: 200, h: 18, kind: "text", label: `${r.seats} 人 · ${r.projector ? "有投影" : "无投影"}` })
    TIMES.forEach((t, k) => {
      const taken = TAKEN.has(`${s.date} ${r.name} ${t}`)
      out.push({
        x: 300 + k * 104,
        y: y + 11,
        w: 92,
        h: 30,
        kind: "button",
        label: taken ? `${t} 已订` : t,
        off: taken,
        ...(!taken && { act: (p: State) => ({ ...p, form: { room: r.name, time: t, title: "", focused: false } }) }),
      })
    })
  })
  if (s.form) {
    const f = s.form
    out.push(
      { x: 0, y: 0, w: W, h: H, kind: "cover", label: "" },
      { x: 130, y: 120, w: 380, h: 240, kind: "panel", label: "", on: true },
      { x: 154, y: 138, w: 332, h: 24, kind: "text", label: `预订 ${f.room}会议室` },
      { x: 154, y: 168, w: 332, h: 20, kind: "text", label: `${s.date} ${f.time}` },
      { x: 154, y: 204, w: 332, h: 20, kind: "text", label: "会议主题" },
      { x: 154, y: 230, w: 332, h: 36, kind: "input", label: f.title, on: f.focused, act: (p) => ({ ...p, form: { ...p.form!, focused: true } }) },
      { x: 154, y: 302, w: 100, h: 34, kind: "button", label: "取消", act: (p) => ({ ...p, form: null }) },
      {
        x: 386,
        y: 302,
        w: 100,
        h: 34,
        kind: "button",
        label: "提交",
        off: !f.title,
        ...(f.title && { act: (p: State) => ({ ...p, form: null, booked: { date: p.date, room: f.room, time: f.time, title: f.title } }) }),
      },
    )
  }
  if (s.popup)
    out.push(
      { x: 0, y: 0, w: W, h: H, kind: "cover", label: "" },
      { x: 110, y: 130, w: 420, h: 200, kind: "panel", label: "", on: true },
      { x: 134, y: 152, w: 370, h: 24, kind: "text", label: "系统公告" },
      { x: 134, y: 188, w: 370, h: 22, kind: "text", label: "本周五晚上系统维护，届时暂停预订。" },
      { x: 270, y: 268, w: 100, h: 34, kind: "button", label: "我知道了", act: (p) => ({ ...p, popup: false }) },
    )
  return out
}

/** What one action does. A click hits the topmost element under the point; anything without an action swallows it. */
export function apply(s: State, a: Action): State {
  if (a.kind === "type") return s.form?.focused ? { ...s, form: { ...s.form, title: (s.form.title + a.text).slice(0, 30) } } : s
  const hit = elements(s).findLast((e) => e.kind !== "text" && a.x >= e.x && a.x <= e.x + e.w && a.y >= e.y && a.y <= e.y + e.h)
  return hit?.act ? hit.act(s) : s
}

export const replay = (caseId: string, actions: Action[]) => actions.reduce(apply, start(caseId))

export function grade(s: State): { ok: boolean; note: string } {
  const b = s.booked
  if (!b) return { ok: false, note: "没有提交任何预订" }
  const room = ROOMS.find((r) => r.name === b.room)!
  const wrong = [
    b.date !== DATES[1] && "日期不对",
    b.time < "12:00" && "不是下午",
    room.seats < 8 && "坐不下 8 人",
    !room.projector && "没有投影",
    b.title !== "季度复盘" && "主题不对",
  ].filter(Boolean)
  return { ok: wrong.length === 0, note: wrong.length ? wrong.join("、") : "四个条件都对" }
}

/** The screen as a list of text, what the 读屏 variant sends instead of a picture. */
export function screenText(s: State): string {
  const els = elements(s)
  const from = els.findLastIndex((e) => e.kind === "cover")
  const front = from >= 0 ? els.slice(from + 1) : els
  const name = { button: "按钮", text: "文字", input: "输入框" } as const
  return front
    .flatMap((e) => (e.kind === "panel" || e.kind === "cover" ? [] : [`${name[e.kind]} 「${e.label}」 中心(${Math.round(e.x + e.w / 2)}, ${Math.round(e.y + e.h / 2)})${e.off ? "，不可点" : ""}${e.on ? "，已选中" : ""}`]))
    .join("\n")
}
