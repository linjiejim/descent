# 事实底稿：inference/serving

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 批小、序列短时时间主要花在读权重上；加大批量可能几乎不增加单步耗时，计算或缓存读写成为瓶颈后收益会变 | 定论（该文分析条件下） | Pope 等 2022 https://arxiv.org/html/2211.05102（"At small batch sizes and sequence lengths, the time to load weights dominates"；"smaller batch sizes also result in worse MFU"） | 开 | 片子、正文 |
| 2 | 以整个请求为单位组批时，先做完的请求仍要等整批交付完整结果、释放位置，新到的请求要等当前这批全部做完 | 定论 | Yu 等，Orca，OSDI 2022，摘要和 §1 https://www.usenix.org/system/files/osdi22-yu.pdf | 开 | 片子、正文 |
| 3 | Orca 提出按迭代调度：调度器每次只让模型走一步，之后重新决定批里有谁 | 定论 | 同上 | 开 | 片子、正文、Deeper |
| 4 | KV 缓存的内存限制同时服务的请求数；vLLM 论文测到它比较的系统里缓存内存只有 20.4%–38.2% 装着实际的 token 状态，PagedAttention 把缓存分块存放，报告吞吐提高 2–4 倍（和其比较的系统比） | 定论（该文实验条件下） | Kwon 等 2023 https://arxiv.org/html/2309.06180 | 开 | 片子、Deeper |
| 5 | 本课的耗时模型（30 + 10n 毫秒一步）和请求队列是编的；假设逐字发送，首字等待含排队和第一步。默认队列下静态批（有人就开）33.6、连续批 50.5 token/s，平均首字等待 800 和 204 ms；批满 1 个时单个请求 25 token/s，8 个时约 9。连续批上限从 4 调到 6，平均首字等待从 204.2 降到 96.2 ms | 示意 | `serving-core.ts`、`serving.test.tsx` | 推导 | 正文、实验 |
| 6 | 长度相同、同时到达的请求，静态批和连续批结果一样（本课模型里） | 数学 | 推导：同一批同时做完，没有先空出的位置。一般还要看请求顺序和能否及时补位 | 推导 | 押注、实验 |
