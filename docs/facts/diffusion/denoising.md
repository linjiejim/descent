# diffusion/denoising 事实底稿

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 前向过程是固定的、逐步加高斯噪声的过程，不用学；反向过程要学 | 定论 | https://arxiv.org/html/2006.11239v2 §2 "gradually adds Gaussian noise to the data according to a variance schedule" | 开 | 片子 ch1、正文 |
| 2 | 本课点云网络预测掺进去的噪声，训练压低逐坐标均方误差 | 定论 | 同上 §3.2 "intended to predict" ε，§3.4 简化目标 | 开 | 片子 ch2、正文、小测 |
| 3 | DDPM 用 1000 步 | 定论 | 同上 §4 "We set T=1000 for all experiments" | 开 | Deeper |
| 4 | 扩散模型的想法：逐步破坏数据结构，学反向过程（2015） | 定论 | https://arxiv.org/abs/1503.03585 | 开 | Deeper |
| 5 | DDIM：训练办法与 DDPM 相同，采样可以少走很多步；σ=0 时反向过程是确定性的 | 定论 | https://arxiv.org/abs/2010.02502 摘要 "10× to 50× faster"；https://ar5iv.labs.arxiv.org/html/2010.02502 §4.1 | 开 | Deeper |
| 6 | 0 < u < 1 时，知道 x_u 和 ε、x0 中的一个就能算出另一个 | 推导 | x_u = cos a·x0 + sin a·ε，0<a<π/2 时两个系数都不为 0 | 推导 | Deeper、片子 why |
| 8 | 噪声水平越高，同样的噪声预测误差对反推干净样本的影响越大 | 推导 | 限反推截断前，误差乘数为 tan a。混合系数的平方和为 1 | 推导 | 片子 avg、数字实验提示 |
| 7 | 起点是和前向过程终点同一种的高斯噪声 | 定论 | 同 1 | 开 | 片子 ch3、小测 |

本课 points-core.ts 和 mnist-core.ts 从随机噪声起步，u 从 0.98 降到 0。点云反推坐标限在 ±2.5，手写数字像素网络直接预测干净图。片中 ONE 的噪声预测均方误差为 0.004405，箭头另乘 sin a。形状距离见 points-core.ts 的 shapeDistance，生成点和 80 个参考点双向找最近邻，两边的平均距离再取平均。

实验数值（`src/widgets/diffusion/DenoiseTimeLab.tsx` 的 `run`，200 个点，起点种子 1；权重来自 `scripts/data/diffusion/train.py`，种子 7；一次训练的结果）：环、均匀 1 步 0.428、20 步 0.043；200 个真样本（种子 1）0.045。4 步时：环 噪声小处密 0.091、均匀 0.117、噪声大处密 0.286；月牙 0.118、0.143、0.202。`denoising.test.tsx` 断言引用到的数和两个目标。
