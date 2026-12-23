# multimodal/clip 事实底稿

- [C] Radford 等 2021，Learning Transferable Visual Models From Natural Language Supervision，https://arxiv.org/html/2103.00020
- [算] `scripts/data/multimodal/clip-train.py`（种子 1，批 2、8、32，各 2500 步）→ `public/data/multimodal/clip.json`

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | CLIP 同时训练图像编码器和文字编码器，让一批 N 对里真正配对的图文向量余弦相似度大、N²−N 个错配的小 | 定论 | [C] 2.3 | 开：「maximize the cosine similarity of the image and text embeddings of the N real pairs in the batch while minimizing … the N^2−N incorrect pairings」 | 片、正文 |
| 2 | 损失是相似度矩阵上两个方向对称的交叉熵，相似度乘一个学出来的温度倍数 | 定论 | [C] 2.3 | 开：「We optimize a symmetric cross entropy loss」 | 细究 |
| 3 | 训练数据是从互联网收集的 4 亿对图文 | 定论 | [C] 摘要、2.2 | 开：「400 million (image, text) pairs collected from the internet」 | 片 |
| 4 | 论文用的批大小是 32768 | 定论 | [C] 2.5 | 开：「We use a very large minibatch size of 32,768」 | 细究、小测 |
| 5 | 零样本分类：把各类别的名字或描述过一遍文字编码器，当作分类器；图跟哪句最像就归哪类 | 定论 | [C] 引言 | 开：「synthesizes a zero-shot linear classifier by embedding the names or descriptions of the target dataset's classes」 | 片、细究 |
| 6 | 用整句模板 A photo of a {label}. 比只用类名在 ImageNet 上高 1.3% | 实测（论文） | [C] 3.1.4 | 开 | 细究 |
| 7 | 最好的 CLIP 模型零样本 ImageNet 准确率 76.2%，和原版 ResNet-50 相当，没用 ImageNet 的标注训练样本 | 实测（论文，2021） | [C] 3.1 | 开 | 细究 |
| 8 | 论文自己写的局限：数东西个数这类任务做得差 | 定论（论文说法） | [C] 6 | 开：「CLIP also struggles with more abstract and systematic tasks such as counting the number of objects in an image」 | 正文「哪里会错」 |
| 9 | 本课小模型在 1000 张新图上（浏览器和离线均用 8 位像素）从 48 句里选对：批 2：53.1%（种子 2、3：39.4%、41.1%），批 8：97.5%（98.2%、97.8%），批 32：100%（三次） | 实测（三个种子） | [算] | 推导（测试守着） | 实验 |
| 10 | 没进训练的 6 种组合（300 张），批 32 的模型 100% 选对 | 实测（一个种子） | [算] | 推导（测试守着） | 细究 |
| 11 | 批 2 每图只有 1 个错配。固定 2500 步，批 2、8、32 累计抽取 5000、20000、80000 对，无法分开两种影响 | 数学 | N−1 与步数 × N | 推导 | 正文 |
| 12 | 6 个候选双向均匀猜的平均损失是 ln 6 ≈ 1.79 | 数学 | — | 推导 | 实验 |
| 13 | 每局围绕一张基准图改一个描述属性，独立打乱句子。数字为余弦，底色为行概率，损失取行列交叉熵平均 | 实验定义 | `clip-model.ts` | 推导 | 片、实验 |
