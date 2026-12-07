/*
 * What the lab says once a case has been checked: which method came out best on the held-out rows, whether that was
 * the reader's diagnosis, and why, in numbers from the run. One function, so the tests read the same sentences.
 */
import { METHODS, bestOf, caseById, type CaseId, type MethodId, type MethodResult } from "./which-model"
import { fScore } from "./which-format"

export type Tone = "neutral" | "good" | "warn" | "bad"
type Results = Partial<Record<MethodId, MethodResult>>

/** The best method, once every method of the case has a result. */
export function best(id: CaseId, results: Results): MethodId | null {
  const def = caseById(id)
  const rs = def.methods.map((m) => results[m])
  if (rs.some((r) => !r)) return null
  return bestOf(def, rs as MethodResult[])
}

const name = (m: MethodId) => METHODS[m].label

/** The sentence under the results. `pick` is the reader's diagnosis (null if they checked without one). */
export function verdict(id: CaseId, variant: boolean, results: Results, pick: MethodId | null, base?: Results): { tone: Tone; text: string } {
  const def = caseById(id)
  const top = best(id, results)
  if (!top) return { tone: "neutral", text: "正在训练，几秒钟。" }
  const s = (m: MethodId) => fScore(def, results[m]!.test)
  const tr = (m: MethodId) => fScore(def, results[m]!.train)
  const lead = variant ? "" : pick === null ? "" : pick === top ? "诊断对了。" : pick === "rule" ? `这里没有现成的规则可写。留出数据上最好的是${name(top)}。` : `留出数据上最好的是${name(top)}，不是${name(pick)}。`
  const tone: Tone = variant || pick === null ? "neutral" : pick === top ? "good" : "warn"

  if (id === "fee") {
    if (!variant)
      return {
        tone,
        text: `${lead}有价目表，规则在 1000 条新订单上一分不差；学出来的模型都只是近似：树模型集成平均差 ${s("trees")}，神经网络差 ${s("net")}，线性模型差 ${s("linear")}。`,
      }
    return {
      tone: "neutral",
      text: `价目表改了：规则跟着改表，照样一分不差。模型学的是旧订单，平均差到了树模型集成 ${s("trees")}、神经网络 ${s("net")}，要等新订单攒够，再训练一遍。`,
    }
  }
  if (id === "renew") {
    if (!variant)
      return {
        tone,
        text: `${lead}一张表、每列有含义，这份数据的规律是一道道门槛：树模型集成 ${s("trees")}，线性模型 ${s("linear")}，神经网络 ${s("net")}。12 列里有 4 列和续订无关，打开下面的开关去掉它们，再看一遍。`,
      }
    const b = base ?? {}
    const was = (m: MethodId) => (b[m] ? `${fScore(def, b[m]!.test)} → ` : "")
    return {
      tone: "neutral",
      text: `去掉 4 列无关的列：神经网络 ${was("net")}${s("net")}，树模型集成 ${was("trees")}${s("trees")}。这份数据上，无关的列拖累神经网络更多；树模型集成仍然领先。`,
    }
  }
  if (id === "sales") {
    if (!variant)
      return {
        tone,
        text: `${lead}只有 20 天：神经网络在训练过的 20 天平均只差 ${tr("net")}，没见过的日子差 ${s("net")}，它把噪声也背下来了。线性模型留出数据上差 ${s("linear")}，树模型集成差 ${s("trees")}。`,
      }
    return {
      tone: "neutral",
      text: `记了 2000 天：树模型集成平均差 ${s("trees")}，神经网络差 ${s("net")}，都比线性模型的 ${s("linear")} 好。这份数据里有一条线性模型表达不了的规律：下雨天，气温的影响变小。数据够多，另外两类就学得出来。`,
    }
  }
  if (!variant)
    return {
      tone,
      text: `${lead}原始波形：神经网络 ${s("net")}，树模型集成 ${s("trees")}，线性模型 ${s("linear")}（一半对一半错，和瞎猜差不多）。故障是一阵细小的高频抖动，藏在相邻采样点之间的起伏里。打开开关，先人工算一个特征再试。`,
    }
  const b = base ?? {}
  const raw = b.net ? `，和神经网络在原始波形上的 ${fScore(def, b.net.test)} 差不多` : ""
  return {
    tone: "neutral",
    text: `只用一个人工设计的特征：线性模型 ${s("linear")}${raw}。这就是深度学习之前的做法：人来设计特征，再交给简单的模型。`,
  }
}
