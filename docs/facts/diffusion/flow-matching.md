# diffusion/flow-matching 事实底稿

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 流匹配：不用模拟就能训练连续归一化流，回归一个向量场 | 定论 | https://arxiv.org/html/2210.02747v2 摘要 "a simulation-free approach for training CNFs" | 开 | 全课 |
| 2 | 直线（最优传输）条件路径：均值和标准差随时间线性变化 | 定论 | 同上 §4.1 Example II | 开 | Deeper |
| 3 | rectified flow：线性插值配对训练，再用模型生成的配对重训（reflow），路更直，可少步甚至一步 | 定论（该论文） | https://arxiv.org/html/2209.03003 摘要与 reflow 一节 "a sequence of flows with increasingly straight paths" | 开 | 片子 reflow、表、Deeper |
| 4 | 给定形状、时刻和位置，平方误差下的最优速度是对应速度向量的平均 | 定论 | 同上（插值过程的路径相交）；式子见推导 8 | 开 | 片子 bent–curve、误解 |
| 5 | 蒸馏：训学生用一半步数，反复做 | 定论 | https://arxiv.org/abs/2202.00512 摘要 "half as many sampling steps" | 开 | 片子 distill、表 |
| 6 | 一致性模型支持一步生成，从噪声直接映射到数据 | 定论 | https://arxiv.org/abs/2303.01469 摘要 "They support fast one-step generation by design" | 开 | 片子 cons、表 |
| 7 | Stable Diffusion 3 的论文用 rectified flow（数据和噪声直线相连） | 定论 | https://arxiv.org/html/2403.03206 摘要 "connects data and noise in a straight line" | 开 | Deeper |
| 8 | 平方误差下最优回答是 固定形状的 E[x−z 给定 x_t=y, t]；初次独立配对时 t=0 时等于 E[x]−z，一步到数据均值 | 推导 | 条件期望最小化平方误差；t=0 时 x_t=z，x 与 z 独立 | 推导 | Predict、Deeper |
| 9 | 更好的求解器不用重训就能减步数（DDIM 是一例） | 定论 | https://arxiv.org/abs/2010.02502 摘要 | 开 | 表 |

本课用直线插值，目标速度 x−z 包括方向和快慢。片中第 6 对点速度约 (0.141, 1.492)，先生成环，再换月牙。本课三种走法每步各调用一次网络。形状距离沿用 [去噪课定义](denoising.md)。scripts/data/diffusion/train.py 的拉直重训每批 512 个样本中有 96 个固定 t=0，不能把一步效果全归于路径变直。

实验数值（`flow-core.ts` 的 `walk`，200 点，起点种子 1；权重来自 `scripts/data/diffusion/train.py` 种子 7 的一次训练）：环，直线 1 步 1.01、6 步 0.050；扩散（均匀分步）1 步 0.43、6 步 0.062；拉直过一次 1 步 0.046。`flow-matching.test.tsx` 断言。扩散和直线是两个各自训练的网络，这个对比只说这个例子。
