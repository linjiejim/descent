# 事实底稿：retrieval/vector-search

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | Lucene 的 BM25：默认 k1 = 1.2、b = 0.75；idf = log(1 + (docCount − docFreq + 0.5) / (docFreq + 0.5)) | 定论 | https://lucene.apache.org/core/10_0_0/core/org/apache/lucene/search/similarities/BM25Similarity.html | 开 | Deeper、`src/engine/bm25.ts` |
| 2 | Karpukhin 等 2020（DPR）：用双编码器为问题和段落学向量，按数据集分别训练，前 20 段准确率在五个测试集中的四个高于 BM25，SQuAD 为 63.2% 对 68.8% | 定论（限其数据集） | https://aclanthology.org/2020.emnlp-main.550.pdf | 表 2 | Deeper |
| 3 | HNSW（Malkov、Yashunin）：基于分层邻近图的近似 K 近邻搜索 | 定论 | https://arxiv.org/abs/1603.09320 | 开（摘要） | Deeper、片子 |
| 4 | Sentence-BERT 训练 BERT 使句向量能用余弦比较；两两过一遍原版 BERT 做相似度搜索代价太高 | 定论 | https://arxiv.org/abs/1908.10084 | 开（摘要） | 片子（专门训练的编码模型） |
| 5 | 本页 BM25 先合并重复查询字。问法与段落没有相同 token 时为 0 | 推导 | 由式子：每一项乘以词频 f，f = 0 时为 0 | 推导 | 正文、实验 |
| 6 | 本课实测：8 问，参考答案进前三：关键词 6、字向量 5、至少一种 7、两种都进 4；「想家了」关键词 0 段、字向量第 8 | 本课实测 | `vector-search-core.ts`，`vector-search.test.tsx` 断言 | 开 | 正文、实验 |
| 7 | 《相思》计算平均时跳过字表外的「豆」「撷」。12 段诗句逐字取自本站语料 `public/data/corpus/`（《全唐诗》版本） | 本课实测 | 同上测试 | 开 | 实验 |
| 8 | 本页比 Lucene 的词频项多乘 k1 + 1，固定倍数不影响排序 | 推导 | https://github.com/apache/lucene/blob/releases/lucene/10.0.0/lucene/core/src/java/org/apache/lucene/search/similarities/BM25Similarity.java#L203-L217 与 src/engine/bm25.ts | 对照 | Deeper |
