# 事实底稿：frontier/ai-for-research

写于 2026-12-24。`开` 表示打开正文读到。归类「人 / 模型 / 程序」是本课对正文的读法。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | FunSearch 的输入是打分（evaluate）函数和初始程序，常加骨架；语言模型依得分高的程序写新程序；评估器运行打分 | 定论 | https://www.nature.com/articles/s41586-023-06924-6 （Methods「Specification」等） | 开 | 卡 1 |
| 2 | 8 维帽子集找到 512 个点，超过此前已知；研究者读代码发现一种对称性并手工写出构造；论文说适合有高效评估器、分数信号丰富、可给骨架的问题，定理证明不在此列 | 定论 | 同上（Results、Discussion：「we were able to inspect the code…」「manually construct」） | 开 | 卡 1、Quiz（装箱） |
| 3 | 2024 年 IMO：为单独考查解题能力，五道非几何题由专家手工改写成 Lean，另一次实验自动改写成功 P1、P2、P6；AlphaProof 解 P1、P2、P6，AlphaGeometry 2 解 P4，共 28/42；Gemini 生成候选答案（k=500），AlphaProof 排除；Lean 验证证明；计算花了多天 | 定论 | https://www.nature.com/articles/s41586-025-09833-y （Nature 2025，Methods「Problem formalization」「Answer guessing」） | 开 | 卡 2、Deeper |
| 4 | Virtual Lab：人写议题和项目说明并给高层反馈；模型代理决定做纳米抗体、从已有的改起、选 ESM / AlphaFold-Multimer / Rosetta；脚本由代理从头写；程序按加权分数排序，4 组各取前 23 个，共 92 个，2 个对 JN.1 或 KP.3 结合改善；实验由几位作者完成；设计流程文本按空格分词（含代码和复制文本），人输入 1596 / 124058 ≈ 1.3%，不衡量贡献 | 定论 | https://www.nature.com/articles/s41586-025-09442-9 （摘要、作者贡献，筛选见 Fig. 3、Methods）；https://www.biorxiv.org/content/10.1101/2024.11.11.623004v1.full （正文） | 开（Nature 版正文看不到，过程细节读的是预印本） | 卡 3 |
| 5 | The AI Scientist：用研讨会主题提示；模型提想法、写实验代码，程序执行并记录结果，模型据此写论文；各阶段人工筛选，选 3 篇投稿；1 篇评审分 6、7、6，过平均录用线，按事先约定撤稿；自评无一篇够 ICLR 主会；失败模式含引文不准；该研讨会录用率 70%，主会 32% | 定论 | https://www.nature.com/articles/s41586-026-10265-5 （Nature 2026） | 开 | 卡 4、Deeper |
| 6 | A-Lab：按稳定性等条件从计算数据库筛目标；文献训练的模型给配方；机械臂称料加热测 XRD；ML 模型分析衍射并自动精修；事后人工复核；连续 17 天 | 定论 | https://www.nature.com/articles/s41586-023-06734-w | 开 | 卡 5 |
| 7 | 2026-01 作者更正：原「新颖」意指对预测平台是新的、不一定科学上新；人工复核确认 40 项报告成功中的 36 项，4 项不能确定 | 定论 | https://www.nature.com/articles/s41586-025-09992-y | 开 | 卡 5、Quiz |
| 8 | Leeman 等（PRX Energy 2024）认为该工作没有发现新材料 | 这是他们的结论，有争议 | https://journals.aps.org/prxenergy/abstract/10.1103/PRXEnergy.3.011002 （摘要全文） | 开（摘要） | 卡 5（写明是他们的看法） |
| 9 | AlphaEvolve 找到 48 次乘法的 4×4 复数矩阵乘法算法（两层 Strassen 为 49）；用户提供初始程序和评估代码；2025 年另有只用有理系数的 48 次算法 | 定论 | https://arxiv.org/abs/2506.13131 ；https://arxiv.org/abs/2506.13242 （摘要） | 开 | Deeper |
| 10 | 形式语言规定符号的组合规则。Lean 另有证明检查程序，只保证写进去的命题得证，题目改写错了不会发现 | 推导（形式验证的定义） | 同 3、https://web.stanford.edu/class/cs103/lectures/15/Lecture%20Slides.pdf | 推导 | Deeper |

说明：第 8 条只读了摘要，课文只写「他们认为」，不写得更宽。
