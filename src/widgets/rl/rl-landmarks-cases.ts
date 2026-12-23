/*
 * Five real systems, as the lesson's cards show them. Every fact here is in docs/facts/rl/rl-landmarks.md.
 */
export const SOURCES = ["胜负规则", "游戏分数的变化", "人的比较训出的打分模型"] as const
export const MORE = ["规则或模拟器自动给", "要靠人做判断"] as const

export interface Case {
  id: string
  name: string
  what: string
  /** index into SOURCES */
  source: number
  /** index into MORE: where a new, trustworthy score ultimately comes from */
  more: number
  fact: string
}

export const CASES: Case[] = [
  { id: "td", name: "TD-Gammon（1990 年代）", what: "让一个神经网络学下西洋双陆棋。", source: 0, more: 0, fact: "奖励几乎总是 0，只有赢了才给。它和自己下棋，0.0 版下了约 30 万局后，水平接近当时最好的双陆棋程序。" },
  { id: "dqn", name: "DQN 玩 Atari（2015）", what: "一个网络直接看游戏画面学打 49 个游戏。", source: 1, more: 0, fact: "奖励是分数的变化：涨记 +1，跌记 −1，不变记 0。每个游戏各训一套权重，用同一套结构和参数，在模拟器里玩。" },
  { id: "go", name: "AlphaGo（2016）", what: "下围棋，打败了职业棋手。", source: 0, more: 0, fact: "先跟着人类棋谱做监督学习，再用强化学习自我对弈提高，下棋时还配合树搜索。赢没赢由棋规判定。" },
  { id: "az", name: "AlphaZero（2017）", what: "同一个算法学国际象棋、将棋和围棋。", source: 0, more: 0, fact: "只给游戏规则，从随机走法开始自我对弈。" },
  { id: "rlhf", name: "InstructGPT（2022）", what: "让语言模型的回答更符合使用者的意图。", source: 2, more: 1, fact: "标注员给几个回答排序，用排序训一个打分模型，再用强化学习（PPO）让语言模型在这个分上变高。分数反映的是这批标注员的偏好。" },
]
