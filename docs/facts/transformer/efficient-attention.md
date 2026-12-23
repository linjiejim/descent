# transformer/efficient-attention 事实底稿

- [G] Ainslie 等 2023，https://arxiv.org/html/2305.13245
- [S] Child 等 2019，https://arxiv.org/html/1904.10509
- [L] Katharopoulos 等 2020，https://arxiv.org/html/2006.16236
- [M] Mistral 7B，https://arxiv.org/html/2310.06825
- [P] Chen 等 2023（位置插值），https://arxiv.org/html/2306.15595
- [O] gpt-oss 模型卡，https://arxiv.org/html/2508.10925
- [算] `src/widgets/transformer/efficient-attention-core.ts`；`scripts/data/transformer/efficient-attention-train.py`

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 分组查询注意力把查询头分组，每组共用一套键头和值头；一组时就是多查询注意力；缓存按组数缩小 | 定论 | [G] | 开：「divides query heads into G groups, each of which shares a single key head and value head」 | 片 `gqa`–`gqasame`，实验一 |
| 2 | 滑动窗口只读最近 W 个；叠层能把信息传得更远（约 k × W）；缓存按窗口大小循环覆盖 | 定论 | [M] | 开 | 片 `win`–`limit`，细究 |
| 3 | 有模型让窗口层和稠密层交替 | 一家的做法 | [O] 2.2 节 | 开：「alternate between banded window and fully dense」 | 片 `mix` |
| 4 | 稀疏注意力按固定花样分解注意力矩阵，从平方降到 O(n√n) | 论文结果 | [S] 摘要和第 4 节 | 开 | 片 `other`、`child`，细究 |
| 5 | 线性注意力用核函数形式，逐个生成时状态大小固定 | 定论 | [L] 第 3 节 | 开：「the cost per time and memory for one prediction is constant」 | 片 `linear`，细究 |
| 6 | 固定大小的状态装得下的细节有限 | 推理 | 固定个数的数容量有限 | 推导 | 片 `price` |
| 7 | 位置插值把位置按比例缩回原窗口范围，之后少量微调 | 一项研究 | [P] | 开：「linearly down-scales the input position indices to match the original context window size」 | 片 `interp`、`tune`，细究 |
| 8 | 24 个位置取回开头符号，12 个模型的正确率（种子 1，各一次） | 实测 | [算] `runs.json` | 推导（测试守着够不到的都低于 20%） | 实验二 |
| 9 | 打分格数、缓存向量数、能传距离 | 数学 | [算]；一层往前 w−1 个（w 含自己） | 推导 | 实验一，细究，小测 |
