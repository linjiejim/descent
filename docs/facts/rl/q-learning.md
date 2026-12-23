# rl/q-learning 事实底稿

核实日期 2026-12-24。S&B = Sutton & Barto 第 2 版（作者主页 PDF）；W&D = Watkins & Dayan，Q-learning，Machine Learning 8:279–292，1992（[PDF](https://www.gatsby.ucl.ac.uk/~dayan/papers/cjch.pdf)）。「代码」指 `src/engine/rl-grid.ts` 算出，`src/widgets/rl/q-learning.test.tsx` 断言。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | Q 学习由 Watkins 在 1989 年提出；更新式 Q ← Q + α[R + γ max Q(S′,a) − Q]，终止状态的 Q 为 0 | 定论 | S&B §6.5 式 (6.8) 及伪代码；W&D 摘要 “Q-learning (Watkins, 1989)” | 开 | 旁白 `update`–`alpha`，细究 |
| 2 | 学到的 Q 直接逼近最优动作价值，与实际按什么策略走无关；只要所有状态动作对持续被更新 | 定论 | S&B §6.5：“directly approximates q*, … independent of the policy being followed” | 开 | 细究 |
| 3 | 收敛（概率 1）的条件：每个状态下每个动作反复取样、价值用离散表表示，学习率满足随机逼近条件 | 定论 | W&D 摘要与定理；S&B §6.5 同 | 开 | 细究 |
| 4 | 折扣 γ 决定未来奖励在现在值多少：晚 k 步拿到的奖励乘 γ 的 k−1 次方 | 定论 | S&B §3.3：“The discount rate determines the present value of future rewards” | 开 | 旁白 `gamma` |
| 5 | ε-贪心：以小概率随机选动作，保证各动作都被试到 | 定论 | S&B §2.2 | 开 | 旁白 `explore` |
| 6 | 本迷宫：最短 6 步；默认 α 0.5、γ 0.95、ε 0.1 练 200 局，300 个种子里少于 5% 学到最短路，种子 1 走去糖；ε 0.9 时 300/300；种子 1 第 58 局起做到；γ 0.5 时走去糖 | 本课实验 | 测试 | 代码 | 正文、押注题 |
| 7 | 起点看糖 2 × γ²、看旗子 10 × γ⁵（确定环境、最优走法） | 推导 | 糖在 3 步后拿到，旗子在 6 步后拿到，由第 4 条 | 推导 | 押注题 |

推导：环境确定、最优走法下，第 k 步拿到终点奖励 R，前面各步奖励为 0，逐步代入 Q = 0 + γ·max Q(下一格)，起点的值是 γ^(k−1)·R。
