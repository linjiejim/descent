# training/debugging 事实底稿

来源核实日期 2026-12-08（修订时对 Karpathy、CS231n 两页重新打开核对）。「开」附读到的原句；「推导」见下；「代码」指数字由 `src/widgets/training/debugging.ts` 的某个设置算出，`debugging.test.tsx` 断言。

来源链接：[Karpathy, A Recipe for Training Neural Networks](https://karpathy.github.io/2019/04/25/recipe/)；[CS231n, Neural Networks Part 3](https://cs231n.github.io/neural-networks-3/)（节：Sanity checks、Loss function、Train/Val accuracy）；[CS231n, Neural Networks Part 1](https://cs231n.github.io/neural-networks-1/#actfun)；[Prechelt, Early Stopping — But When?](https://page.mi.fu-berlin.de/prechelt/Biblio/stop_tricks1997.pdf)；[Adam，arXiv 记录](https://arxiv.org/abs/1412.6980)（论文 [PDF](https://arxiv.org/pdf/1412.6980)，ICLR 2015）；[Goodfellow 等《Deep Learning》§5.2–5.3、§7.8](https://www.deeplearningbook.org/)；[Glorot & Bengio 2010](https://proceedings.mlr.press/v9/glorot10a.html)；[He 等 2015](https://arxiv.org/pdf/1502.01852)。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 训练神经网络常常不报错，只是悄悄训得差一点（常见经验） | 常见经验 | Karpathy §2：“Neural net training fails silently”；“Most of the time it will train but silently work a bit worse.” | 开 | 旁白 `hook`，小结 |
| 2 | 若最后一层初始化得对，softmax 分类器在初始化时的损失应约为 −log(1/类别数) | 常见经验 | Karpathy §2：“if you initialize your final layer correctly you should measure `-log(1/n_classes)` on a softmax at initialization.” CS231n Sanity checks：“we would expect the initial loss to be 2.302, because we expect a diffuse probability of 0.1 for each class”（前提：不含正则项的数据损失，原文 “set regularization strength to zero”） | 开 | 旁白 `start` `init`，小测，「哪里会错」 |
| 3 | 对每个点都给每类同样的概率（k 类各 1/k）时，平均交叉熵 = ln k，与各类占多少无关；二分类是 ln 2 = 0.693 | 定论 | 数学 | 推导 | 全课 |
| 3b | 若改成按类别比例 pᵢ 给每个点概率，平均交叉熵 = −Σ pᵢ ln pᵢ；90% / 10% 时 0.32508 | 定论 | 数学（`python: -(.9*ln.9+.1*ln.1)`） | 推导 | 「哪里会错」 |
| 4 | 起点差得远，值得先查初始化、标签、损失的写法（也可能是别的原因，如 #3 的前提不成立；二分类上 2.3 也能出现：给每个点的真类概率约 0.1） | 常见经验 | CS231n Sanity checks：“Make sure you're getting the loss you expect when you initialize with small parameters”；推导：真类概率 0.10026 时每点损失 2.3 | 开 + 推导 | `init`，小测 |
| 5 | 排查步骤里有「先拿很少的点过拟合」：Karpathy 的顺序是先看数据，再查初始化处的损失、拟合少量样本、核对预测和标签，后面还有依赖检查；本课「再看曲线形状」是本课自己的顺序 | 常见经验 | Karpathy §1–2：“Overfit a single batch of only a few examples (e.g. as little as two).” | 开 | `<Deeper>` |
| 6 | 学习率高时损失下降快但停在更差的值；低时改善近似线性、慢（示意曲线，不是定律） | 主流解释（经验描述） | CS231n Loss function：“Higher learning rates will decay the loss faster, but they get stuck at worse values of loss.”；“With low learning rates the improvements will be linear.” | 开 | `shape` `slow` `big`，课文限定「这份数据、这个网络」 |
| 7 | 学习率设得太高时，可能有相当比例的 ReLU 神经元对整个训练集都不激活（死掉） | 主流解释 | CS231n Part 1：“as much as 40% of your network can be dead (i.e. neurons that never activate across the entire training dataset) if the learning rate is set too high.” | 开 | `dead`，旁白写「可能」 |
| 8 | ReLU(x)=max(0,x)：x<0 时导数 0，x>0 时导数 1，x=0 处导数不存在；本课引擎在输入 ≤0 的分支反向系数取 0（`src/engine/ops.ts` `relu`：只有 `x.data[i] > 0` 才把梯度传回输入）。所以一个神经元对所有训练点输出都是 0 时，反向经过这个 ReLU，往前一层的这部分梯度是 0（输出端收到的梯度可以非零；Adam 的历史动量、前层输出的变化也可能让它以后重新启动） | 定论 + 代码 | 推导 + 代码 | 推导 | `dead`，术语「死掉的 ReLU」 |
| 9 | 训练和验证准确率的差距反映过拟合程度（讲义说的是准确率；本课看的是损失） | 常见经验 | CS231n Train/Val accuracy：“The gap between the training and validation accuracy indicates the amount of overfitting.” | 开 | `over` 只描述现象，不引此句下结论 |
| 10 | 提前停止：用验证集发现过拟合开始，在收敛前停止训练；做法是观察到回升后采用此前最好的权重，实际验证曲线常有多个局部低点 | 定论 | Prechelt 摘要：“Validation can be used to detect when overfitting starts during supervised training of a neural network; training is then stopped before convergence to avoid the overfitting (early stopping).”；§1.3 讨论多个局部最小 | 开 | `early`，术语 |
| 11 | 本课用 Adam（Kingma & Ba，2014 年提交 arXiv，ICLR 2015）训练；更新量是学习率乘上经一阶、二阶矩处理的梯度项，所以学习率是「放大或缩小更新量的系数」，不是每步实际挪动的长度 | 定论 | Adam 论文 Algorithm 1、§2.1 | 开 | `<Source>` 说明，上屏 `学习率：更新量的系数`，小测二 |
| 12 | 实验数据：`spirals(600, 0.08, rng(3))`，前 400 训练、后 200 验证；训练集两类各 200，验证集各 100 | 代码 | `DATA_RECIPE`；测试断言 | 代码 | 全课 |
| 13 | 学习率 0.005、每个隐藏层 16、600 步：起点 0.698，最后训练 0.030、验证 0.072，死神经元 3 和 1（训练结束时，对所有训练点输出 0；同种子的一次对照，不是「正常训练的标准」） | 代码 | `RECIPE` | 代码 | `init`，片子 |
| 14 | 学习率 0.0003、600 步：训练损失 0.698 → 0.608，仍在降 | 代码 | `FILM_SETUPS.slow` | 代码 | `slow` |
| 15 | 学习率 0.1：第 1 步训练损失 0.915，最后 0.202，死神经元 9 和 11（训练结束时） | 代码 | `FILM_SETUPS.big` | 代码 | `big` `inside` |
| 16 | 每个隐藏层 2 个神经元（学习率 0.01）：训练 0.617、验证 0.627；两条线挨得近、停在高处，说明这一次训练点也没拟合好，窄是一个原因，不是唯一原因（病历三宽 16 也能得到两条一起走平的高曲线） | 代码 | `FILM_SETUPS.small`；《Deep Learning》§5.2 以训练误差压不下来描述欠拟合 | 代码 + 开 | `under` |
| 17 | 学习率 0.01、每个隐藏层 32、1000 步：每 10 步量一次，验证损失第 170 步最低 0.070（每步都量最低在第 166 步，0.06957），最后 0.158，最后训练 0.019；两线均有局部波动；总体回升的是验证线，训练线从 0.698940 总体降到 0.019459（验证线第 180→190 步曾从 0.07135 降到 0.07057） | 代码 | `RESCUE_START` | 代码 | `minstep`，课文 |
| 18 | 20 个训练点、学习率 0.005、每个隐藏层 16、300 步：训练 0.010，验证最低 0.675（第 30 步），最后 3.685，是 ln 2 的 5.32 倍；验证准确率仍是 70%（最后），第 30 步是 48%。交叉熵逐点算 −ln(真类概率)，少数很有把握的错答就能抬高均值，损失和准确率不是一回事 | 代码 + 推导 | `TINY`（`tinyAcc`、`tinyRatio`） | 代码 | 预测题 |
| 19 | 标签打乱的 20 个点：训练也能降到 0.063，验证最低 0.697 | 代码 | `TINY_SHUFFLED` | 代码 | `<Deeper>` |
| 20 | 五份病历各自的数字（验证最低步用未取整的损失值找：病历三是第 170 步，0.69315 在 5 位小数下第 90 步起就已出现，所以快照单独存 `valMinStep`） | 代码 | `CASES`，表见课文 `<Deeper>`；`snapshot.ts` | 代码 | 课文 |
| 21 | 默认设置只改一项：步数 200 → 验证 0.072；学习率 0.002 → 0.077；每个隐藏层 4 个 → 0.420（没达标）。步数按 50 一档，没有 170 | 代码 | `snapshot.ts` 的 `fixSteps` `fixLr` `fixSmall`，`STEP_RANGE` | 代码 | 课文 |
| 22 | 同一网络学习率 0.03 的一次最后训练损失 0.235，0.05 的一次 0.023 | 代码 | `lr03` `lr05` | 代码 | `<Deeper>` |
| 23 | 类别数 k、对每个点都给每类 1/k 时起点 = ln k；ln 10 ≈ 2.3 | 定论 | 推导（同 #3） | 推导 | 小测、「哪里会错」 |
| 24 | 回想题：经过很多层后，信号或梯度的典型大小可能被反复缩小或放大，初始化先把起始的尺度设在合适的范围（线性层的增益因方向而异，激活也会改变尺度，所以只说典型大小） | 主流解释 | Glorot & Bengio 2010 讨论层雅可比的奇异值；He 等 2015 §2.2 在特定假设下比较前向、反向的统计尺度 | 开 | `<Recall>` |
| 25 | 用验证集选步数或设置，验证集上的成绩会偏乐观，最后另留测试点 | 定论 | 《Deep Learning》§5.3（验证集用来选超参数，测试集估计泛化误差） | 开 | 「哪里会错」 |
| 26 | 本课「救一个网络」的卡片存的是这次的设置（四个旋钮）和成绩（验证损失、准确率、训练损失），不是权重 | 代码 | `RescueLab.keptState`，`RescueWithCard` | 代码 | 课文开头、旁白 `rescue` |
| 27 | 实验里诊断提示的启发式，按顺序检查，命中第一条就报：①训练损失全程最高点在前 20 步以内，且比第 0 步高出 0.1 以上（严格大于）；或最后一步训练损失与 ln 2 差的绝对值 < 0.01（严格小于）；②验证最低 > ln 2 − 0.01 且最后训练损失 < ln 2 − 0.02；③最后验证损失 − 验证最低 > 0.03 且最后训练损失 < 验证最低；④最后训练损失 > 0.3 且最后 100 步降幅 < 0.02（降幅 = 倒数第 101 步 − 最后一步；训得不足 100 步时从第 0 步算起）；⑤最后训练损失 > 0.1 且降幅 ≥ 0.02。五份病历的答案是固定的（`c.cause`），不走这套规则 | 代码 | `diagnose`，`NEAR_CHANCE` `TURNED_UP` `STILL_FALLING` `TAIL` | 代码 | 课文 `<Deeper>` |
| 28 | 片子里乱标签那次（学习率 0.01、每个隐藏层 32、600 步、训练标签打乱）：最后训练损失 0.585，验证损失最低 0.699（始终没低于 ln 2 = 0.693） | 代码 | `FILM_SETUPS.bug`（Codex 复核实算） | 代码 | `bug` |

## 推导

- #3：交叉熵 = −Σ y log p；每点真类概率都是 1/k，所以每点损失 = −ln(1/k) = ln k，平均也是 ln k，与各类占多少无关。k=2：ln 2 ≈ 0.6931；k=10：2.3026。
- #3b：若每点按比例给概率（真类是 i 的点给 pᵢ），平均损失 = −Σ pᵢ ln pᵢ；90/10：−(0.9 ln 0.9 + 0.1 ln 0.1) = 0.0948 + 0.2303 = 0.3251。
- #4：二分类、每点真类概率 0.10026 时损失 = −ln 0.10026 ≈ 2.3。
- #18：3.68511 / 0.693147 = 5.3165。
- 诊断规则的阈值（#27）是这份数据和网络上的经验规则，不是通用判据，课文已写明。
