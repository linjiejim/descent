import * as React from "react"
import { Button, Lab, LabControls, LabStage, SliderField, Source, trace } from "@/lab"
import { f3, fLoss } from "./format"
import { B_RANGE, W_RANGE, type Line } from "./loss"
import { BowlMap, PointsPlot } from "./loss-draw"
import { blindLoss, blindText, makeBlind, mapText } from "./loss-rounds"
import { DATA_FRAME } from "./plots"

/*
 * 「蒙着眼，把损失拧低」: no picture, one number. The reader turns w and b until they think they are at the bottom,
 * then sees the points with their line and the best one, and the loss map with the path they took. The knobs keep
 * turning after that: the same search with the map in view (the next lesson's film opens on it).
 */

export const LAB_TITLE = "蒙着眼，把损失拧低"

export function BlindLossLab() {
  const [n, setN] = React.useState(1)
  const round = React.useMemo(() => makeBlind(n), [n])
  const [trail, setTrail] = React.useState<Line[]>(() => [round.start])
  const [lowest, setLowest] = React.useState(() => blindLoss(round, round.start))
  // what is said about the blind part, kept from the moment of the reveal
  const [said, setSaid] = React.useState<{ verdict: string; why: string } | null>(null)
  const [turnedSince, setTurnedSince] = React.useState(false)
  const at = trail[trail.length - 1]
  const loss = blindLoss(round, at)

  const restart = (next: number) => {
    const r = makeBlind(next)
    setN(next)
    setTrail([r.start])
    setLowest(blindLoss(r, r.start))
    setSaid(null)
    setTurnedSince(false)
  }
  const turn = (l: Line) => {
    // one notch of a slider is one step of the path; a very long path keeps its start
    setTrail((t) => (t.length >= 2000 ? [...t.slice(0, 1), ...t.slice(2), l] : [...t, l]))
    setLowest((v) => Math.min(v, blindLoss(round, l)))
    if (said) setTurnedSince(true)
  }
  const next = said && mapText(round, at, turnedSince)

  return (
    <Lab title={LAB_TITLE} actions={<Source kind="live" />} onReset={() => restart(1)}>
      <LabStage>
        {!said ? (
          <div className="flex flex-col items-center py-4" aria-live="polite">
            <span className="text-small text-muted-foreground">损失</span>
            <span data-loss className="tabular text-hero font-semibold" style={{ color: trace.loss }}>
              {fLoss(loss)}
            </span>
            <span className="tabular text-small text-muted-foreground">你到过的最低：{fLoss(lowest)}</span>
          </div>
        ) : (
          <div key={n} className="mx-auto grid max-w-2xl items-start gap-4 @xl:grid-cols-2">
            <p data-said aria-live="polite" className="m-0 text-small text-muted-foreground @xl:col-span-2">
              <span className="block font-medium text-foreground">{said.verdict}</span>
              {said.why && <span className="block">{said.why}</span>}
              {next && (
                <span data-map-said className="tabular block">
                  {next}
                </span>
              )}
            </p>
            {/* on a phone the map comes first, next to the knobs that move its point */}
            <figure className="m-0 @max-xl:order-last">
              <PointsPlot
                xs={round.xs}
                ys={round.ys}
                frame={DATA_FRAME}
                lines={[
                  { ...at, color: trace.weights },
                  { ...round.best, color: "var(--muted-foreground)", dashed: true },
                ]}
                errors={{ line: at, color: trace.loss, as: "square" }}
                label="藏起来的 12 个点、你停下的那条线和最好的那条线"
              />
              <figcaption className="text-caption text-muted-foreground">实线是你的线，虚线是最好的线</figcaption>
            </figure>
            <figure className="m-0">
              <BowlMap xs={round.xs} best={round.best} trail={trail} label="损失地形和你拧过的路" />
              <figcaption className="text-caption text-muted-foreground">叉是谷底，紫线是你走过的路</figcaption>
            </figure>
          </div>
        )}
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="旋钮 w" value={at.w} min={W_RANGE.min} max={W_RANGE.max} step={W_RANGE.step} format={f3} onChange={(w) => turn({ w: Math.round(w * 100) / 100, b: at.b })} />
        <SliderField label="旋钮 b" value={at.b} min={B_RANGE.min} max={B_RANGE.max} step={B_RANGE.step} format={f3} onChange={(b) => turn({ w: at.w, b: Math.round(b * 100) / 100 })} />
        <div className="col-span-full flex justify-center">
          {said ? (
            <Button size="sm" variant="secondary" onClick={() => restart(n + 1)}>
              下一局
            </Button>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => setSaid(blindText(round, trail))}>
              {trail.length > 1 ? "我觉得到底了，揭晓" : "直接揭晓"}
            </Button>
          )}
        </div>
      </LabControls>
    </Lab>
  )
}
