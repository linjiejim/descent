# rl/policy-gradient 事实底稿

核实日期 2026-12-24。S&B = Sutton & Barto 第 2 版（作者主页 PDF）。「代码」指 `src/engine/rl-pg.ts`，`src/widgets/rl/policy-gradient.test.tsx` 断言。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 策略梯度方法直接学一个参数化的策略，不必查价值表就能选动作；能处理连续动作（例：正态分布策略） | 定论 | S&B 第 13 章引言、§13.7 | 开 | 旁白 `direct` `dist`，正文 |
| 2 | REINFORCE：参数沿「让刚才那个动作更容易再出现」的方向挪，幅度和回报成正比；更新用 ∇ln π 乘回报 | 定论 | §13.3 式 (13.8)、算法框 | 开 | 旁白 `rule` `name`，细究 |
| 3 | REINFORCE 由 Williams 在 1987、1992 年提出 | 定论 | §13 章末书目注：“REINFORCE is due to Williams (1987, 1992)” | 开 | 细究 |
| 4 | 基线可以是任何不随动作变的量，期望更新不变，但能大幅影响方差 | 定论 | §13.4：“the baseline leaves the expected value of the update unchanged, but it can have a large effect on its variance” | 开 | 旁白 `why` `var`，小结 |
| 5 | REINFORCE 有好的理论收敛性质（足够小的步长下期望性能提高，局部最优），但方差大、学得慢 | 定论 | §13.3 末：“convergence to a local optimum … may be of high variance and thus produce slow learning” | 开 | 正文小测、代价 |
| 6 | 正态策略的 ∇_μ ln π = (a−μ)/σ² | 推导 | ln π = −(a−μ)²/(2σ²) + 常数，对 μ 求导 | 推导 | 细究 |
| 7 | PPO 用截断的重要性比限制每步更新 | 定论 | Schulman 等 2017（[arXiv](https://arxiv.org/abs/1707.06347)），docs/research/models.md B.4 标开 | 开 | 细究 |
| 8 | 投篮实验：起点 45°、6.3 米/秒，步长 1；200 个种子投 100 球，有基线平均 0.94、没有 0.76；不到 0.5 分的种子 0 个和 20 个；没基线时第一球的挪动方向朝向这一球 | 本课实验 | 测试 | 代码 | 正文、押注题 |
