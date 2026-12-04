import type { GlossaryEntry } from "jim-learn/kit/config"

/*
 * Every term the course uses. The page (<GlossaryPage>) and the ⌘K terms are jim-learn/kit's; the entries are this
 * course's. An entry may carry `textEn` once the course has English. Entries are grouped by chapter, in course order,
 * each group under a comment naming its chapter, so lessons written in parallel add to their own group.
 */
export const GLOSSARY: GlossaryEntry[] = [
  // ---- 1.1 模型、损失与梯度下降（fit）· gradient-descent ----
  { term: "梯度", en: "Gradient", text: "损失对每个参数的偏导排在一起组成的向量，指向损失上升最快的方向。", lesson: "fit/gradient-descent" },
  { term: "梯度下降", en: "Gradient descent", text: "反复沿梯度的反方向走一小步来降低损失：参数 ← 参数 − 学习率 × 梯度。", lesson: "fit/gradient-descent" },
  { term: "学习率", en: "Learning rate, η", text: "决定梯度下降每一步迈多大的系数：步长 = 学习率 × 梯度的大小。不是越大学得越快：太小走得慢，太大会在最陡的方向越过谷底，甚至发散。", lesson: "fit/gradient-descent" },
  { term: "收敛", en: "Convergence", text: "一步步走下来，参数稳定地靠近最低点，损失不再明显下降。", lesson: "fit/gradient-descent" },
  { term: "发散", en: "Divergence", text: "学习率太大时，在最陡的方向上每一步都越过谷底，而且越跳越远，损失迟早越来越大。", lesson: "fit/gradient-descent" },
  { term: "条件数", en: "Condition number, κ", text: "损失地形最陡方向和最平方向弯曲程度之比。山谷越狭长，这个比值越大，固定学习率的梯度下降越慢。", lesson: "fit/gradient-descent" },
  // ---- end fit/gradient-descent ----
  // ---- 3.2 注意力（attention）----
  { term: "查询", en: "Query, q", text: "一个位置的向量乘上查询矩阵 W^Q 得到的向量，说的是「这个位置在找什么」。它和每个位置的键做点积，算出该从哪里取。", lesson: "attention/qkv" },
  { term: "键", en: "Key, k", text: "一个位置的向量乘上键矩阵 W^K 得到的向量，说的是「这个位置是什么」。别的位置的查询和它做点积，决定它分到多少权重。", lesson: "attention/qkv" },
  { term: "值", en: "Value, v", text: "一个位置的向量乘上值矩阵 W^V 得到的向量，说的是「这个位置被取走时交出去什么」。注意力的输出是各位置的值按权重的加权平均。", lesson: "attention/qkv" },
  { term: "缩放点积注意力", en: "Scaled dot-product attention", text: "softmax(QKᵀ/√d_k)·V：查询和键做点积，除以键维度的平方根，过 softmax 得到权重，再按权重把值加起来。", lesson: "attention/qkv" },
  { term: "注意力权重", en: "Attention weights", text: "softmax 之后的那组数，都不小于 0，加起来等于 1：注意力做加权平均时各位置的值乘的系数。值向量有大有小，系数不等于份额；权重高也不等于模型「依据」了那个位置。", lesson: "attention/qkv" },
]
