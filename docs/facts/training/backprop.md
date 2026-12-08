# 事实底稿：反向传播（`training/backprop`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。来源都在 2026-12-08 由主笔打开读过，条目后附读到的原句（WebFetch 读页面；扫描版 PDF 用 Read 逐页看图）。`代码` 表示这个数由本课的代码当场算出，测试断言同一个数（`src/widgets/training/backprop.test.tsx`、`src/films/training/backprop/film.test.ts`）。

本课的网络：一个输入 x，中间两层各两个 ReLU 神经元（h₁、h₂；g₁、g₂），一个线性输出 ŷ，损失是一个例子上的平方误差 $L = (\hat y - y)^2$。13 个参数，用引擎的张量算子搭（`linear`、`relu`、`mse`），反向就是引擎自己的 `Tensor.backward`。代码在 `src/widgets/training/backprop.ts`。

## 叫法

- 一个数上的「偏导」：损失对这个数的偏导 $\partial L/\partial(\cdot)$，片子和课文都用这个词（不用「梯度」指单个数，「梯度」只在「梯度下降」「梯度检验」里出现）。
- 「上面 / 下面」：网络竖着画，输入在最下面，损失在最上面；「上面传下来的偏导」就是离损失更近的那一步给的。
- 「误差」沿用 `fit/loss`：预测减真实值，$\hat y - y$。
- 「前向」：从输入算到损失的那一遍；「反向」：从损失往回算偏导的那一遍。

## 条目

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 反向传播（本课的用法）：先前向算出各单元的值，再从最上面一层往回，一层层算出损失对每条权重的偏导；1986 年那篇论文说偏导「在两遍里算出」 | 定论 | Rumelhart、Hinton、Williams, "Learning representations by back-propagating errors", *Nature* 323, 533–536（1986-10-09），<https://www.cs.toronto.edu/~hinton/absps/naturebp.pdf>（扫描版，逐页看过）p.534：「For a given case, the partial derivatives of the error with respect to each weight are computed in two passes. We have already described the forward pass … The backward pass which propagates derivatives from the top layer back to the bottom one is more complicated.」 | 开 | 片子 `flip`；正文开头、小结；术语「反向传播」 |
| 2 | 反向时要用到前向算出的一部分中间结果，基本做法是留着；也可以只存一部分、反向时重算（检查点）；不算偏导（只做预测）时可以省下这部分内存。加法的局部斜率恒为 1，本身不必读输入的值，所以不是「每个数都要存」 | 定论 | PyTorch 2.15 Autograd mechanics，<https://docs.pytorch.org/docs/2.15/notes/autograd.html>（检查点：<https://docs.pytorch.org/docs/2.15/checkpoint.html>）：「Some operations need intermediary results to be saved during the forward pass in order to execute the backward pass.」；`torch.no_grad` 文档 <https://docs.pytorch.org/docs/2.15/generated/torch.no_grad.html>：「Disabling gradient calculation is useful for inference, when you are sure that you will not call Tensor.backward().」「It will reduce memory consumption for computations that would otherwise have requires_grad=True.」；Nature 1986 图 5 说明：「the output levels of the units in the intermediate layers during the forward pass are required for performing the backward pass」；Baydin 等（第 13 条）§3.2：「increased storage requirements growing (in the worst case) in proportion to the number of operations in the evaluated function」 | 开 | 片子 `flip`（「留下反向要用的数」）；正文「代价和失效方式」第一条；细究「要算多少遍」 |
| 3 | 一个例子上，均方误差就是平方误差 $(\hat y-y)^2$；它对预测的偏导是 $2(\hat y - y)$，即 2 × 误差 | 定论 | 推导 A；引擎 `mse-backward`（`src/engine/ops.ts`）注释「∂L/∂ŷᵢ = 2(ŷᵢ − yᵢ)/N」，N = 1 | 推导 | 片子 `wrong`、`start`；推演第 2 步；细究式子 |
| 4 | 一个参数的偏导：别的参数不动、只把它变大一点点时，损失变多快；正负号说明往哪边变 | 定论 | `fit` 第 2 条（推导 A，一阶近似）；本课推导 B | 推导 | 片子 `ask`、`start`（「负的，说明预测再大一点，损失会变小」） |
| 5 | 链式法则：往回经过一步，传到下面的偏导 = 上面传下来的偏导 × 这一步的局部导数（这一步的输入动一点，输出动多少） | 定论 | 推导 B | 推导 | 片子 `local`；推演；小结 |
| 6 | ReLU(z) = max(0, z)；z > 0 时斜率 1，z < 0 时斜率 0；z = 0 处没有导数，本课的引擎按 0 算（`relu-backward` 只在输入大于 0 时把偏导加进去） | 定论 | PyTorch 2.15 `nn.ReLU` 文档，<https://docs.pytorch.org/docs/2.15/generated/torch.nn.ReLU.html>：「ReLU(x)=(x)+=max(0,x)」；斜率见推导 C；引擎 `src/engine/ops.ts` 的 `relu-backward` 区段 | 开 + 推导 | 片子 `relu`；推演第 3、5 步；预测题；细究式子 |
| 7 | 加权求和 $z_j=\sum_k w_{jk}h_k+b_j$ 往回：$\partial L/\partial w_{jk} = \partial L/\partial z_j \cdot h_k$，$\partial L/\partial b_j = \partial L/\partial z_j$，$\partial L/\partial h_k = \sum_j \partial L/\partial z_j\cdot w_{jk}$。1986 年论文的式 (6)、(7) 是同样的两条（它记 $x_j$ 为总输入、$y_i$ 为输出） | 定论 | 推导 D；Nature 1986 p.534–535：式 (6)「∂E/∂w_ji = ∂E/∂x_j · y_i」，式 (7)「∂E/∂y_i = Σ_j ∂E/∂x_j · w_ji」，前一句「so taking into account all the connections emanating from unit i we have」；引擎 `linear-backward` 的注释「∂L/∂x = dy · W」「∂L/∂W = dyᵀ · x」「∂L/∂b = Σ_n dy」 | 推导 + 开 | 片子 `three`、`bias2`；推演第 2、4、6 步；细究式子；小测「两条权重」；小结 |
| 8 | 一个数通往几条路（分叉）时，它的偏导是各条路传回来的偏导之和（多元的链式法则） | 定论 | 推导 D(c)；Nature 1986 式 (7)（同上） | 推导 + 开 | 片子 `fork`、`sum`；推演第 4 步；正文；小结 |
| 9 | 一层的偏导算好，下面的参数都接着用，所以往回走一遍就得到全部偏导；论文：「We can therefore repeat this procedure to compute this term for successively earlier layers, computing ∂E/∂w for the weights as we go.」 | 定论 | Nature 1986 p.535（同上）；推导 D | 开 | 片子 `reuse`、`cost`；小测「100 万个参数」；小结 |
| 10 | 一个一个参数拧、每次重算损失（单侧差分，共用一次基准损失）：P 个参数要 P + 1 次损失计算；损失计算的次数随参数个数线性增长，总运算量还取决于一次前向有多贵。中心差分逐参数通常要 2P 次 | 定论 | CS231n *Optimization* 讲义，<https://cs231n.github.io/optimization-1/>：「evaluating the numerical gradient has complexity linear in the number of parameters」「In our example we had 30730 parameters in total and therefore had to perform 30,731 evaluations of the loss function」；中心差分见 [CS231n 梯度检验](https://cs231n.github.io/neural-networks-3/#gradcheck)；推导 E | 开 | 片子 `naive`（13 个参数算 14 遍，100 万个算 1,000,001 遍）；细究「要算多少遍」；小测；小结 |
| 11 | 在理论的运算计数下，用反向模式算一个标量函数（如损失）对全部输入的偏导，工作量是算一遍函数的常数倍，和输入（参数）个数无关。Baydin 等综述的口径（运算计数）：保证小于 6、典型 2 到 3；Griewank 与 Walther §3.3、§4.6 计入内存访问的模型，上界系数在 3–4 之间，并假设有足够的临时存储（2026-12-08 修订：旁白、小测只说「固定几倍」，正文细究保留两种计数口径） | 定论 | Baydin 等（第 13 条）§3.2：「the same computation can be done via reverse mode in m c ops(f), where c is a constant guaranteed to be c < 6 and typically c ∼ [2, 3] (Griewank and Walther, 2008)」（f: Rⁿ → Rᵐ，算损失时 m = 1，式子里没有 n）。[Griewank 与 Walther 原教材](https://nzdr.ru/data/media/biblio/kolxoz/Cs/CsCa/Griewank%20A.%2C%20Walther%20A.%20Evaluating%20derivatives..%20principles%20and%20techniques%20of%20algorithmic%20differentiation%20%282ed.%2C%20SIAM%2C%202008%29%28ISBN%209780898716597%29%28460s%29_CsCa_.pdf#page=107) §4.6，式 (4.21) 与 Rule 8 | 开（综述及教材） | 片子 `cost`（「按理论上的运算计数，算全部偏导只要算一遍损失的固定几倍」）；细究；小测 |
| 12 | 本课网络只数线性层的乘法：前向 8 次（每条权重一次）；反向 14 次（每条权重算自己的偏导一次 8 次，第 2、3 层往下传 6 次，第 1 层的输入 x 不要偏导，引擎跳过）；前向加反向 22 次，是前向的 2.75 倍 | 定论 | `backprop.ts` 的 `weightMultiplies`；推导 E；引擎 `linear-backward` 里 `if (x.requiresGrad)` | 代码 + 推导 | 细究「要算多少遍」 |
| 13 | 反向传播是反向模式自动微分的特例：把反向模式用在「网络的误差作为权重的函数」上；PyTorch 的 autograd 是反向模式的自动微分系统 | 定论 | Baydin、Pearlmutter、Radul、Siskind, "Automatic Differentiation in Machine Learning: a Survey", *JMLR* 18(153), 2018（arXiv 1502.05767v4, 2018-02-05），<https://arxiv.org/pdf/1502.05767> §4.2：「the backpropagation algorithm is only a special case of AD: by applying reverse mode AD to an objective function evaluating a network's error as a function of its weights, we can readily compute the partial derivatives needed for performing weight updates.」；PyTorch Autograd mechanics（同第 2 条）：「Autograd is a reverse automatic differentiation system.」 | 开 | 细究式子末段 |
| 14 | 在 PyTorch 里，训练循环先清梯度；`loss.backward()` 把损失对参与这次计算的、需要梯度的叶张量（可训练参数）的偏导算出并累加进 `.grad`；`optimizer.step()` 才对优化器管理的参数按自己的规则更新 | 定论 | PyTorch 教程 *Optimizing Model Parameters*，<https://docs.pytorch.org/tutorials/beginner/basics/optimization_tutorial.html>：「Backpropagate the prediction loss with a call to loss.backward(). PyTorch deposits the gradients of the loss w.r.t. each parameter.」「Once we have our gradients, we call optimizer.step() to adjust the parameters by the gradients collected in the backward pass.」 | 开 | 片子 `only`；小测「反向传播就是训练算法」；小结 |
| 15 | 「反向传播」这个词有两种用法：1986 年的论文把反复调整权重的整个学习过程叫 back-propagation；也有人只用它指算偏导这一步。Werbos 1988：关于反向传播的争论，一部分是因为这个词的定义不同 | 定论 | Nature 1986 摘要：「We describe a new learning procedure, back-propagation, for networks of neurone-like units. The procedure repeatedly adjusts the weights of the connections in the network so as to minimize a measure of the difference between the actual output vector of the net and the desired output vector.」；Werbos, "Generalization of backpropagation with application to a recurrent gas market model", *Neural Networks* 1, 339–356（1988），<https://gwern.net/doc/ai/nn/rnn/1988-werbos.pdf>（扫描版，看了前两页）p.340：「Debates about backpropagation have been confused, in part, by different definitions of the word.」「Researchers in this field sometimes use the term backpropagation to refer to the second step above, or to all three steps … Rumelhart et al. (1986, Index) appear to refer to all three steps.」；第 14 条（PyTorch 的用法） | 开 | 片子 `wide`；小测「反向传播就是训练算法」的解释；细究「谁发明的」 |
| 16 | 梯度下降的一步：每个参数 ← 参数 − 学习率 × 它的偏导 | 定论 | [fit.md](../fit.md) 第 1 条；引擎 `sgd-step` 区段 | 开 | 片子 `only`；推演第 7 步 |
| 17 | 梯度检验：把算出来的偏导和「拧一下再算」的数值偏导比一比，用来查反向传播的实现对不对；数值偏导简单但近似、算得慢，解析偏导精确、算得快但容易写错 | 定论 | CS231n *Optimization* 讲义（同第 10 条）：「The numerical gradient is simple but it is approximate and expensive to compute.」「The analytic gradient is exact, fast to compute but more error-prone to implement, which is why in practice it is very common to compute the analytic gradient and compare it to the numerical gradient to check the correctness of your implementation. This is called a gradient check.」；CS231n *Neural Networks Part 3*，<https://cs231n.github.io/neural-networks-3/>：「In theory, performing a gradient check is as simple as comparing the analytic gradient to the numerical gradient.」 | 开 | 片子 `todo2`；正文第二节；术语「梯度检验」；「代价和失效方式」第三条 |
| 18 | 偏导给的是起点附近的一阶估计：拧大了可能差很多（不保证误差单调增长，个别段也可能碰巧更近）；浮点下拧得太小也会被舍入吞掉；ReLU 这类运算有折点，跨过折点时原来的局部斜率失效，数值梯度不再等于解析梯度 | 定论 | 推导 F；CS231n *Neural Networks Part 3*（同上）：「Kinks refer to non-differentiable parts of an objective function, introduced by functions such as ReLU」；本课数字见第 28 条 | 推导 + 开 | 片子 `todo2`；正文第二节；实验二的 `LabNote`；「代价和失效方式」第二条；小结 |
| 19 | 沿一条路径往回，每过一层都要再乘上权重和激活函数的斜率，分叉处把各路相加；沿单条路径，因子绝对值都小于 1（或都大于 1）时连乘越来越小（大）；多条路径要先求和，会放大也会互相抵消，所以整层的偏导不一定随层数单调变化 | 定论 | 推导 G | 推导 | 「代价和失效方式」第四条（写成「可能」，详讲在 `training/deep-nets`） |
| 20 | 1986 年 Rumelhart、Hinton、Williams 在《自然》第 323 卷发表 "Learning representations by back-propagating errors"：权重调整的结果是，不属于输入也不属于输出的「隐藏」单元学会表示任务里的重要特征 | 定论 | Nature 1986 摘要：「As a result of the weight adjustments, internal 'hidden' units which are not part of the input or output come to represent important features of the task domain, and the regularities in the task are captured by the interactions of these units.」；页眉「NATURE VOL. 323 9 OCTOBER 1986」 | 开 | 片子 `wide`；细究「谁发明的」 |
| 21 | 1986 年论文自己写明：这种学习过程的变体，由 David Parker 和 Yann Le Cun 各自独立发现 | 定论 | Nature 1986 p.535：「Variants on the learning procedure have been discovered independently by David Parker (personal communication) and by Yann Le Cun³.」，注 3：「Le Cun, Y. Proc. Cognitiva 85, 599–604 (1985).」 | 开 | 细究「谁发明的」 |
| 22 | 反向传播主要因为 Rumelhart 等 1986 年的工作流行开；它在不同时期被不同研究者独立重新发明过 | 主流说法（综述的概括） | Baydin 等（第 13 条）§1：「with a colorful history of having been reinvented at various times by independent researchers (Griewank, 2012; Schmidhuber, 2015). It has been one of the most studied and used training algorithms since the day it became popular mainly through the work of Rumelhart et al. (1986).」；§3.3：「the method has been reinvented several times, such as by Parker (1985), until it was eventually brought to fame by Rumelhart et al. (1986) and the Parallel Distributed Processing (PDP) group.」 | 开 | 片子 `wide`（「让它在神经网络里流行开的那篇论文」）、`earlier`；细究「谁发明的」 |
| 23 | Linnainmaa 1970 年在赫尔辛基大学的硕士论文（题目是把算法的累积舍入误差表示成局部舍入误差的泰勒展开），常被引为最早发表的反向模式自动微分；它针对的是舍入误差，不是神经网络 | 定论（「常被引为最早」是综述的说法） | Baydin 等 §3.3：「Prior to Werbos, the work by Linnainmaa (1970, 1976) is often cited as the first published description of the reverse mode.」；参考文献：「Seppo Linnainmaa. The representation of the cumulative rounding error of an algorithm as a taylor expansion of the local rounding errors. Master's thesis, University of Helsinki, 1970.」；Schmidhuber 页面（第 25 条）：「was first published in 1970 by Finnish master student Seppo Linnainmaa」。校名、年份、论文题目见[赫尔辛基大学馆藏](https://www.finna.fi/Record/helka.9933382303506253)，方法见 [Linnainmaa 1976 §4，Algorithm T](https://papers.baulab.info/papers/also/Linnainmaa-1976.pdf#page=8) | 开（1970 论文馆藏、1976 方法原文及综述；1970 扫描正文未读） | 片子 `earlier`（「更早，就有研究者用类似的倒着求导的办法，算舍入误差」）；细究「谁发明的」 |
| 24 | Werbos 自己的说法：一种更一般的反向传播在 1974 年提出（他的哈佛博士论文 *Beyond Regression*），1981 年用在一个天然气市场模型上 | 定论（是 Werbos 本人的说法） | Werbos 1988（第 15 条）摘要：「This paper will summarize a more general formulation of backpropagation, developed in 1974」「This generalization was applied in 1981 to a model of natural gas markets」；博士论文题目见 Baydin 等的参考文献：「Paul J. Werbos. Beyond Regression: New Tools for Prediction and Analysis in the Behavioral Sciences. PhD thesis, Harvard University, 1974.」 | 开 | 细究「谁发明的」 |
| 25 | Schmidhuber 的说法：现代形式的反向传播最早由 Linnainmaa 1970 年发表，Kelley 1960 年有先驱工作；Werbos 1974 年的论文只有初步的、针对神经网络的讨论，第一次把高效的反向传播用到神经网络上「看来是」Werbos 1982 年；1986 年的论文没有引用这个方法的出处 | 有争议（作者有立场，二手） | Schmidhuber, "Who Invented Backpropagation?"（2014，2020、2022、2025 更新），<https://people.idsia.ch/~juergen/who-invented-backpropagation.html>：「was first published in 1970 by Finnish master student Seppo Linnainmaa」「A precursor of BP was published by Henry J. Kelley in 1960」「This was followed by some preliminary, NN-specific discussion (Werbos, 1974, section 5.5.1)」「The first NN-specific application of efficient BP as above was apparently described by Werbos in 1982」「This experimental analysis of backpropagation did not cite the origin of the method」 | 开 | 细究「谁发明的」（写明是 Schmidhuber 的看法） |
| 26 | 谁该算反向传播的发明者，说法不一：上面三方（Werbos 本人、Schmidhuber、综述）各说了什么见第 22–25 条；课文不下结论，只列各自做了什么 | 有争议 | 第 22–25 条 | 开 | 片子 `earlier`（「反向传播该算谁发明的，到现在说法不一」）；细究标题「还没有定论」 |
| 27 | 本课网络的起始参数：种子 327567 的 `rng` 在 (−1.5, 1.5) 均匀取值、保留两位小数，依次是 a₁ 0.23、a₂ −0.95、c₁ 0.45、c₂ −0.08、v₁₁ 0.3、v₁₂ 0.34、v₂₁ 0.86、v₂₂ 1.4、d₁ 0.46、d₂ −0.35、w₁ −0.78、w₂ 0.39、e 0.41；没有训练过 | 定论 | `backprop.ts` 的 `SEED`、`seeded`、`START` | 代码 | 两个实验的 `Source`；正文 |
| 28 | 实验里的数（输入 1，正确答案 1）：预测 −0.016，损失 1.033；h₂ 的加权求和 −1.030，ReLU 后是 0；出口的偏导 −2.033；g₁、g₂ 加权求和处的偏导 1.586、−0.793；h₁ 的输出收到 0.476 + (−0.682) = −0.206；h₂ 的输出收到 0.539 + (−1.110) = −0.571，过 ReLU 变成 0；偏导为 0 的参数正好 4 个：a₂、c₂、v₁₂、v₂₂；a₁ 的偏导 −0.206；学习率 0.1 走一步后预测 0.499，损失 0.251。拧 a₁：拧 0.01 时偏导估计 −0.00206、实际 −0.00206；拧 1 时估计 −0.206、实际 −0.196。c₂ 的偏导是 0，往上拧过 1.03 以前损失不变，拧 1.5 时损失变化 −0.251 | 定论 | `runBackprop(EXAMPLE)`、`nudge`、`forkShares`、`zeroParams`；`backprop.test.tsx` 逐个断言 | 代码 | 预测题、推演、实验二、正文、细究 |
| 29 | 片子里的数（输入 −1.2，正确答案 1，同一组 13 个参数）：四个隐藏神经元都打开；预测 0.23，损失 0.59（屏幕上 (0.23 − 1)² ≈ 0.59）；出口的偏导 2 × (0.23 − 1) ≈ −1.54；往回一步到 g₂：−1.54 × w₂ (0.39) ≈ −0.60，g₁：−1.54 × (−0.78) ≈ 1.20；g₂ 的特写：加权和 1.28（ReLU 斜率 1，偏导原样 −0.60），v₂₁ −0.60 × 0.17 ≈ −0.10，v₂₂ −0.60 × 1.06 ≈ −0.64，d₂ −0.60，给 h₁ −0.60 × 0.86 ≈ −0.52，给 h₂ −0.60 × 1.40 ≈ −0.84；h₁ 的分叉 1.20 × 0.30 ≈ 0.36，加 −0.52 得 −0.16；13 个参数的偏导列表（两位小数）；学习率 0.1 走一步后损失 0.0076（「零点零一以下」）；一个一个拧 14 遍，100 万个参数 1,000,001 遍。屏幕上每个乘法都按两位小数的因子重算过，和显示的结果一致 | 定论 | `runBackprop(FILM_EXAMPLE)`；`Film.tsx` 的 `FILM_NUMBERS`；`film.test.ts` 断言旁白、字幕和屏幕上的每个数，并断言片子的例子里没有关着的神经元（不替预测题剧透） | 代码 | 片子各章 |
| 30 | 回想题：计算图上倒着走完一遍，每个节点记下的是最后的输出对这个节点的偏导 | 定论 | 引擎 `src/engine/scalar.ts` 的 `backward()` 注释：「Backpropagate from this value: afterwards every node's grad is ∂this/∂node.」；推导 B；OUTLINE `training/autograd`「机器怎么自己求导」 | 开 + 推导 | 回想题（按大纲出，`training/autograd` 合并后要对一遍） |
| 31 | 连到同一个神经元、这一次进来的数一样的两条权重，偏导相同，和两条权重自己的大小无关 | 定论 | 由第 7 条：$\partial L/\partial w_{jk}=\partial L/\partial z_j\cdot h_k$，两条权重的 $\partial L/\partial z_j$ 相同（同一个神经元），$h_k$ 相同，所以乘积相同 | 推导 | 小测「两条权重」 |
| 32 | 1985 年的两项独立工作：Parker 技术报告（MIT Center for Computational Research in Economics and Management Science，TR-47，封面 1985 年 2 月）；Le Cun, "Une procédure d'apprentissage pour réseau à seuil asymétrique", *Proc. Cognitiva 85*, 599–604（1985 年 6 月）。1986 年论文把 Parker 标作私人通信、Le Cun 引为注 3 | 定论 | Codex 核查（2026-12-08）打开：<https://gwern.net/doc/ai/nn/1985-parker.pdf>、<https://yann.lol/LeCun1985.pdf>；Nature 1986 p.535（第 21 条） | 开（核查打开） | 时间线 1985 一项 |
| 33 | 1986 年论文式 (2)、(3)：激活用 sigmoid，误差 $E=\tfrac12\sum_c\sum_j(y_{j,c}-d_{j,c})^2$（前面有 ½）；本课用 ReLU 和不带 ½ 的平方误差，形状一样 | 定论 | Nature 1986 pp.533–534，<https://sabiod.lis-lab.fr/pub/Hinton_etal_inNature1986_backprop.pdf#page=1>（复核重开式 (2)、(3)） | 开 | 细究式子末段 |

## 推导

### 推导 A：平方误差的偏导

$L = (\hat y - y)^2$，$\dfrac{dL}{d\hat y} = 2(\hat y - y)$。课程把 $\hat y - y$ 叫误差（`fit/loss` 第 1 条），所以出口的偏导是 2 × 误差。片子的例子（输入 −1.2，种子 327567）：预测 0.2299915552，$2\times(0.2300-1)\approx-1.5400$，屏幕上写 $2\times(0.23-1)\approx-1.54$；精确计算用未舍入的值（2026-12-08 修订：旧稿的 0.0596、−1.881 是更早一版输入的数）。引擎的 `mse` 对 N 个预测取平均，N = 1 时就是这个式子。

### 推导 B：链式法则一步

设 $u$ 是某一步的输入，$v = f(u)$ 是这一步的输出，损失只通过 $v$ 依赖 $u$。$u$ 变 $\Delta$，$v$ 约变 $f'(u)\Delta$，损失约变 $\frac{\partial L}{\partial v} f'(u)\Delta$，所以 $\frac{\partial L}{\partial u} = \frac{\partial L}{\partial v}\cdot f'(u)$：上面传下来的偏导乘这一步的局部导数。走完整张图，每个节点上留下的就是损失对它的偏导（回想题）。

### 推导 C：ReLU 的斜率

$\mathrm{ReLU}(z)=\max(0,z)$：$z \gt 0$ 时等于 $z$，导数 1；$z \lt 0$ 时恒为 0，导数 0；$z = 0$ 处左右导数是 0 和 1，不可导。所以过 ReLU 时偏导乘 1（原样通过）或乘 0（一点不剩）。

### 推导 D：加权求和往回

$z_j = \sum_k w_{jk} h_k + b_j$。
- (a) $\partial z_j/\partial w_{jk} = h_k$，$\partial z_j/\partial b_j = 1$；$w_{jk}$、$b_j$ 只通过 $z_j$ 影响损失，由推导 B：$\partial L/\partial w_{jk} = \partial L/\partial z_j\cdot h_k$，$\partial L/\partial b_j = \partial L/\partial z_j$。
- (b) $\partial z_j/\partial h_k = w_{jk}$。
- (c) $h_k$ 进了上面每一个 $z_j$。$h_k$ 变 $\Delta$，每个 $z_j$ 变 $w_{jk}\Delta$，一阶近似下损失的变化是各条路之和 $\sum_j \frac{\partial L}{\partial z_j} w_{jk}\Delta$，所以 $\partial L/\partial h_k = \sum_j \partial L/\partial z_j \cdot w_{jk}$（多元函数的链式法则）。
- 一层的 $\partial L/\partial z_j$ 算一次，就同时给出这一层所有权重、偏置的偏导和下面每个数的偏导，下一层接着用，所以往回一遍算完全部（第 9 条）。

### 推导 E：要算多少遍、乘多少次

- 单侧差分：$\partial L/\partial p \approx \frac{L(p+\varepsilon)-L(p)}{\varepsilon}$。$L(p)$ 对所有参数共用，算 1 遍；每个参数各算 1 遍 $L(p+\varepsilon)$。共 P + 1 遍：P = 13 时 14 遍，P = 1,000,000 时 1,000,001 遍。
- 本课网络的线性层：权重数 2（第 1 层，1 → 2）、4（第 2 层，2 → 2）、2（输出层，2 → 1），共 8。前向每条权重乘一次：8。反向（引擎 `linear-backward`）：$\partial L/\partial W = dy^\top x$ 每条权重一次，共 8；$\partial L/\partial x = dy\,W$ 每条权重一次，只在输入需要偏导时算：第 2、3 层 4 + 2 = 6，第 1 层的输入 x 是常数，跳过。反向共 14，前向加反向 22，22/8 = 2.75。只数线性层的乘法，不算加法、ReLU 和损失本身。

### 推导 F：拧得多了为什么对不上

一阶近似 $L(p+\varepsilon) \approx L(p) + \frac{\partial L}{\partial p}\varepsilon$，误差是 $\varepsilon$ 的二阶小量（$L$ 在 $p$ 附近二阶可导时）。所以拧得越小，「偏导 × 拧的量」和真实变化越接近；拧大了，二阶及以上的项不能忽略。ReLU 在折点处不可导，跨过折点时原来的局部斜率可能失效；本课例子里损失在这里也有折点（c₂ 一例，阈值两侧斜率分别约 0 和 −0.571）。注意中间算子不可导不等于整个损失不可导（如 $L=(\max(0,z))^2$ 在 $z=0$ 处左右导数都是 0，仍可导）。本课的 h₂ 加权求和是 −1.03，c₂ 的偏导是 0（第 28 条），在 $c_2$ 往上拧不到 1.03 时 h₂ 一直关着，损失确实不变；拧过 1.03，h₂ 打开，损失开始变，这一段不是偏导能描述的。

### 推导 G：一路乘下去

由推导 B、C、D，最前面一层某个数的偏导，是从损失到它的各条路上「权重 × 激活函数斜率」连乘之后再相加。对**单条路径**：若每一层乘上的数绝对值都不超过某个 $r\lt 1$，乘积随层数按 $r^{\text{层数}}$ 变小；都超过 $r\gt 1$ 按 $r^{\text{层数}}$ 变大。整层的偏导是多条路径之和：两个单元全连接、每条权重 0.75、激活斜率都为 1，从上方传回的偏导均为 1 时，下一层每个偏导是 1.5（路径数使它变大）；两路因子 2 和 −2 又会完全抵消。实际网络里这些数不都一样，所以课文只写「可能变得很小，也可能变得很大」。

## 写法提醒

- 不写「1986 年发明了反向传播」「反向传播之父」。1986 年那篇写成「让它在神经网络里流行开」（第 22 条），并说明论文自己提到 Parker、Le Cun 的独立工作（第 21 条）。
- Linnainmaa 那一条写成「常被引为最早发表的反向模式」（综述的说法），不写「最早」。时间线上的 1970、1974、1985 是各自的动作（硕士论文里算舍入误差、博士论文里更一般的反向传播、Parker 技术报告 TR-47 1985-02 与 Le Cun 1985-06 会议论文各自的独立变体），不是同一技术的发现年份。Schmidhuber 的说法要标明是他的看法。
- 「反向传播只算偏导」要说明是本课（和 PyTorch）的用法，并提另一种用法（第 15 条）。
- 「两三倍」是理论分析的一般情况（第 11 条），不说成「总是」；「不随参数个数增加」指倍数。
- 「偏导为 0 的参数有 4 个」只是这一个例子、这组参数上的结果。
