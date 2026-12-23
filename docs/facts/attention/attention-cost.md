# attention/attention-cost 注意力的代价：事实底稿

数的口径全课一份：`src/widgets/attention/attention-cost.ts`。测试 `attention-cost.test.tsx` 拿公式和引擎的真实运行对过（打分个数、读 q/k/v 的次数、键值和权重矩阵的大小）。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 自注意力每层的计算量随长度平方涨：O(n²·d) | 定论 | https://arxiv.org/html/1706.03762v7 表 1 | 开（表 1 Self-Attention 行） | 片子、正文、细究 |
| 2 | 长度 T、每个位置给各位置打分，矩阵 T×T；因果掩码后要算 T(T+1)/2 个，仍是平方级 | 定论 | 推导 A；掩码见同文 3.2.3 | 推导 | 片子、正文、实验 |
| 3 | 这门课的一层里，打分和加权平均 L·C·T(T+1) 次乘加，和头数无关；注意力线性层 4C²T·L；MLP 8C²T·L；前者在 T = 8C−1 处追平 MLP | 定论（本课的模型和数法） | 推导 A，`src/engine/gpt.ts` | 推导 | 正文、实验、片子 |
| 4 | 生成时各层的键和值会存下来反复用（KV 缓存），占内存 | 定论 | https://arxiv.org/html/2211.05102 「The attention key and value tensors of each layer … must also be stored in memory for the duration of decoding.」 | 开 | 片子、正文、术语 |
| 5 | 有缓存时第 n 步只打 n 个分，累计 n(n+1)/2 | 定论 | 推导 B | 推导 | 片子、小测 |
| 6 | FlashAttention 分块计算精确的注意力，O(N²d) 次浮点运算，额外内存 O(N)，省的是高带宽显存和片上缓存之间的读写 | 定论 | https://arxiv.org/html/2205.14135v2 摘要、定理 1、定理 2 | 开（定理 1「Algorithm 1 returns O=softmax(QK^T)V with O(N²d) FLOPs and requires O(N) additional memory beyond inputs and output」） | 片子、正文、细究 |
| 7 | 因为反向传播里重算，它的浮点运算次数比标准实现略多 | 定论 | 同上 3.2「FlashAttention has higher FLOP count compared to standard attention (due to recomputation in the backward pass)」 | 开 | 细究 |
| 8 | 引擎的实现给每层每头分配整张 T×T 矩阵，只算下三角 | 定论 | `src/engine/ops.ts` causalSelfAttention | 读代码，测试断言 | 实验说明 |

游戏里定的数（不是事实断言，页面写明）：预算 24 GB 和 200 万亿次乘加、权重下限 8000 万、一本书 10 万 token、每个数 2 字节。

## 推导

A. 一层、一段长度 T、宽 C、h 个头（每头 C/h）。因果掩码下第 t 个位置给 t+1 个位置打分，全部相加 T(T+1)/2；每个打分 C/h 次乘加，加权平均时每个值向量再 C/h 次，乘 h 个头得 C·T(T+1)。q、k、v 是 C→3C 的线性层（3C²），输出 C→C（C²），MLP 是 C→4C→C（8C²），各乘 T。令 C·T(T+1) = 8C²T 得 T = 8C−1。
B. 键和值存下后，第 n 步只需新位置的查询和 n 个键打分；求和得 n(n+1)/2。
