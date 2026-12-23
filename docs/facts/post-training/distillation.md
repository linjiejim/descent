# post-training/distillation 事实底稿

核实：`开` 实际打开读过；`算` 本仓库代码算出。2026-12-24。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 蒸馏：用大模型（老师）输出的概率分布（软目标）训练小模型；错误答案之间的相对概率带着老师如何泛化的信息（论文例子：宝马被认成垃圾车的概率虽小，仍远大于被认成胡萝卜） | 定论（论文的论点） | https://arxiv.org/abs/1503.02531 | 开 | 片子 bmw，小测 1 |
| 2 | 提高 softmax 温度让目标变软；软目标梯度约缩小 1/T²，和硬标签混用时乘 T² | 定论 | 同上 | 开 | 片子 temp，细究 |
| 3 | 多个老师可以用各自预测分布的算术或几何平均作软目标 | 定论 | 同上 | 开 | 片子 avg，细究 |
| 4 | 同一预训练模型微调出的多个模型可以直接平均权重，常能提高准确率 | 一项研究的结果 | https://arxiv.org/abs/2203.05482 摘要「averaging the weights of multiple models fine-tuned with different hyperparameter configurations often improves accuracy」 | 开 | 片子 soups，细究 |
| 5 | DeepSeek-R1 用老师生成的约 80 万条数据微调开源小模型得到蒸馏版 | 定论（论文自述） | https://arxiv.org/abs/2501.12948v1 §2.4、§5 | 开 | 片子 gen，细究 |
| 6 | 本课记录：老师损失 4.00；30 联最好损失 课本 6.69 / 软标签 4.24；100 联 4.87 / 4.02；300 联 4.20 / 3.90；30 联训到 600 步时照抄比例 课本 75–95%，软标签 0 | 三个种子 | scripts/data/post-training/distillation-run.ts → distillation-numbers.json | 算 | 正文、预测题、实验 |
| 7 | 老师读过全部 913 联训练联句，学生只读其中 30/100/300 联 | 本课做法 | distillation-run.ts | 算 | 正文「差距的一个来源」 |
