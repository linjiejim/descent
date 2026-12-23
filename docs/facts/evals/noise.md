# evals/noise 事实底稿

数字全部由 `src/widgets/evals/noise.ts` 现场算，`src/widgets/evals/noise.test.tsx` 断言。设定（强 71%、弱 70%、只有一个答对的题占 7%）是模拟出来的，页面和片子都写明。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | n 道题独立抽时正确率的标准误是 √(p(1−p)/n)；p≈0.7、n=100 约 4.6 个百分点，题数 4 倍减半 | 定论 | 见 `docs/facts/math/statistics.md`（本课不重讲） | 推导 | 回想、片子 |
| 2 | 两个独立估计之差的标准误是两个方差相加再开根号 | 定论 | 独立随机变量 Var(X−Y)=Var X+Var Y | 推导 | 不配对 |
| 3 | 每题的差 d∈{+1,−1,0}，E[d]=δ，E[d²]=q，方差 q−δ²，标准误 √((q−δ²)/n) | 定论 | 见下 | 推导 | 配对 |
| 4 | 只按分数高低（同分抛硬币）判对的机会：n=100 约 65%，1000 约 88%，2000 约 95% | 推导 | `ruleRight`：独对题数 m 服从 B(n,q)，其中强的独对数服从 B(m,(q+δ)/2q)，求 P(强>弱)+P(平)/2 | 推导 | 押注、正文 |
| 5 | 同一批题评两个模型时，建议用配对的标准误 | 定论 | Miller 2024，https://arxiv.org/html/2411.00640v1 ：「We therefore recommend using the paired version of the standard error estimate wherever practicable.」 | 开 | 细究 |
| 6 | 题目成组时，聚类标准误可以比按独立题算的大 3 倍以上 | 定论（该文的实例） | 同上：「clustered standard errors can be over 3X larger than naive standard errors」 | 开 | 细究（只写「会低估」） |
| 7 | 10 个真实正确率 70% 的模型各考 100 题，最高分的期望约 77% | 推导 | `expectedTop`：最大值的分布是单个二项分布 CDF 的 10 次方 | 推导 | 哪里会错、小测 |
| 8 | 独对 30 / 24、500 题：分差 1.2 个百分点，配对 95% 区间约 −1.7 到 +4.1 | 推导 | `QUIZ_DIFF` | 推导 | 小测 |

第 3 条推导：d² 在只有一个答对时为 1、否则 0，所以 E[d²]=q；Var d = E[d²] − (E d)² = q − δ²。
第 2 条用到两场考试的题互不相干；同一批题时两个分数相关，不配对算法忽略了协方差。
