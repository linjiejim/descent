import { Arrow, Bar, Box, Dot, INK, Line, Mark, Paper, Press, Rows, STROKE, Word, range, type ChapterArt } from "jim-learn/kit/art"
import { trace } from "@/lab/colors"
import { Arc, Frame, Net, Tokens } from "./parts"

/** The model, wherever a drawing of this chapter needs one: a small network on a sheet. */
const Model = ({ x, y }: { x: number; y: number }) => (
  <Paper x={x} y={y} w={72} h={46}>
    <Net x={x + 15} y={y + 11} w={42} h={24} layers={[2, 3, 2]} r={4.5} color={trace.weights} lit={() => true} wire={() => true} />
  </Paper>
)

/**
 * Three customers' messages answered in five ways (workflows-runs.json): which came out right, and the input tokens of
 * all three together. The way is drawn as its calls to the model, a dot each; the last goes round.
 */
const WAYS = [
  { calls: [[0, 0], [22, 0], [44, 0]], joins: "M0 0H44", right: [false, true, false], input: 1122 },
  { calls: [[0, 0], [44, -8], [44, 8]], joins: "M0 0L44 -8M0 0L44 8", right: [true, true, true], input: 628 },
  { calls: [[0, -8], [0, 8], [44, 0]], joins: "M0 -8L44 0M0 8L44 0", right: [true, true, false], input: 2094 },
  { calls: [[0, 0], [44, 0]], joins: "M0 0Q22 -14 44 0M0 0Q22 14 44 0", right: [true, true, false], input: 1483 },
  { calls: [[13, 0]], joins: "M31 0A9 9 0 1 1 13 0A9 9 0 1 1 31 0", right: [true, true, true], input: 6349 },
] as const

/** The five pieces of the errand's history (agent-context-shop.ts), lengths to scale; the choice drawn keeps the second, fourth and fifth. */
const HISTORY = [
  { length: 40, kept: false, allergy: true },
  { length: 29, kept: true },
  { length: 24, kept: false },
  { length: 92, kept: true },
  { length: 53, kept: true },
]

/** The steps of the assistant's four errands (permissions-core.ts); with the last setting of the lesson only paying and sending mail ask first. */
const ERRANDS = [
  { steps: 2, risky: -1 },
  { steps: 3, risky: -1 },
  { steps: 3, risky: 2 },
  { steps: 3, risky: 2 },
]

export default {
  // the loop of the lesson and its film: the model asks for a tool, the program runs it, the result goes back into the
  // conversation, and that is what the model reads next; it ends when the model asks for nothing more
  loop: (
    <>
      <Arc from={[178, 48]} to={[218, 100]} bow={14} width={STROKE.subject} />
      <Arc from={[176, 140]} to={[98, 140]} bow={16} width={STROKE.subject} />
      <Arc from={[56, 100]} to={[96, 48]} bow={14} width={STROKE.subject} />
      <Model x={101} y={20} />
      <Box x={180} y={106} w={72} h={40} size={14}>
        工具
      </Box>
      <Paper x={22} y={106} w={72} h={40} r={6}>
        <Rows x={33} y={115} w={[34, 48, 26]} gap={9} h={4} tone="mid" />
      </Paper>
      <Arrow x={180} y={32} to={[296, 32]} color={trace.good} width={STROKE.subject} />
    </>
  ),

  // the same tool under two names, asked "how many are left?": with nothing but 查找 to go by the model tries three
  // others first and runs out of calls, with its job written down it is the first one tried
  "tool-design": (
    <>
      {([["lookup", "查找。", 22, 0], ["get_stock", "按商品名称查库存数量。", 96, 1]] as const).map(([name, text, y, ok]) => (
        <g key={name}>
          <Paper x={24} y={y} w={172} h={62} />
          <Word x={38} y={y + 25} size={16} mono color={ok ? trace.good : undefined}>
            {name}
          </Word>
          <Word x={38} y={y + 47} size={13} tone="mid">
            {text}
          </Word>
          {range(ok ? 1 : 3).map((i) => (
            <Mark key={i} x={222 + i * 30} y={y + 31} r={11} ok={!!ok} />
          ))}
        </g>
      ))}
    </>
  ),

  // three programs with a model in them that need the same order system: each with a connection of its own, or all with one kind of plug
  // into a service, which is what MCP settles
  protocols: (
    <>
      {[24, 172].map((x, side) => (
        <g key={x}>
          {range(3).map((i) => (
            <g key={i}>
              <Line d={`M${x + 18 + i * 44} 52V${side ? 84 : 126}`} width={STROKE.join} />
              <Paper x={x + i * 44} y={20} w={36} h={32} r={6} />
              <Dot x={x + 18 + i * 44} y={36} r={4.5} color={trace.weights} tone="ink" />
              {side === 1 && <Dot x={x + 18 + i * 44} y={74} r={7} color={trace.data} tone="ink" />}
            </g>
          ))}
          <Box x={x} y={126} w={124} h={34} size={14}>
            订单
          </Box>
        </g>
      ))}
      <path d="M42 79l9 16h-18z" fill={trace.error} />
      <circle cx={86} cy={88} r={8} fill={trace.error} />
      <rect x={122.5} y={80.5} width={15} height={15} rx={1.5} fill={trace.error} />
      <Line d="M234 108V126" width={STROKE.join} />
      <Press x={172} y={86} w={124} h={24} color={trace.data}>
        MCP
      </Press>
    </>
  ),

  // five ways of answering the same three messages, their calls to the model on the left: right or wrong, and the
  // input tokens it took, bars to scale. The agent gets all three, for ten times what a fixed fork needs
  workflows: WAYS.map(({ calls, joins, right, input }, i) => {
    const y = 32 + i * 29
    return (
      <g key={i}>
        <g transform={`translate(30 ${y})`}>
          <Line d={joins} width={STROKE.join} />
          {calls.map(([x, dy], k) => (
            <Dot key={k} x={x} y={dy} r={4.5} color={trace.weights} tone="ink" />
          ))}
        </g>
        {right.map((ok, k) => (
          <Mark key={k} x={106 + k * 20} y={y} r={7.5} ok={ok} />
        ))}
        <Bar x={172} y={y - 8} w={(input / 6349) * 124} h={16} r={2} tone="mid" />
      </g>
    )
  }),

  // the duty roster the lesson hands in as right, against the rule that 周 is not on a Saturday: the model asked to
  // audit it lets it pass, a program going through the rules doesn't
  planning: (
    <>
      {[..."一二三四五六"].map((day, i) => (
        <Word key={day} x={44 + i * 46.4} y={24} size={12} middle tone="mid" color={i === 5 ? trace.error : undefined}>
          {day}
        </Word>
      ))}
      <Tokens x={24} y={36} items={[..."孙李钱赵吴周"]} w={40} h={40} gap={6.4} size={19} lit={[5]} color={trace.error} />
      {([["模型审", "通过", trace.error], ["程序查", "不通过", trace.good]] as const).map(([who, verdict, color], i) => (
        <g key={who}>
          <Word x={78} y={108 + i * 38} size={14} middle start tone="mid">
            {who}
          </Word>
          <Press x={160} y={94 + i * 38} w={82} h={28} color={color}>
            {verdict}
          </Press>
        </g>
      ))}
    </>
  ),

  // five things said so far, room for three: with the first one left out, the peanut allergy goes with it, and the
  // answer about peanut cakes is a confident yes
  "agent-context": (
    <>
      {HISTORY.map(({ length, kept, allergy }, i) => {
        const y = 20 + i * 29
        return (
          <g key={i}>
            {kept ? <Paper x={24} y={y} w={148} h={24} r={5} /> : <Frame x={24} y={y} w={148} h={24} r={5} dash color={allergy ? trace.error : INK} width={STROKE.thin} />}
            {allergy ? (
              <Word x={98} y={y + 12} size={13} middle color={trace.error}>
                花生过敏
              </Word>
            ) : (
              <Bar x={34} y={y + 9.5} w={length * 1.38} h={5} tone={kept ? "mid" : "faint"} />
            )}
          </g>
        )
      })}
      <Line d="M182 61H190V148H182" />
      <Line d="M182 119H190" />
      <Arrow x={196} y={104} w={22} />
      <Paper x={226} y={76} w={70} h={56}>
        <Word x={261} y={94} size={13} middle>
          花生酥
        </Word>
        <Word x={261} y={115} size={14} middle color={trace.error}>
          可以
        </Word>
      </Paper>
    </>
  ),

  // a note from 1 December, "away this week", read again on the 29th: the five weeks between them day by day, the week
  // that was meant and the week it is taken for
  "memory-skills": (
    <>
      {([[0, trace.data], [4, trace.error]] as const).map(([week, color]) => {
        const x = 24 + week * 55
        const left = week ? 206 : 24
        return (
          <g key={week}>
            <Paper x={left} y={24} w={90} h={46}>
              <Word x={left + 45} y={47} size={15} middle color={color}>
                本周出差
              </Word>
            </Paper>
            <Arrow x={x + 12} y={74} to={[x + 12, 104]} color={color} width={STROKE.subject} />
          </g>
        )
      })}
      <Arrow x={122} y={47} w={76} dash />
      {range(35).map((d) => {
        const week = Math.floor(d / 7)
        const on = week === 0 || week === 4
        return <Bar key={d} x={24 + week * 55 + (d % 7) * 7.4} y={112} w={5.6} h={24} r={1.5} tone={on ? "ink" : "soft"} color={week === 0 ? trace.data : week === 4 ? trace.error : undefined} />
      })}
      <Word x={24} y={154} size={12} tone="mid">
        12/1
      </Word>
      <Word x={296} y={154} size={12} end tone="mid">
        12/29
      </Word>
    </>
  ),

  // the refund is booked, the power goes before the log can say so, and after the restart it is booked again
  harness: (
    <>
      {([["退款", 54], ["日志", 126]] as const).map(([name, y]) => (
        <g key={name}>
          <Word x={24} y={y} size={14} middle start tone="mid">
            {name}
          </Word>
          <Line d={y < 90 ? `M62 ${y}H98M162 ${y}H170M206 ${y}H212M276 ${y}H296` : `M62 ${y}H74M90 ${y}H98M114 ${y}H140M158 ${y}H170M206 ${y}H262M278 ${y}H296`} />
        </g>
      ))}
      <Line d="M130 112V68M244 112V68" dash />
      {[82, 106].map((x) => (
        <Bar key={x} x={x - 8} y={113} w={16} h={26} r={3} tone="ink" />
      ))}
      <rect x={140} y={112} width={18} height={28} rx={4} className="fill-sunken" stroke={trace.error} strokeWidth={STROKE.join} strokeDasharray="3 4" />
      <Bar x={262} y={113} w={16} h={26} r={3} tone="ink" />
      <path d="M193 34L178 92H190L183 146L204 82H192L202 34Z" fill={INK} />
      <Press x={98} y={40} w={64} h={28}>
        116.62
      </Press>
      <Press x={212} y={40} w={64} h={28} color={trace.error}>
        116.62
      </Press>
    </>
  ),

  // four errands step by step, "?" where a person has to say yes. Everything open and every step confirmed: 11 times
  // yes and still four ways to go wrong. Kept to one folder: two questions, none
  permissions: (
    <>
      <Frame x={24} y={20} w={120} h={112} r={10} dash />
      <Frame x={176} y={20} w={120} h={112} r={10} color={trace.good} width={STROKE.subject} />
      {[42, 194].map((x, side) =>
        ERRANDS.map(({ steps, risky }, r) =>
          range(steps).map((i) => {
            const [cx, cy] = [x + i * 28 + 14, 38 + r * 25.5]
            const asks = side === 0 || i === risky
            return (
              <g key={`${side}${r}${i}`}>
                {asks ? <circle cx={cx} cy={cy} r={9} fill={INK} fillOpacity={0.88} /> : <Dot x={cx} y={cy} r={5} tone="mid" />}
                {asks && (
                  <Word x={cx} y={cy} size={12} middle className="fill-background">
                    ?
                  </Word>
                )}
              </g>
            )
          }),
        ),
      )}
      {range(4).map((i) => (
        <Mark key={i} x={50 + i * 24} y={152} r={8} />
      ))}
      <Mark x={236} y={152} r={8} ok />
    </>
  ),
} satisfies ChapterArt
