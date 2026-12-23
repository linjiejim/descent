# evals/benchmarks 事实底稿

实验数字由 `scripts/data/evals/benchmarks-train.py`（种子固定，每个模型训一次）的记录 `src/widgets/evals/benchmarks-runs.json` 现数，`benchmarks.test.tsx` 断言。每题两个加数都在 0 到 99，原卷和新卷各 100 道，分别有 19 和 20 道含个位数加数。原卷第一题是 30+31=。第二案换写法没掉分，只说明这一次没查出来。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 六个模型的考卷、换写法、新题分数（top 97/98/96，big 89/89/89，mid 76/73/70，small 69/69/71，leak-plain 97/90/76，leak-both 97/97/72） | 本课实验（各一次训练） | 上述脚本与记录 | 推导 | 全课 |
| 2 | GSM1k 照 GSM8k 的风格和难度出 1205 道新题，部分模型正确率最多低 8 个百分点，很多模型（尤其前沿的）过拟合迹象很少 | 定论（该文结果） | https://arxiv.org/pdf/2405.00332 第 3 节、附录 F ：「we observe accuracy drops of up to 8%」「many models, especially those on the frontier, show minimal signs of overfitting」 | 开 | 细究、片子 |
| 3 | 一篇 2025 年论文认为 Chatbot Arena 上一些提供方发布前私测多个版本并可撤下分数，使排名偏高 | 该文的主张 | https://arxiv.org/abs/2504.20879 摘要页：some providers privately test many model variants before release and can withdraw scores | 开（摘要页的归纳；课文只写「一篇论文指出」） | 哪里会错、片子 |
| 4 | Dynabench 让人专门写能骗过当前模型、人能答对的题，动机是模型在标准基准上分高却在简单难例上出错 | 定论（该文做法） | https://arxiv.org/abs/2104.14337 ：「annotators seek to create examples that a target model will misclassify, but that another person will not.」 | 开 | 片子 |
| 5 | 污染：考题进入训练数据，靠记住原题多拿分时会高估新题表现 | 定论 | 本课实验；另见 `pretraining/data` | 推导 | 全课 |
