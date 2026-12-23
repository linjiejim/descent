import * as React from "react"
import { cn } from "jim-learn/kit/lib"
import { Challenge, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, SwitchField, trace } from "@/lab"
import { BATCHES, BUDGET, BYTES, GOALS, HEADS, LENGTHS, MAX_LAYERS, MIN_WEIGHTS, START, WIDTHS, big, cost, crossover, gb, type Setup } from "./attention-cost"

/** A budget bar: what is used, in coloured pieces, against the limit. */
function Meter({ label, parts, total, limit, format }: { label: string; parts: { name: string; v: number; color: string }[]; total: number; limit: number; format: (v: number) => string }) {
  const over = total > limit
  const scale = Math.max(limit, total)
  return (
    <div>
      <p className="mb-1 flex flex-wrap justify-between gap-x-3 text-small">
        <span className="font-medium">{label}</span>
        <span className={cn("tabular", over ? "text-destructive" : "text-muted-foreground")}>
          {format(total)} / {format(limit)}
          {over ? `，超出 ${format(total - limit)}` : ""}
        </span>
      </p>
      <div className="relative h-3 w-full overflow-hidden rounded-xs bg-muted" role="img" aria-label={`${label} ${format(total)}，上限 ${format(limit)}`}>
        <div className="flex h-full">
          {parts.map((p) => (
            <span key={p.name} className="h-full" style={{ width: `${(p.v / scale) * 100}%`, background: p.color }} />
          ))}
        </div>
        {over && <span className="absolute inset-y-0 w-0.5 bg-foreground" style={{ left: `${(limit / scale) * 100}%` }} />}
      </div>
      <p className="mt-1 flex flex-wrap gap-x-3 text-caption text-muted-foreground">
        {parts.map((p) => (
          <span key={p.name} className="tabular">
            <i className="mr-1 inline-block size-2.5 rounded-xs" style={{ background: p.color }} />
            {p.name} {format(p.v)}
          </span>
        ))}
      </p>
    </div>
  )
}

export function AttentionCostBuildLab() {
  const [s, set] = React.useState<Setup>(START)
  const c = cost(s)
  const edit = (patch: Partial<Setup>) => set((old) => ({ ...old, ...patch }))
  const small = c.weights < MIN_WEIGHTS
  const overMemory = c.bytes > BUDGET.bytes
  const overMacs = c.macs > BUDGET.macs
  const status = `现在：长度 ${s.T}，${s.B} 段，显存 ${gb(c.bytes)}，乘加 ${big(c.macs)}次${small ? "，权重太少" : ""}`
  const note = small
    ? `层里的权重只有 ${big(c.weights)}个，少于 ${big(MIN_WEIGHTS)}个：加层或加宽。`
    : overMemory
      ? c.scoreBytes > c.kvBytes
        ? `显存超了，占得最多的是打分矩阵（${gb(c.scoreBytes)}）。头数越多、长度越长，它越大。`
        : `显存超了，占得最多的是 KV 缓存（${gb(c.kvBytes)}）。它随长度、层数、宽度和段数一起涨。`
      : overMacs
        ? `乘加次数超了，其中打分和加权平均占 ${big(c.core)}次。`
        : "在预算内。"
  return (
    <Lab
      title="预算里搭一个：读得下一本书吗"
      hint={`固定预算：显存 ${gb(BUDGET.bytes)}，读一遍最多 ${big(BUDGET.macs)}次乘加。层里的权重至少 ${big(MIN_WEIGHTS)}个。一本书按十万 token 算。`}
      onReset={() => set(START)}
      actions={<Source kind="live" detail={`全部按公式现算。每个数按 ${BYTES} 字节。显存只算层里的权重矩阵、KV 缓存和打分矩阵（同一时间只留一层的）；乘加只算层里的矩阵乘法、打分和加权平均。分块算时打分矩阵按 0 计，实际占很小一块。预算和「一本书」是这个游戏定的数。`} />}
    >
      <LabStage plain>
        <div className="flex flex-col gap-3 p-4">
          <Meter
            label="显存"
            total={c.bytes}
            limit={BUDGET.bytes}
            format={gb}
            parts={[
              { name: "权重", v: c.weightBytes, color: trace.weights },
              { name: "KV 缓存", v: c.kvBytes, color: trace.data },
              { name: "打分矩阵", v: c.scoreBytes, color: trace.loss },
            ]}
          />
          <Meter
            label="读一遍的乘加次数"
            total={c.macs}
            limit={BUDGET.macs}
            format={big}
            parts={[
              { name: "打分和加权平均", v: c.core, color: trace.loss },
              { name: "注意力线性层", v: c.proj, color: trace.second },
              { name: "MLP", v: c.mlp, color: trace.weights },
            ]}
          />
        </div>
      </LabStage>
      <LabReadouts>
        <Readout label="打分矩阵一共几格" value={big(c.cells)} sub="每层每个头 长度 × 长度" />
        <Readout label="层里的权重" value={big(c.weights)} />
        <Readout label="打分和加权平均超过 MLP 的长度" value={`约 ${crossover(s.C)}`} sub="只和宽度有关" />
      </LabReadouts>
      <LabControls columns={2}>
        <SliderField label="上下文长度" value={LENGTHS.indexOf(s.T)} onChange={(v) => edit({ T: LENGTHS[Math.round(v)] })} min={0} max={LENGTHS.length - 1} step={1} format={(v) => `${LENGTHS[Math.round(v)]} token`} />
        <SliderField label="层数" value={s.L} onChange={(v) => edit({ L: Math.round(v) })} min={1} max={MAX_LAYERS} step={1} format={(v) => `${Math.round(v)}`} />
        <SliderField label="宽度" value={WIDTHS.indexOf(s.C)} onChange={(v) => edit({ C: WIDTHS[Math.round(v)] })} min={0} max={WIDTHS.length - 1} step={1} format={(v) => `${WIDTHS[Math.round(v)]}`} />
        <SliderField label="头数" value={HEADS.indexOf(s.h)} onChange={(v) => edit({ h: HEADS[Math.round(v)] })} min={0} max={HEADS.length - 1} step={1} format={(v) => `${HEADS[Math.round(v)]}`} />
        <SliderField label="同时读几段（批大小）" value={BATCHES.indexOf(s.B)} onChange={(v) => edit({ B: BATCHES[Math.round(v)] })} min={0} max={BATCHES.length - 1} step={1} format={(v) => `${BATCHES[Math.round(v)]}`} />
        <SwitchField label="分块算，不存整张打分矩阵" hint="FlashAttention 一类做法" checked={s.chunked} onChange={(chunked) => edit({ chunked })} />
      </LabControls>
      <LabNote tone={small || overMemory || overMacs ? "warn" : "good"}>{note}</LabNote>
      <Challenge
        id="attention/attention-cost:build"
        onRestart={() => set(START)}
        goals={[
          { id: "book", text: "读得下一本书：长度到十万以上，仍在预算内", met: GOALS.book(s), status, hint: "先看显存那条里哪一块最长。打分矩阵能不能不整张存？" },
          { id: "eight", text: "同时服务 8 个人，每人读 32768 token", met: GOALS.eight(s), status, hint: "批大小是 8。显存里 KV 缓存和打分矩阵都要乘 8。" },
          { id: "whole", text: "不开分块，同时服务 8 个人，每人 16384 token", met: GOALS.whole(s), status, hint: "打分矩阵的大小和头数有关，乘加次数和头数无关。" },
        ]}
      />
    </Lab>
  )
}
