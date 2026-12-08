import * as React from "react"
import { Button, Challenge, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, Source, trace, type Goal } from "@/lab"
import { CHANCE, EXAMPLES, GOOD, LENGTHS, META, MODES, MODE_LABEL, SIZES, curve, fPct, run, type Example, type Mode } from "./seq2seq"

/*
 * 「一个向量装得下几个数字」: pick the size of the vector the encoder hands over (4, 8, 16, 32 numbers), the length
 * of the digit string (2 to 16), and whether the decoder gets only that last vector or may look back at every
 * position. Every number shown is from the offline-trained models in seq2seq-data.ts (real PyTorch runs, fixed
 * seeds); nothing here is computed from a formula. The goals are judged in `judge`, one place.
 */

export const LAB_TITLE = "一个向量装得下几个数字"
export const CHALLENGE_ID = "representations/seq2seq:copy"
export const SIZE_LABEL = "向量大小（几个数）"
export const LENGTH_LABEL = "句子长度（几个数字）"
export const SHUFFLE_LABEL = "换一句"

export const DEFAULTS = { d: 16, n: 8, mode: "plain" as Mode, example: 0 }

export const MODE_COLOR: Record<Mode, string> = { plain: trace.loss, attn: trace.data }

/** The goals, judged from the run on screen. Exported for the tests. */
export function judge(d: number, n: number, mode: Mode) {
  const acc = run(d, n, mode).tokenAcc
  return {
    acc,
    // goal 1: the last vector alone, a string of at least 6 digits, per-digit accuracy at GOOD or better (only the biggest vector at 6)
    plainSix: mode === "plain" && n >= 6 && acc >= GOOD,
    // goal 2: with the look-back, the longest string at per-digit GOOD or better; 8 is the smallest vector that does it
    lookbackLong: mode === "attn" && n === Math.max(...LENGTHS) && d === 8 && acc >= GOOD,
  }
}

/** The plain-words state of the experiment. Exported for the tests. */
export function note(d: number, n: number, mode: Mode): { tone: "neutral" | "good" | "warn" | "bad"; text: string } {
  const r = run(d, n, mode)
  const acc = fPct(r.tokenAcc)
  const where = `向量 ${d} 个数、${n} 个数字、${MODE_LABEL[mode]}`
  if (r.tokenAcc >= GOOD) {
    const other = run(d, n, mode === "plain" ? "attn" : "plain").tokenAcc
    return {
      tone: "good",
      text: `${where}：每个数字抄对 ${acc}，达到逐字过关线 ${fPct(GOOD)}；整串全对 ${fPct(r.exactAcc)}。${mode === "plain" ? "这一格里，只给最后一个向量也过了线。" : `同一格里「${MODE_LABEL.plain}」是 ${fPct(other)}。`}`,
    }
  }
  if (r.tokenAcc >= 0.5) return { tone: "warn", text: `${where}：每个数字抄对 ${acc}，整串全对只有 ${fPct(r.exactAcc)}。第一个位置抄对 ${fPct(r.perPosition[0])}，最后一个位置 ${fPct(r.perPosition[r.perPosition.length - 1])}。` }
  const near = r.tokenAcc < CHANCE * 1.5
  return {
    tone: "bad",
    text: `${where}：每个数字只抄对 ${acc}${near ? "，和随机猜一个数字（约 10%）差不多" : ""}，整串全对 ${fPct(r.exactAcc)}。${mode === "plain" ? "试试加长向量、缩短句子，或者改成回看。" : "回看以后每个位置的向量也只有这么几个数：向量太小，位置自己的内容就装不下。"}`,
  }
}

const W = 600
const H = 216

/** One digit in a box. */
function Cell({ x, y, w, h, text, stroke, fill, color }: { x: number; y: number; w: number; h: number; text: string | number; stroke: string; fill?: string; color?: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={3} fill={fill ?? "var(--background)"} stroke={stroke} strokeWidth={1.25} />
      <text x={x + w / 2} y={y + h / 2 + 5} textAnchor="middle" fontSize={14} fontWeight={600} fill={color ?? "var(--foreground)"} className="tabular">
        {text}
      </text>
    </g>
  )
}

function Picture({ d, n, mode, ex, perPosition }: { d: number; n: number; mode: Mode; ex: Example; perPosition: number[] }) {
  const gap = 4
  const cw = Math.min(34, (W - 2 * 10 - gap * (n - 1)) / n)
  const total = n * cw + (n - 1) * gap
  const x0 = (W - total) / 2
  const cx = (i: number) => x0 + i * (cw + gap) + cw / 2
  const yIn = 22
  const yOut = 134
  const ch = 28
  // the vector: d small cells, in the middle
  const vw = Math.min(14, 300 / d)
  const vTotal = d * vw
  const vx = (W - vTotal) / 2
  const yVec = 78
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`输入 ${ex.input.join(" ")}，输出 ${ex.output.join(" ")}，${MODE_LABEL[mode]}`}>
      <text x={8} y={14} fontSize={12} fill="var(--muted-foreground)">输入</text>
      <text x={8} y={yOut - 6} fontSize={12} fill="var(--muted-foreground)">输出（它自己生成的）</text>
      {/* the paths between: everything through the one vector, or a look-back line per weight */}
      {mode === "plain" ? (
        <g stroke="var(--border)" strokeWidth={1}>
          {ex.input.map((_, i) => (
            <line key={`a${i}`} x1={cx(i)} y1={yIn + ch} x2={W / 2 + (i - (n - 1) / 2) * Math.min(vw * (d / n), 8)} y2={yVec} />
          ))}
          {ex.output.map((_, i) => (
            <line key={`b${i}`} x1={W / 2 + (i - (n - 1) / 2) * Math.min(vw * (d / n), 8)} y1={yVec + 16} x2={cx(i)} y2={yOut} />
          ))}
        </g>
      ) : (
        <g stroke={trace.data}>
          {(ex.attention ?? []).flatMap((row, i) =>
            row.map((w, j) => (w >= 0.08 ? <line key={`${i}-${j}`} x1={cx(j)} y1={yIn + ch} x2={cx(i)} y2={yOut} strokeWidth={0.75 + 2 * w} opacity={Math.min(1, 0.25 + w)} /> : null)),
          )}
        </g>
      )}
      {mode === "plain" && (
        <g>
          <rect x={vx - 6} y={yVec - 1} width={vTotal + 12} height={18} rx={4} fill="var(--sunken)" stroke="var(--border)" />
          {Array.from({ length: d }, (_, k) => (
            <rect key={k} x={vx + k * vw + 1} y={yVec + 2} width={vw - 2} height={12} rx={2} fill={trace.weights} opacity={0.75} />
          ))}
          <text x={W / 2} y={yVec + 34} textAnchor="middle" fontSize={12} fill="var(--muted-foreground)">
            只有这 {d} 个数传给解码器
          </text>
        </g>
      )}
      {ex.input.map((v, i) => (
        <Cell key={`i${i}`} x={cx(i) - cw / 2} y={yIn} w={cw} h={ch} text={v} stroke={trace.data} />
      ))}
      {ex.output.map((v, i) => {
        const ok = v === ex.input[i]
        return <Cell key={`o${i}`} x={cx(i) - cw / 2} y={yOut} w={cw} h={ch} text={v} stroke={ok ? trace.good : trace.error} fill={ok ? undefined : "var(--sunken)"} color={ok ? undefined : trace.error} />
      })}
      {/* the share of the 2000 test strings this position was right in */}
      {perPosition.map((p, i) => (
        <g key={`p${i}`}>
          <rect x={cx(i) - cw / 2} y={yOut + ch + 6} width={cw} height={26} rx={2} fill="none" stroke="var(--border)" />
          <rect x={cx(i) - cw / 2} y={yOut + ch + 6 + 26 * (1 - p)} width={cw} height={26 * p} rx={2} fill={MODE_COLOR[mode]} opacity={0.55} />
        </g>
      ))}
      <text x={W - 8} y={H - 2} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
        下面的条：这个位置在 {META.nTest} 条测试串里抄对的比例
      </text>
    </svg>
  )
}

export function BottleneckLab() {
  const [di, setDi] = React.useState(SIZES.indexOf(DEFAULTS.d))
  const [ni, setNi] = React.useState(LENGTHS.indexOf(DEFAULTS.n))
  const [mode, setMode] = React.useState<Mode>(DEFAULTS.mode)
  const [exi, setExi] = React.useState(DEFAULTS.example)
  const d = SIZES[di]
  const n = LENGTHS[ni]
  const r = run(d, n, mode)
  const ex = r.examples[exi % EXAMPLES]
  const s = note(d, n, mode)
  const j = judge(d, n, mode)
  const reset = () => {
    setDi(SIZES.indexOf(DEFAULTS.d))
    setNi(LENGTHS.indexOf(DEFAULTS.n))
    setMode(DEFAULTS.mode)
    setExi(DEFAULTS.example)
  }
  const goals: Goal[] = [
    { id: "plain-six", text: `只给最后一个向量：找一个至少有 6 个数字的设置，让逐字正确率达到 ${fPct(GOOD)}`, met: j.plainSix, status: `现在 ${fPct(j.acc)}`, hint: "向量要多大？句子别太长：这一批模型里，只有最大的那个向量在 6 个数字时过得了线。" },
    { id: "lookback-long", text: `改成回看：找出让 16 个数字的句子逐字正确率达到 ${fPct(GOOD)} 的最小向量`, met: j.lookbackLong, status: `现在 ${fPct(j.acc)}`, hint: "向量 4 个数时，这一批回看模型抄不对 16 个数字；往上试一档。" },
  ]
  return (
    <Lab
      title={LAB_TITLE}
      hint="先看「只给最后一个向量」：拖句子长度，看输出的数字什么时候开始错。再改成回看，同一格再看一遍。"
      onReset={reset}
      actions={
        <Source
          kind="precomputed"
          detail={`真实训练出来的小模型，不是公式：任务是把一串随机数字（0 到 9）原样抄出来。每个设置各训练一次（${META.steps} 步，每批 ${META.batch} 条，同一个种子规则），切换设置就是换一套已训练好的模型，页面上不现场训练。编码器、解码器都是循环网络（GRU），向量大小就是它们的隐藏层大小。两套模型的编码器结构和宽度相同，但各自从头训练；回看的那套多了打分和加权平均，参数也更多。测试用另一个随机种子抽取的 ${META.nTest} 条数字串：短串（如 2、4 个数字）会和训练时抽到的重复，长串基本不会。解码时第一步用起始标记，之后每步用模型自己上一步选出的数字；训练时则喂标准答案。脚本和种子：scripts/data/representations/seq2seq.py。`}
        />
      }
    >
      <LabStage>
        <Picture d={d} n={n} mode={mode} ex={ex} perPosition={r.perPosition} />
      </LabStage>
      <LabReadouts>
        <Readout label="每个数字抄对" value={fPct(r.tokenAcc)} color={MODE_COLOR[mode]} sub={`每次随机猜一个数字，约 ${fPct(CHANCE)}`} />
        <Readout label="整串全对" value={fPct(r.exactAcc)} />
        <Readout label="这一格的模型参数" value={String(r.params)} />
      </LabReadouts>
      <LabControls columns={2}>
        <ControlField label="解码器能看到什么" className="col-span-full">
          <Segmented aria-label="解码器能看到什么" size="sm" value={mode} onValueChange={(v) => setMode(v as Mode)} options={MODES.map((m) => ({ value: m, label: MODE_LABEL[m] }))} />
        </ControlField>
        <SliderField label={SIZE_LABEL} value={di} onChange={(v) => setDi(Math.round(v))} min={0} max={SIZES.length - 1} step={1} format={(v) => String(SIZES[Math.round(v)])} color={trace.weights} />
        <SliderField label={LENGTH_LABEL} value={ni} onChange={(v) => setNi(Math.round(v))} min={0} max={LENGTHS.length - 1} step={1} format={(v) => String(LENGTHS[Math.round(v)])} color={trace.data} />
        <div className="col-span-full">
          <Button variant="secondary" size="sm" onClick={() => setExi((exi + 1) % EXAMPLES)}>
            {SHUFFLE_LABEL}
          </Button>
        </div>
      </LabControls>
      <Plot
        height={150}
        hover={false}
        ariaLabel={`向量 ${d} 个数时，每个数字抄对的比例随句子长度变化：两条线，${MODE_LABEL.plain}和${MODE_LABEL.attn}`}
        x={{ min: LENGTHS[0], max: LENGTHS[LENGTHS.length - 1], label: "句子长度（几个数字）", ticks: LENGTHS }}
        y={{ min: 0, max: 1, ticks: [0, 0.5, 1], format: (v) => `${Math.round(v * 100)}%` }}
        series={MODES.map((m) => ({ points: curve(d, m), color: MODE_COLOR[m], label: MODE_LABEL[m], dashed: m === "attn" }))}
        markers={[{ x: n, y: r.tokenAcc, color: MODE_COLOR[mode] }]}
        lines={[{ y: GOOD, label: `逐字过关线 ${fPct(GOOD)}` }]}
      />
      <LabNote tone={s.tone}>{s.text}</LabNote>
      <Challenge id={CHALLENGE_ID} onRestart={reset} goals={goals} />
    </Lab>
  )
}
