# frontier/beyond-attention 事实底稿（写于 2026-12）

- [L] Katharopoulos 等 2020，https://arxiv.org/html/2006.16236
- [M] Gu、Dao 2023，Mamba，https://arxiv.org/html/2312.00752
- [K] Kimi Linear 2025，https://arxiv.org/html/2510.26692
- [D] LLaDA 2025，https://arxiv.org/html/2502.09992
- [算] `scripts/data/frontier/beyond-attention-train.py` → `public/data/frontier/beyond-attention/runs.json`；`src/widgets/frontier/beyond-attention-core.ts`

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 线性注意力用特征向量点积代替 softmax，特征取 elu+1，键值可先累加 | 定论 | [L] 3.2、3.2.1 | 开 | 片 linear、table，细究 |
| 2 | 逐个生成时每步的时间和内存是常数 | 定论 | [L] 3.3.2：「the cost per time and memory for one prediction is constant」 | 开 | 片，实验二，小测 |
| 3 | Mamba 让状态空间模型的参数随输入变化，从而选择记什么、忘什么；逐步推理不缓存过去的 token | 论文 | [M] 摘要和第 3 节：「simply letting the SSM parameters be functions of the input」 | 开 | 片 ssm，细究 |
| 4 | Kimi Linear 按 3:1 交替线性层和全看层；作者称长上下文取回是纯线性注意力的主要瓶颈 | 一项研究 | [K]：「uniform 3:1 ratio」「Long-context retrieval remains the primary bottleneck for pure linear attention」 | 开 | 片 mix，细究 |
| 5 | LLaDA 从全遮住出发，多步同时预测、再遮住低把握的位置；与其自建自回归基线相当；与 KV 缓存不兼容 | 一项研究 | [D] 摘要、第 2 节、局限 | 开：「incompatible with KV caching」「performs comparably to our self-constructed ARM baselines」 | 片 diff、fill，细究 |
| 6 | 要带着走的数、混合步的乘加：全看 2·层·长度·宽；线性 层·头·(r·d+r)，每步两倍 | 数学 | [算] `kept`、`stepCost` | 推导：见下 | 两个实验 |
| 7 | 查表任务上的答对率，2 种子各一次；全看两次都 100%；小状态 64 对 35.6%、38.5%；大状态 64 对 84.4%、83.2% | 实测 | [算] `runs.json` | 推导（测试断言） | 实验一，押注 |
| 8 | 这些办法会不会取代全看注意力没有定论 | 有争议 | [K] 称混合结构胜过全看（自家结果）；纯线性的瓶颈同上 | 开 | 片 open2，哪里会错 |

## 推导

全看：每层每个以前的位置存一个键和一个值，各 64 个数（4 头 × 16），两层。新位置对每个旧位置打分（64 次乘加）再按权重加值（64 次），两层。
线性：每层每头一张 r×16 的表和一个 r 维的和。加一笔：r×16 + r；读表：同样多。

## 口径

答对率 = 1000 道固定题（生成种子 99，训练批里撞上的行剔除）里答对的比例。页面大读数是两个种子的平均，旁边列两次的值。例题的「模型答」来自种子 1。
