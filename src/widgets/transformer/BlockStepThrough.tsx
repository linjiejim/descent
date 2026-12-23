import * as React from "react"
import { cn } from "jim-learn/kit/lib"
import { CodeExcerpt, Lab, LabControls, MarkedTex, Q, Segmented, Source, StepThrough, trace, type Quantities, type Step } from "@/lab"
import gptSource from "@/engine/gpt.ts?raw"
import opsSource from "@/engine/ops.ts?raw"
import type { PlayModel } from "@/widgets/start/play-model"
import { ModelGate } from "@/widgets/start/ModelGate"
import { charName, fmt2, head, headTex } from "./block-format"
import { SENTENCE, SWAP_FROM, SWAP_TO, length, mean, meanWeights, moved, row, run, sentenceIds, std, type BlockRun, type Run } from "./block-model"

/*
 * Experiment 1 of transformer/block: one block of the poem model, seven steps, four views. Every number comes from
 * one run() of the model (the engine's ops in blockForward's order); the code view shows the engine's own lines.
 * The reader picks the block, the position, and may swap one character of the input: the picture then says how far
 * each position's vector moved, which is where 「注意力在位置之间搬信息，MLP 不搬」 can be seen.
 */

const QUANTITIES: Quantities = {
  x: { label: "进来的向量 x", color: "blue" },
  n: { label: "归一化之后", color: "purple" },
  w: { label: "注意力权重", color: "amber" },
  a: { label: "注意力加上的一笔 a", color: "green" },
  mid: { label: "x + a", color: "teal" },
  m: { label: "MLP 加上的一笔 m", color: "orange" },
  out: { label: "出去的向量", color: "pink" },
}

interface StepDef extends Step {
  /** which of the block's vectors this step ends with */
  key: keyof BlockRun
  q: string
  short: string
}

const STEPS: StepDef[] = [
  { key: "residIn", q: "x", short: "x", title: "进来的向量", note: "残差流走到这一层时的样子。第 1 层进来的是字的向量加位置的向量。", focus: ["x"] },
  { key: "norm1", q: "n", short: "归一化", title: "先归一化", note: "每个位置单独做：减平均、按波动缩放，再乘学出来的倍数、加偏移。", focus: ["n"] },
  { key: "attnOut", q: "a", short: "a", title: "注意力算一笔改动", note: "每个头按权重从自己和前面的位置取信息，各算 16 个数；拼成 64 个，再过一个线性层，就是要加上去的一笔。", focus: ["w", "a"] },
  { key: "residMid", q: "mid", short: "x + a", title: "加回去", note: "注意力的结果不替换原来的向量，而是加上去。加的是归一化之前的 x。数都只写两位小数，照着加，末位可能差 0.01。", focus: ["mid"] },
  { key: "norm2", q: "n", short: "归一化", title: "再归一化", note: "MLP 读数之前，同样的归一化再做一次，用另一组倍数和偏移。", focus: ["n"] },
  { key: "mlpOut", q: "m", short: "m", title: "MLP 算一笔改动", note: "每个位置单独过两个线性层：64 个数放宽到 256 个，过 GELU，再收回 64 个。", focus: ["m"] },
  { key: "residOut", q: "out", short: "出去", title: "再加回去", note: "这就是这一层的输出，交给下一层。", focus: ["out"] },
]

/** The first and last steps read differently at the second block: what comes in, and where it goes next. */
function stepsFor(layer: number, nLayer: number): StepDef[] {
  return STEPS.map((s, i) => {
    if (i === 0 && layer > 0) return { ...s, note: `残差流走到这一层时的样子：第 ${layer + 1} 层进来的就是第 ${layer} 层的输出。` }
    if (i === STEPS.length - 1 && layer === nLayer - 1) return { ...s, note: "这是最后一个 block 的输出。接下来做最后一次归一化，再给每个字打分。" }
    return s
  })
}

const SWAPPED = SENTENCE.replace(SWAP_FROM, SWAP_TO)

interface Shown {
  chars: string[]
  base: Run
  cur: Run
  swapped: boolean
  layer: number
  pos: number
  C: number
  nHead: number
}

// ---------- the picture ----------

const PW = 320
const ROW = 22
const TOP = 26
const CELL = 3.4
const STRIP = 34
/** A number this far from zero is drawn at full colour: the same scale at every step, so normalizing shows. */
const FULL = 1

function Picture({ step, s }: { step: number; s: Shown }) {
  const def = STEPS[step]
  const vec = s.cur.blocks[s.layer][def.key]
  const dist = s.swapped ? moved(vec, s.base.blocks[s.layer][def.key], s.C) : null
  const H = TOP + s.chars.length * ROW + 4
  const x1 = STRIP + s.C * CELL
  return (
    <svg
      viewBox={`0 0 ${PW} ${H}`}
      className="block h-auto w-full max-w-lg"
      role="img"
      aria-label={`七个位置的${def.title}，每个是 ${s.C} 个数。${dist ? `换字后挪动：${s.chars.map((c, i) => `${charName(c)} ${fmt2(dist[i])}`).join("，")}` : ""}`}
    >
      <text x={STRIP} y={14} fontSize={12} fill="var(--faint-foreground)">
        {def.short}（{s.C} 个数，蓝正橙负）
      </text>
      <text x={PW - 2} y={14} fontSize={12} textAnchor="end" fill="var(--faint-foreground)">
        {dist ? "挪了" : "长度"}
      </text>
      {s.chars.map((ch, t) => {
        const v = row(vec, t, s.C)
        const y = TOP + t * ROW
        const on = t === s.pos
        return (
          <g key={t}>
            <text x={2} y={y + 13} fontSize={12} fill={on ? "var(--foreground)" : "var(--muted-foreground)"} fontWeight={on ? 600 : 400}>
              {charName(ch)}
            </text>
            <g data-q={on ? def.q : undefined}>
              {Array.from(v, (x, i) => (
                <rect key={i} x={STRIP + i * CELL} y={y + 2} width={CELL} height={14} fill={x >= 0 ? trace.data : trace.loss} opacity={Math.min(1, Math.abs(x) / FULL)} />
              ))}
              <rect x={STRIP} y={y + 2} width={s.C * CELL} height={14} fill="none" stroke={on ? "var(--foreground)" : "var(--border)"} strokeWidth={on ? 1.2 : 0.8} />
            </g>
            <text x={PW - 2} y={y + 13} fontSize={12} textAnchor="end" fill={dist && dist[t] === 0 ? "var(--faint-foreground)" : "var(--foreground)"} className="tabular">
              {dist ? (dist[t] === 0 ? "0" : fmt2(dist[t])) : fmt2(length(v))}
            </text>
          </g>
        )
      })}
      <line x1={x1} x2={x1} y1={TOP} y2={H - 4} stroke="transparent" />
    </svg>
  )
}

// ---------- the numbers ----------

function Stats({ v }: { v: Float32Array }) {
  return (
    <span className="text-muted-foreground">
      平均 {fmt2(mean(v))}，标准差 {fmt2(std(v))}，长度 {fmt2(length(v))}
    </span>
  )
}

function VecLine({ q, name, v, stats = true }: { q: string; name: string; v: Float32Array; stats?: boolean }) {
  return (
    <p className="m-0">
      <Q q={q}>
        {name} = <span className="tabular">{head(v)}</span>
      </Q>
      {stats && (
        <span className="block text-caption">
          <Stats v={v} />
        </span>
      )}
    </p>
  )
}

function Numbers({ step, s, gains }: { step: number; s: Shown; gains: Gains }) {
  const b = s.cur.blocks[s.layer]
  const t = s.pos
  const at = (a: Float32Array) => row(a, t, s.C)
  const def = STEPS[step]
  const shift = s.swapped ? moved(b[def.key], s.base.blocks[s.layer][def.key], s.C)[t] : null
  const T = s.cur.T
  return (
    <div className="flex flex-col gap-2 text-small">
      <p className="m-0 text-caption text-faint-foreground">
        位置「{charName(s.chars[t])}」，第 {s.layer + 1} 层。向量有 {s.C} 个数，这里列前 4 个。
      </p>
      {step === 0 && <VecLine q="x" name="x" v={at(b.residIn)} />}
      {(step === 1 || step === 4) && (
        <>
          <VecLine q={step === 1 ? "x" : "mid"} name={step === 1 ? "x" : "x + a"} v={at(step === 1 ? b.residIn : b.residMid)} />
          <p className="m-0">
            倍数 {head(step === 1 ? gains.g1 : gains.g2)}
            <span className="block">偏移 {head(step === 1 ? gains.b1 : gains.b2)}</span>
          </p>
          <VecLine q="n" name="结果" v={at(step === 1 ? b.norm1 : b.norm2)} />
        </>
      )}
      {step === 2 && (
        <>
          <table className="tabular w-full text-right">
            <caption className="mb-1 text-left text-caption text-faint-foreground">
              <Q q="w">这一位给各位置的权重（每个头一行，舍入前加起来是 1）</Q>
            </caption>
            <thead className="text-caption text-faint-foreground">
              <tr>
                <th className="text-left font-normal">头</th>
                {s.chars.map((c, i) => (
                  <th key={i} className="font-normal">
                    {charName(c)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: s.nHead }, (_, h) => (
                <tr key={h} className="border-t">
                  <td className="text-left">{h + 1}</td>
                  {s.chars.map((_, i) => (
                    <td key={i} className={cn(i > t && "text-faint-foreground")}>
                      {i > t ? "—" : fmt2(b.att[(h * T + t) * T + i])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <VecLine q="a" name="a" v={at(b.attnOut)} />
        </>
      )}
      {step === 3 && (
        <>
          <VecLine q="x" name="x" v={at(b.residIn)} />
          <VecLine q="a" name="a" v={at(b.attnOut)} />
          <VecLine q="mid" name="x + a" v={at(b.residMid)} />
        </>
      )}
      {step === 5 && (
        <>
          <p className="m-0">
            中间那层 256 个数，过了 GELU 有 <span className="tabular">{row(b.hidden, t, 4 * s.C).filter((x) => x > 0).length}</span> 个是正的。
          </p>
          <VecLine q="m" name="m" v={at(b.mlpOut)} />
        </>
      )}
      {step === 6 && (
        <>
          <VecLine q="mid" name="x + a" v={at(b.residMid)} />
          <VecLine q="m" name="m" v={at(b.mlpOut)} />
          <VecLine q="out" name="出去" v={at(b.residOut)} />
        </>
      )}
      {shift !== null && (
        <p className="m-0 text-caption text-muted-foreground">
          和原句比，这一位的{def.short}挪了 {shift === 0 ? "0（一模一样）" : fmt2(shift)}。
        </p>
      )}
    </div>
  )
}

interface Gains {
  g1: Float32Array
  b1: Float32Array
  g2: Float32Array
  b2: Float32Array
}

// ---------- the formula ----------

function formula(step: number, s: Shown): string {
  const b = s.cur.blocks[s.layer]
  const at = (a: Float32Array) => row(a, s.pos, s.C)
  const LN = String.raw`\mathrm{LN}(z) = g \odot \frac{z - \mathrm{mean}(z)}{\sqrt{\mathrm{var}(z) + 10^{-5}}} + c`
  const lines: Record<number, string[]> = {
    0: [String.raw`\q{x}{x} = ${headTex(at(b.residIn))}`],
    1: [LN, String.raw`\begin{aligned} \mathrm{mean}(x) &= ${mean(at(b.residIn)).toFixed(3)} \\ \sqrt{\mathrm{var}(x)} &= ${std(at(b.residIn)).toFixed(3)} \\ \q{n}{\mathrm{LN}(\q{x}{x})} &= ${headTex(at(b.norm1))} \end{aligned}`],
    2: [String.raw`\q{a}{a_t} = \mathrm{Attn}\big(\q{n}{\mathrm{LN}(x)}_{0},\ldots,\q{n}{\mathrm{LN}(x)}_{t}\big)`, String.raw`\q{a}{a_{${s.pos}}} = ${headTex(at(b.attnOut))}`],
    3: [String.raw`\begin{aligned} \q{mid}{x'} &= \q{x}{x} + \q{a}{a} \\ &\approx ${headTex(at(b.residIn))} \\ &\quad + ${headTex(at(b.attnOut))} \\ &\approx ${headTex(at(b.residMid))} \end{aligned}`],
    4: [LN, String.raw`\q{n}{\mathrm{LN}(\q{mid}{x'})} = ${headTex(at(b.norm2))}`],
    5: [String.raw`\q{m}{m_t} = W_2\,\mathrm{GELU}\big(W_1\,\q{n}{\mathrm{LN}(x'_t)} + c_1\big) + c_2`, String.raw`\q{m}{m_{${s.pos}}} = ${headTex(at(b.mlpOut))}`],
    6: [String.raw`\begin{aligned} \q{out}{y} &= \q{mid}{x'} + \q{m}{m} \\ &\approx ${headTex(at(b.residMid))} \\ &\quad + ${headTex(at(b.mlpOut))} \\ &\approx ${headTex(at(b.residOut))} \end{aligned}`],
  }
  return lines[step].join(String.raw` \\[6pt] `)
}

// ---------- the code ----------

/** Lines of the block-forward region (1-based in the excerpt) a step is about. */
const BLOCK_LINES: Record<number, number[]> = { 2: [1, 2, 3], 3: [4], 5: [5, 6], 6: [7] }
const BLOCK_MARKS = [
  { q: "x", text: "x" },
  { q: "a", text: "attnOut" },
  { q: "mid", text: "mid" },
  { q: "m", text: "mlpOut" },
  { q: "out", text: "out" },
]

function code(step: number, layer: number, nLayer: number) {
  // gpt-forward: lines 1–3 make the first block's input, line 4 runs the blocks one after another, line 5 is the last normalization
  if (step === 0) return <CodeExcerpt source={gptSource} region="gpt-forward" file="src/engine/gpt.ts" highlight={layer === 0 ? [1, 2, 3] : [4]} marks={[{ q: "x", text: "x" }]} />
  if (step === 6 && layer === nLayer - 1) return <CodeExcerpt source={gptSource} region="gpt-forward" file="src/engine/gpt.ts" highlight={[4, 5]} />
  if (step === 1 || step === 4) return <CodeExcerpt source={opsSource} region="layer-norm" file="src/engine/ops.ts" marks={[{ q: "n", text: "y" }]} />
  return <CodeExcerpt source={gptSource} region="block-forward" file="src/engine/gpt.ts" highlight={BLOCK_LINES[step]} marks={BLOCK_MARKS} />
}

// ---------- the frame ----------

function Ready({ play }: { play: PlayModel }) {
  const [layer, setLayer] = React.useState(0)
  const [pos, setPos] = React.useState(SENTENCE.length)
  const [swapped, setSwapped] = React.useState(false)
  const base = React.useMemo(() => run(play.model, sentenceIds(play, SENTENCE)), [play])
  const other = React.useMemo(() => run(play.model, sentenceIds(play, SWAPPED)), [play])
  const chars = ["\n", ...Array.from(swapped ? SWAPPED : SENTENCE)]
  const s: Shown = { chars, base, cur: swapped ? other : base, swapped, layer, pos, C: play.model.config.nEmbd, nHead: play.model.config.nHead }
  const blk = play.model.blocks[layer]
  const gains: Gains = { g1: blk.ln1w.data, b1: blk.ln1b.data, g2: blk.ln2w.data, b2: blk.ln2b.data }
  const weights = meanWeights(s.cur.blocks[layer].att, s.nHead, s.cur.T, pos)
  return (
    <>
      <LabControls columns={2}>
        <div className="flex flex-col gap-1">
          <span className="text-caption text-muted-foreground">看哪一层</span>
          <Segmented aria-label="看哪一层" size="sm" value={String(layer)} onValueChange={(v) => setLayer(Number(v))} options={play.model.blocks.map((_, l) => ({ value: String(l), label: `第 ${l + 1} 层` }))} />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-caption text-muted-foreground">改一个字</span>
          <Segmented
            aria-label="改一个字"
            size="sm"
            value={swapped ? "swap" : "base"}
            onValueChange={(v) => setSwapped(v === "swap")}
            options={[
              { value: "base", label: `原句：${SWAP_FROM}` },
              { value: "swap", label: `换成：${SWAP_TO}` },
            ]}
          />
        </div>
        <div className="col-span-full flex flex-col gap-1">
          <span className="text-caption text-muted-foreground">数字和公式看哪个位置</span>
          <Segmented aria-label="看哪个位置" size="sm" value={String(pos)} onValueChange={(v) => setPos(Number(v))} options={chars.map((c, i) => ({ value: String(i), label: charName(c) }))} />
        </div>
      </LabControls>
      <StepThrough
        steps={stepsFor(layer, play.model.blocks.length)}
        quantities={QUANTITIES}
        label="一个 block 的单步推演"
        views={{
          picture: (step) => (
            <>
              <Picture step={step} s={s} />
              <p className="m-0 mt-2 text-caption text-muted-foreground">
                {swapped ? "挪了：换字前后，这一步的两个向量相减，差的长度。" : "长度：向量里每个数平方、相加，再开根号。"}
              </p>
              {step === 2 && (
                <p className="m-0 mt-2 text-caption text-muted-foreground">
                  <Q q="w">「{charName(chars[pos])}」的权重（4 个头的平均，只为方便比较）：{chars.slice(0, pos + 1).map((c, i) => `${charName(c)} ${fmt2(weights[i])}`).join("，")}</Q>
                </p>
              )}
            </>
          ),
          numbers: (step) => <Numbers step={step} s={s} gains={gains} />,
          formula: (step) => <MarkedTex block>{formula(step, s)}</MarkedTex>,
          code: (step) => code(step, layer, play.model.blocks.length),
        }}
      />
    </>
  )
}

export function BlockStepThrough() {
  const [round, setRound] = React.useState(0)
  return (
    <Lab
      title="把一个 block 一步步算完"
      hint={`输入是「${SENTENCE}」，前面带一个表示「一首诗开始」的换行。一步步按，任何一步都可以换层、换位置、改一个字。`}
      onReset={() => setRound((r) => r + 1)}
      actions={
        <Source
          kind="live"
          detail="模型是序章那个写诗的小 GPT（2 层、64 维、4 个头），用本课程的引擎离线训练（scripts/data/start/train-play.ts，种子 1）。前向计算在你的浏览器里现场算，步骤和引擎的 blockForward 一样，测试守着两边逐个数相同。向量只列前几个数，计算用完整精度。"
        />
      }
    >
      <ModelGate>{(play) => <Ready key={round} play={play} />}</ModelGate>
    </Lab>
  )
}
