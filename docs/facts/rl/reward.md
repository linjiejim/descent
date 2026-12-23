# rl/reward 事实底稿

核实日期 2026-12-24。S&B = Sutton & Barto《Reinforcement Learning: An Introduction》第 2 版，作者主页的 PDF（incompleteideas.net/book/RLbook2020.pdf）。「代码」指数字由 `src/engine/rl-bandit.ts` 在浏览器里算出，`src/widgets/rl/reward.test.tsx` 断言。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 强化学习：学习做什么，使累计的数值奖励最大；不告诉学习者该做哪个动作，要靠试 | 定论 | S&B §1.1：“so as to maximize a numerical reward signal. The learner is not told which actions to take” | 开 | 旁白 `rlname` `notsaid`，小结 |
| 2 | 策略是从感知到的状态到动作的映射 | 定论 | §1.3：“a policy is a mapping from perceived states of the environment to actions” | 开 | 旁白 `policy` |
| 3 | 环境每一步给一个数，叫奖励；智能体的目标是长期总奖励最大 | 定论 | §1.3：“the environment sends … a single number called the reward … maximize the total reward” | 开 | 旁白 `reward` `goal` |
| 4 | 价值：从某状态出发，往后能指望累计的奖励总量；奖励看眼前，价值看长远 | 定论 | §1.3：“the value of a state is the total amount of reward an agent can expect to accumulate over the future” | 开 | 旁白 `value` `differ` |
| 5 | 贪心只做眼下估计最高的动作（利用），不花时间看别的是否更好；ε-贪心以小概率 ε 从全部动作里等概率随机选 | 定论 | §2.2：“Greedy action selection always exploits current knowledge … every once in a while, say with small probability ε, instead select randomly” | 开 | 旁白 `exploit` `eps`，细究 |
| 6 | 强化学习要在探索和利用之间权衡 | 定论 | §2.3 末：“requires a balance between exploration and exploitation” | 开 | 旁白 `explore` |
| 7 | UCB：按 Q + c·√(ln t / N) 选，没试过的动作视为最大；拉得少的项大 | 定论 | §2.7 式 (2.10) | 开 | 旁白 `ucbline`，细究 |
| 8 | 30 次：纯贪心 17.3、ε=0.1 18.0、UCB(c=0.5) 19.0；200 次：116.1、134.5、141.6；总是拉最好的期望 152.2。500 组机器（种子 1–500），赢的概率在 0.1–0.9 均匀抽 | 本课实验 | `reward-core.ts`、测试 | 代码 | 押注题、正文 |

说明：概率漂移那条「代价」是 §2.5 讨论的非平稳问题（“the true values of the actions changed over time”，§2.3 末，开）。
