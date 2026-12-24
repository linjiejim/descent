import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabStage, Segmented, SliderField, Source } from "@/lab"
import { f3 } from "./format"
import { METHODS, METHOD_ORDER, meanError, type Method } from "./loss"
import { LINE_COLORS, PointsPlot, type Drawn } from "./loss-draw"
import { clearScore, countRound, useJudgeScore } from "./loss-judge-store"
import { NAMES, isTie, judgeText, lossesOf, makeRound, moveText, roundSeed, shownPair, thirdLine, verdictText, whyText, winnerOf, ysAt, type Round, type Side } from "./loss-rounds"

/*
 * 「两条线，谁错得少」: two lines on twelve points; the reader says which one mean squared error will call less wrong,
 * then sees each line's account: a square on every error, and the two means as bars. After that the judge can be
 * changed, and in a round with a far point the point can be dragged. Rounds and sentences: loss-rounds.ts.
 */

export const LAB_TITLE = "两条线，谁错得少"
export const ASK = "均方误差会判哪条线错得少？"

const METHOD_OPTIONS = METHOD_ORDER.map((m) => ({ value: m, label: METHODS[m].label }))

/** The bars: each line's loss under the judge in use; under the plain mean the third line joins and nobody wins. */
function Bars({ round, method, ys }: { round: Round; method: Method; ys: readonly number[] }) {
  const values = lossesOf(method, round, ys)
  const shown = shownPair(values)
  const win = method === "signed" || isTie(values) ? null : winnerOf(values)
  const rows: { name: string; color: string; value: number; text: string; win: boolean }[] = NAMES.map((name, i) => ({ name, color: LINE_COLORS[i] as string, value: values[i], text: method === "signed" ? f3(values[i]) : shown[i], win: win === i }))
  if (method === "signed") {
    const c = thirdLine(round, ys)
    const v = meanError(c.w, c.b, ys, round.xs)
    rows.push({ name: "丙", color: "var(--muted-foreground)", value: v, text: f3(v), win: false })
  }
  // a fixed length per round and judge, so dragging the point grows the bars instead of rescaling them
  const most = Math.max(1e-9, ...[0, round.far?.max ?? 0].flatMap((o) => lossesOf(method, round, o ? ysAt(round, o) : round.ys)).map(Math.abs), ...values.map(Math.abs))
  return (
    <dl className="m-0 flex flex-col gap-1.5" aria-label={METHODS[method].name}>
      <p className="m-0 text-caption text-muted-foreground">{METHODS[method].name}</p>
      {rows.map((r) => (
        <div key={r.name} className="flex items-center gap-2 text-small">
          <dt className="w-4 shrink-0 font-semibold" style={{ color: r.color }}>
            {r.name}
          </dt>
          <dd className="m-0 flex min-w-0 flex-1 items-center gap-2">
            <span className="min-w-0 flex-1">
              <span
                data-bar={r.name}
                className="block h-3 origin-left rounded-xs transition-[scale] duration-(--duration-slow) ease-out starting:scale-x-0 motion-reduce:transition-none"
                style={{ width: `${(Math.abs(r.value) / most) * 100}%`, background: r.color }}
              />
            </span>
            <span className="tabular w-14 shrink-0 text-right">{r.text}</span>
            <span className="w-12 shrink-0 text-caption font-medium">{r.win ? "错得少" : ""}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function JudgeLab() {
  const [n, setN] = React.useState(1)
  const [pick, setPick] = React.useState<Side | "shown" | null>(null)
  const [method, setMethod] = React.useState<Method>("square")
  const [offset, setOffset] = React.useState<number | null>(null)
  const [last, setLast] = React.useState<"reveal" | "judge" | "move">("reveal")
  const score = useJudgeScore()
  const round = React.useMemo(() => makeRound(roundSeed(n)), [n])
  const at = offset ?? round.far?.offset ?? 0
  const ys = ysAt(round, at)
  const open = pick !== null

  const restart = (next: number) => {
    setN(next)
    setPick(null)
    setMethod("square")
    setOffset(null)
    setLast("reveal")
  }
  const answer = (side: Side) => {
    setPick(side)
    countRound(side === winnerOf(lossesOf("square", round)))
  }

  const lineOf = (i: Side): Drawn => ({ ...round.lines[i], color: LINE_COLORS[i], name: NAMES[i] })
  const third: Drawn[] = method === "signed" ? [{ ...thirdLine(round, ys), color: "var(--muted-foreground)", name: "丙", dashed: true }] : []

  return (
    <Lab
      title={LAB_TITLE}
      actions={<Source kind="live" />}
      onReset={() => {
        clearScore()
        restart(1)
      }}
    >
      <LabStage>
        {!open ? (
          <div className="mx-auto flex max-w-md flex-col items-center gap-3">
            <div className="w-full">
              <PointsPlot xs={round.xs} ys={ys} lines={[lineOf(0), lineOf(1)]} label="12 个数据点和两条直线，甲和乙" />
            </div>
            <p className="m-0 text-body font-medium">{ASK}</p>
            <div className="grid w-full max-w-xs grid-cols-2 gap-3">
              {NAMES.map((name, i) => (
                <Button key={name} size="lg" variant="secondary" onClick={() => answer(i as Side)}>
                  <span aria-hidden className="size-2.5 rounded-full" style={{ background: LINE_COLORS[i] }} />
                  {name}
                </Button>
              ))}
            </div>
            <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => setPick("shown")}>
              拿不准，直接揭晓
            </Button>
          </div>
        ) : (
          <div key={n} className="grid gap-x-4 gap-y-3 @xl:grid-cols-2">
            {NAMES.map((name, i) => (
              <div key={name} data-account={name} className={i === 0 ? "order-1" : "order-3 @xl:order-2"}>
                <p className="m-0 mb-1 text-small font-medium">{name}的账</p>
                <PointsPlot
                  xs={round.xs}
                  ys={ys}
                  lines={[lineOf(i as Side), ...third]}
                  errors={{ line: round.lines[i], color: LINE_COLORS[i], as: method === "square" ? "square" : "segment" }}
                  label={`${name}这条线和它在 12 个点上的误差`}
                />
              </div>
            ))}
            {/* the bars and what they say stay together: on a phone both are above the docked controls */}
            <div className="order-2 flex flex-col gap-3 @xl:order-3 @xl:col-span-2">
              <Bars round={round} method={method} ys={ys} />
              <p data-said aria-live="polite" className="m-0 text-small text-muted-foreground">
                {last === "reveal" ? (
                  <>
                    <span className="block font-medium text-foreground">{verdictText(round, pick === "shown" ? null : pick)}</span>
                    <span className="block">{whyText(round)}</span>
                  </>
                ) : last === "judge" ? (
                  judgeText(round, method, at)
                ) : (
                  moveText(round, method, at)
                )}
              </p>
            </div>
          </div>
        )}
      </LabStage>
      {open && (
        <LabControls columns={2}>
          <ControlField label="换个裁判">
            <Segmented
              aria-label="换个裁判"
              size="sm"
              value={method}
              onValueChange={(v) => {
                setMethod(v as Method)
                setLast("judge")
              }}
              options={METHOD_OPTIONS}
            />
          </ControlField>
          {round.far && (
            <SliderField
              label="把远点挪一挪"
              value={at}
              min={0}
              max={round.far.max}
              step={0.1}
              format={(v) => `偏了 ${v.toFixed(1)}`}
              onChange={(v) => {
                setOffset(Math.round(v * 10) / 10)
                setLast("move")
              }}
            />
          )}
          <div className="col-span-full flex flex-wrap items-center justify-between gap-2">
            <Button size="sm" variant="secondary" onClick={() => restart(n + 1)}>
              下一局
            </Button>
            {score.total > 0 && (
              <span className="tabular text-caption text-muted-foreground">
                和均方误差想的一样：{score.same} / {score.total} 局
              </span>
            )}
          </div>
        </LabControls>
      )}
    </Lab>
  )
}
