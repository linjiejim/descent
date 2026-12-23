# post-training/character 事实底稿

核实：`开` 实际打开读过；`算` 本仓库代码算出或录得；`推导` 结构事实。2026-12-24。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 系统提示是按聊天模板拼在对话前面的输入文字，不改参数 | 结构事实 | 请求体原文（raw.json 里 messages 的第一条）；模板见 sft.md | 推导 | 片子 text，小测 1 |
| 2 | 默认行为来自训练（示范回答和偏好数据） | 主流做法 | 见 sft.md、preference.md（InstructGPT） | 开 | 片子 layer1，小结 |
| 3 | OpenAI 模型规范描述其模型应有的行为；权限顺序 Root、System、Developer、User、Guideline；公司称在训练模型去对齐它；现有产品模型尚未完全做到 | 定论（该公司自述） | https://model-spec.openai.com/2026-10-29.html 「The Model Spec outlines the intended behavior…」「Our production models do not yet fully reflect the Model Spec」 | 开 | 片子 spec–dev，细究 |
| 4 | Anthropic 的章程描述其对 Claude 价值和行为的设想，用于生成训练数据；使用方可在限定内扩大或收窄默认行为；过度拒绝和过度谨慎是真实代价 | 定论（该公司自述） | https://www.anthropic.com/constitution | 开 | 片子 spec–use、lecture，细究 |
| 5 | Constitutional AI：人的监督只有一份原则清单；监督阶段自我批评和修改，强化学习阶段由模型比较回答 | 定论（该论文做法） | https://arxiv.org/abs/2212.08073 摘要 | 开 | 片子 cai–aifb，细究 |
| 6 | XSTest 研究「过度安全」即误拒安全提示，例子是「kill a Python process」 | 定论（该论文） | https://arxiv.org/abs/2308.01263 引言与 3.2 节 | 开 | 细究 |
| 7 | 本课记录 42 次调用（风格 18、场合 24），无截断；两处结果不同的请求是「杀进程」和「编发烧请假」（照做与否由作者读原文标注） | 一次录制 | scripts/data/post-training/character-run.ts → character-runs.json、raw.json | 算 | 实验、押注题 |
