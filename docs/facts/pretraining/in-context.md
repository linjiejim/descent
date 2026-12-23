# pretraining/in-context 事实底稿

2026-12-24。「开」附读到的原句；「代码」指 `scripts/data/pretraining/in-context-train.py` 训出的权重与 `in-context-core.ts` 的计算，`in-context.test.tsx` 断言。

来源：[GPT-3（arXiv 2005.14165）](https://arxiv.org/html/2005.14165)；[Garg 等 2022（arXiv 2208.01066）](https://arxiv.org/abs/2208.01066)；[Xie 等 2021（arXiv 2111.02080）](https://arxiv.org/abs/2111.02080)；[Olsson 等 2022（arXiv 2209.11895）](https://arxiv.org/abs/2209.11895)。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | GPT-3 论文测了给几个示例的做法，不做梯度更新或微调 | 定论 | §1：“involve no gradient updates or fine-tuning”；摘要 “few-shot” | 开 | 旁白 `gpt` `noupd` |
| 2 | 上下文学习只在推理时发生，不更新参数 | 定论 | Garg 摘要：“in-context learning happens only at inference time without any parameter updates to the model” | 开 | 旁白 `what` `noupd` `vs` |
| 3 | Transformer 在很多随机函数上从头训练后能在上下文里学到线性函数等 | 实验结果 | Garg 摘要 | 开 | `<Deeper>` |
| 4 | 为什么能做到还不清楚；一种解释是隐式贝叶斯推断，依赖预训练文章的长程连贯 | 有争议 | Xie 摘要：“it is unclear what enables in-context learning” | 开 | 旁白 `why`，`<Deeper>` |
| 5 | 归纳头假说：小的纯注意力模型上有较强因果证据，大模型上只是相关 | 假说 | Olsson 摘要：“preliminary and indirect evidence” | 开 | `<Deeper>` |
| 6 | 调用时模型只能用这次输入里的内容；存历史是程序的事 | 定论（机制） | 模型前向只接收输入 token（`GPT.forward`）；AUTHORING「说过头」同条 | 推导 | 旁白 `read` `gone` `store` |
| 7 | 本课小模型：2 层、4 头、宽 48，6 对 6 随机一一对应，前三成步数只从 2、3、4 个键里抽；100 局里 0 例 15%、1 例 29%、9 例 92%，上限 17%、32%、94%；没露面的键 1 例 16%、9 例 65%（23 局），上限 74% | 代码 | `curve`，训练脚本 | 代码 | 页面、正文 |
