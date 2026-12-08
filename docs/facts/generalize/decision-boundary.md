# 事实底稿：决策边界与特征（`generalize/decision-boundary`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。打开核实的条目附有原句或节号。「推导」条目也可用本课代码复算，来源栏注明入口。主要测试见 `src/widgets/generalize/decision-boundary.test.tsx`、`src/films/generalize/decision-boundary/film.test.ts`。

来源简称：

- **Grosse**：Roger Grosse，CSC311 Fall 2020 讲义 *Lecture 3, Part 1: Linear Classification*，<https://www.cs.toronto.edu/~rgrosse/courses/csc311_f20/readings/L03a%20Linear%20Classifiers.pdf>（PDF，逐页读）。
- **CS231n**：Stanford CS231n 课程笔记 *Linear classification*，<https://cs231n.github.io/linear-classify/>，「Interpreting a linear classifier」一节。
- **sklearn**：scikit-learn 用户指南 1.1 Linear Models，<https://scikit-learn.org/stable/modules/linear_model.html>：§1.1.11 Logistic regression、§1.1.16 Polynomial regression: extending linear models with basis functions。
- **DL 书**：Goodfellow、Bengio、Courville，*Deep Learning*（MIT Press 2016），第 6 章 Deep Feedforward Networks，<https://www.deeplearningbook.org/contents/mlp.html>（正文第 165–166 页的引言，§6.1 Example: Learning XOR）。
- **d2l**：Zhang 等，*Dive into Deep Learning*：§2.6.2.1 Polynomial Curve Fitting，<https://d2l.ai/chapter_linear-regression/generalization.html>；第 1 章 Introduction 的「The Essence of Deep Learning」，<https://d2l.ai/chapter_introduction/index.html>。
- **PyTorch**：`torch.nn.Sigmoid` 文档，<https://docs.pytorch.org/docs/2.15/generated/torch.nn.Sigmoid.html>。

## 条目

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 定好权重以后，分类器把输入空间分成判为一类的区域和判为另一类的区域，两者的交界叫决策边界（两类时，权重全相同则两类分数处处相差同一个常数，打平点集为空或整个平面，预测恒定，没有边界）；线性分类器的决策边界是 $\mathbf w^\top\mathbf x+b=0$ 那些点，二维时是一条直线（更高维是超平面）。一般地，边界是预测类别发生切换的地方；两类、取分数高的那一类、两侧类别确实不同时，它就是两类分数相等的那些点（三类以上，打平处不一定是切换处：分数 (1,1,2) 前两类打平，仍判第三类） | 定论 | Grosse §3.1：「Once we've chosen the weights w and bias b, we can divide the data space into a region where the points are classified as positive (the positive region), and a region where the points are classified as negative (the negative region). The boundary between these regions, i.e. the set where wᵀx + b = 0, is called the decision boundary.」「When we plot examples in two dimensions, the hyperplanes are actually lines.」 | 开 | 片子 `boundary`、`linear`；正文、小结；术语「决策边界」 |
| 2 | 线性分类器给一类打的分，是输入的加权和（再加偏置）：每一类的分数都是输入的线性函数 | 定论 | CS231n：「a linear classifier computes the score of a class as a weighted sum of all of its pixel values」「each class score is a linear function over this space」；Grosse §2：$w_1x_1+\dots+w_Dx_D+b=\mathbf w^\top\mathbf x+b$ | 开 | 片子 `linear`（「加权和，再加一个常数」）；正文细究 |
| 3 | 两类各一个分数、取大的那一类时，两类分数的打平点集是 $(\mathbf w_1-\mathbf w_0)\cdot\mathbf x+(b_1-b_0)=0$：只要两类的权重不完全相同，打平点集就是一条直线，也是决策边界；权重相同时分数之差是常数，打平点集为空或遍布平面，类别不会翻转，没有决策边界 | 定论 | 推导 A | 推导 | 片子 `boundary`、`linear`；正文细究；小结 |
| 4 | 在两类的边界上两类分数相等，softmax 给出的两个概率各 0.5；两个分数相等时，不管分数本身多大，两个概率都相等 | 定论 | 推导 B | 推导 | 片子 `boundary`（「概率各是一半」）；回想题 |
| 5 | 两类时 softmax 给第 1 类的概率是 $1/(1+e^{-(s_1-s_0)})$，就是逻辑回归用的 logistic 函数，也叫 sigmoid | 定论 | 推导 B；sklearn §1.1.11：「In this model, the probabilities describing the possible outcomes of a single trial are modeled using a logistic function.」§1.1.11.1：$\hat p(X_i)=\operatorname{expit}(X_iw+w_0)=\frac{1}{1+\exp(-X_iw-w_0)}$；PyTorch：「Applies the Sigmoid function element-wise.」$\text{Sigmoid}(x)=\sigma(x)=\frac{1}{1+\exp(-x)}$ | 开 | 正文细究 |
| 6 | 训练改的是权重和常数（偏置）。权重之差换方向，直线转；权重之差不变、两类常数之差变，直线平移；权重之差这个向量和直线垂直 | 定论 | 推导 A 核实这一断言；CS231n 谈的是某一类分数等于零的那条线，只作类比：「as we change one of the rows of W, the corresponding line in the pixel space will rotate in different directions. The biases b, on the other hand, allow our classifiers to translate the lines.」 | 推导 | 片子 `turn`（「训练改的是权重和这个常数……会转、会挪，可它弯不了」）；正文细究 |
| 7 | 训练只改权重和偏置，不改分数的式子，所以只用 x₁、x₂ 时，训练到哪一步，边界都是一条直线，或（两类权重恰好相同时）没有边界、恒判一类 | 定论 | 推导 A；代码：`trainModel` 只更新 `Linear` 的 W 和 b；片子回放的快照（第 0、2、4、8、16、40、600 步）都是直线 | 推导 | 片子 `turn`、`longer`；正文「代价」第 4 条；小测二的提示 |
| 8 | 能用一个线性的决策边界把训练数据全分对，就叫线性可分；不是所有数据都线性可分 | 定论 | Grosse §3.1：「If it's possible to choose a linear decision boundary that correctly classifies all of the training cases, the training set is said to be linearly separable. As we'll see later, not all training sets are linearly separable.」 | 开 | 片子 `sep`；正文；小结；术语「线性可分」 |
| 9 | 直线一侧的区域是凸的：同一侧的点，它们的加权平均（被它们围起来的地方）也在这一侧；所以若一类的点落在另一类点的凸包里，就没有直线能把两类分开 | 定论 | Grosse §5.1：「In data space, the positive and negative regions are both convex. Both regions are half-spaces」「if inputs x⁽¹⁾,…,x⁽ᴺ⁾ are all in the positive region, then any weighted average must also be in the positive region.」§5.2 用同样的论证证明 XOR 不是线性可分；推导 C | 开 | 正文细究「为什么这份圆环没有一条直线分得开」 |
| 10 | 本课的圆环：每个内圈点都在外环点的凸包里，所以不是线性可分 | 定论 | 代码：测试 `every inner point lies inside the polygon the ring's points make` 逐点检查；推导 C | 推导（代码：见来源列的文件、函数和测试；核查者独立重算同一数） | 片子 `anyline`、`sep`（「这一份不是」）；正文细究 |
| 11 | 特征：模型拿到的那几个数。可以是原样的输入（讲义把输入的各个数就叫 features），也可以是从输入算出来的数（基函数、特征表示） | 定论 | Grosse §2：「each input is given in terms of D scalar values, called input dimensions or features」；§5.3：「in place of z = wᵀx + b, we use z = wᵀφ(x) + b, where φ(x) = (φ₁(x), …, φ_D(x)) is a function mapping input vectors to feature vectors.」；DL 书第 6 章引言：「We can think of φ as providing a set of features describing x, or as providing a new representation for x.」 | 开 | 片子 `feat`；正文；小结；术语「特征」 |
| 12 | 用从输入算出来的特征（比如多项式项）训练线性模型，模型对权重（对特征）仍是线性的，对原输入不再是线性的；这样做保留线性方法的快，又能拟合多得多的数据 | 定论 | sklearn §1.1.16：「One common pattern within machine learning is to use linear models trained on nonlinear functions of the data. This approach maintains the generally fast performance of linear methods, while allowing them to fit a much wider range of data.」「The (sometimes surprising) observation is that this is still a linear model」「the model is linear in w」；d2l §2.6.2.1：「is nonlinear in x, yet linear in the weights」 | 开 | 片子 `cutplane`（每类分数是加权和加常数）、`bent`；正文细究；小测二；小结 |
| 13 | 加 x₁² + x₂² 当第三个特征：把它当高度，内圈抬得低、外环抬得高；一个平面（课文和片子叫它「隔板」，免得和原来的输入平面混用一个词）高度 = c + k·x₁ 切过去，从正上方看是圆 $(x_1-k/2)^2+x_2^2=c+k^2/4$；倾斜挪圆心、改半径（c = 1、k 从 0 到 1：圆心 (0, 0) → (0.5, 0)，半径 1.00 → 约 1.12）；$c+k^2/4<0$ 时没有交点，$=0$ 时只在 $(k/2,0)$ 一点相切（滑条允许的只有 c = 0、k = 0，接触点恰好是原点，内圈没有预测区，100/200）；斜平面切出的那一圈在三维里是椭圆，俯视是圆 | 定论 | 推导 D；代码：测试逐个 (c, k) 检查圆上的点正好在平面上 | 推导 | 片子 `r2`、`lift`、`cutplane`、`down`；实验一；预测题一；正文 |
| 14 | 训练出来的「x₁、x₂、x₁² + x₂²」模型，边界在原平面上也是一个圆（$w_3(x_1^2+x_2^2)+w_1x_1+w_2x_2+c=0$），在三维里是一个平面 | 定论 | 推导 D；代码：`radiusCircle`，测试检查圆上每点分数为 0 | 推导 | 片子 `cutplane`、`down`、`bent` |
| 15 | 加三个二次项（x₁²、x₁x₂、x₂²）后，边界是二次曲线：椭圆（圆是特例）、抛物线、双曲线，或退化情形（两条直线、一个点、空集）。本课螺旋加二次项后训练出来的边界是双曲线：该模型 $B^2-4AC\approx1.3232>0$，完整 3 × 3 行列式约 −0.0417（≠ 0，非退化，不是两条相交直线）。二次项系数全为 0 时只剩直线 | 定论 | 推导 E；代码：测试检查螺旋二次模型的 $B^2-4AC>0$；核查者和修订者各自重算判别式和行列式 | 推导 | 片子 `conic`；预测题二的选项和解释；正文细究；小结 |
| 16 | 加一个本身就是旧特征加权和的特征（如 x₁ + x₂），能画的边界不变（参数化和优化路径可以变） | 定论 | 推导 F | 推导 | 正文细究；小测一的提示 |
| 17 | XOR：(0,0)、(1,1) 一类，(0,1)、(1,0) 另一类，不是线性可分；输入只取 0 和 1 时 $x_i^2=x_i$，加平方没用；加上 x₁x₂ 这样的交叉项就能用线性分类器分开。小测一用的 (x₁ − x₂)² 一个数就能分开，x₁ + x₂ 不能 | 定论 | Grosse §5.2 Example 3（「Therefore, XOR isn't linearly separable.」）、§5.3 Example 5（特征 x₁、x₂、x₁x₂，「b = −0.5, w₁ = 1, w₂ = 1, w₃ = −2」分对全部）；sklearn §1.1.16：「when dealing with boolean features, $x_i^n = x_i$ for all n and is therefore useless; but $x_i x_j$ represents the conjunction of two booleans. This way, we can solve the XOR problem with a linear classifier」；推导 G；代码：测试 `XOR` | 开 | 小测一 |
| 18 | 好特征没有通用的配方（Grosse 谈的是给新问题选特征，原话「no recipe for coming up with good features」） | 定论（讲义作者的说法） | Grosse §5.3：「there's no recipe for coming up with good features, which is part of what makes machine learning hard.」 | 开 | 片子 `fe`；正文「代价」第 2 条（「往往要先懂数据」）；术语「特征工程」 |
| 19 | 由人针对任务设计特征（特征工程）：深度学习兴起之前是主流做法；书里说语音识别、计算机视觉这类应用每个任务要投入大量人力，各领域的从业者各有专长 | 定论 | DL 书第 6 章引言：「Another option is to manually engineer φ. Until the advent of deep learning, this was the dominant approach. It requires decades of human effort for each separate task, with practitioners specializing in different domains, such as speech recognition or computer vision, and with little transfer between domains.」；英文叫法「feature engineering」：d2l 第 1 章「The Essence of Deep Learning」：「Removing domain-specific feature engineering also dissolved the walls separating fields」「spending years hand-crafting domain-specific feature extractors」 | 开 | 片子 `fe`；正文；细究「特征从哪来」；术语「特征工程」 |
| 20 | 三条路：非常通用的变换（如 RBF 核的核方法隐含的无限维 φ）——变换给出的表示够丰富、维度够高时，模型有足够的容量拟合训练集（这是变换提供的表示容量；同一个特征重复多遍也不会把映到同一点的异类样本分开，所以不是维度高就够），但测试集上的泛化常常仍然不好；人工设计；让模型自己学（深度学习：φ 由隐藏层给出） | 定论 | DL 书第 6 章引言：「One option is to use a very generic φ, such as the infinite-dimensional φ that is implicitly used by kernel machines based on the RBF kernel. If φ(x) is of high enough dimension, we can always have enough capacity to fit the training set, but generalization to the test set often remains poor.」「The strategy of deep learning is to learn φ.」「This is an example of a deep feedforward network, with φ defining a hidden layer.」 | 开 | 正文细究「特征从哪来：三条路」 |
| 21 | 神经网络的隐藏层（前面几层）的输出常被看成网络自己学出来的特征；讲义：下一讲用多层神经网络学一组特征 | 定论 | DL 书（第 20 条，及 §6.1：「One way to solve this problem is to use a model that learns a different feature space in which a linear model is able to represent the solution.」）；Grosse §5.3：「next week, we'll see how we can learn a set of features by training a multilayer neural net.」 | 开 | 片子 `learn`（「常被看成」）；正文小结；术语「特征工程」 |
| 22 | 保留低次项再加高次项，能选的边界更多（只多不少），可以把训练点拟合得更好，（d2l 的最小二乘多项式回归例子里）甚至穿过每个训练点、把训练误差压到噪声以下（过拟合）；单加一个旧特征的加权和则不扩展候选边界。d2l 的训练误差单调下降说的是各次多项式的最小二乘拟合 | 定论 | d2l §2.6.2.1：「With k + 1 = 20 parameters and n = 20 distinct training points, the polynomial has enough degrees of freedom to interpolate every single training point」「drives training error far below the noise floor」「the training error decreases monotonically」；推导 H（次数高的特征组包含次数低的，能画的边界只多不少） | 开 | 片子 `more`（保留低次项再加高次项，也可能拟合噪声）；正文「代价」第 3 条；小测三 |
| 23 | 这节课的训练目标是压低这 200 个点的平均交叉熵。单点交叉熵等于正确类别概率的负对数，概率很低时损失较大。分对个数按预测类别计数，两者挑出的直线可以不同 | 定论 | 代码：`trainModel` 用引擎的 `crossEntropy` 当损失；[PyTorch CrossEntropyLoss 的类别索引情形](https://docs.pytorch.org/docs/2.15/generated/torch.nn.modules.loss.CrossEntropyLoss.html)；第 28、29 条的数（螺旋加二次项交叉熵降、分对比例也降；圆环训练出的直线 107 个对，最好的直线 145 个对） | 推导（代码：见来源列的文件、函数和测试；核查者独立重算同一数） | 正文、细究；实验二的 `LabNote` |
| 24 | 数据：引擎的 `circles`、`moons`、`spirals` 生成器，种子 3，每份 200 个点，两类各 100（第 i 个点是第 i mod 2 类）；圆环噪声 0.05（内圈半径 0–0.5、外环 0.8–1.1），月牙 0.1，螺旋 0.03 | 定论 | 代码：`boundary-data.ts` 的 `DATA_RECIPE`、`dataset`；`src/engine/data.ts`；测试检查标签交替 | 推导（代码：见来源列的文件、函数和测试；核查者独立重算同一数） | 两个实验的 `Source`；细究 |
| 25 | 螺旋的生成：t 在 0.25–1 之间均匀取，转过的角度 a = 3π·t（弧度），另一条再加 π，点在 (t cos a, t sin a) 再加噪声；所以从点的坐标量出的半径 r 和角度 θ，θ ≈ 3π·r（另一条多转半圈；噪声使相位残差最大约 0.94 弧度）；θ − 3πr 在一条上约等于 0、另一条约等于 π（差 2π 的整数倍算同一个） | 定论 | 代码：`src/engine/data.ts` 的 `spirals`；测试 `θ − 3πr is near 0 on one spiral and near π on the other` 逐点检查（相差都小于 π/2）；核查者重算噪声后的相位残差 | 推导（代码：见来源列；核查者独立重算） | 片子 `know`、`subtract`、`make`、`clumps`；正文细究 |
| 26 | 模型和训练：每一类一个分数，引擎的 `Linear(d, 2)`（初始化种子 1）；softmax 加交叉熵（引擎的 `crossEntropy`）；AdamW，学习率 0.1，权重衰减 0，全部 200 个点一起算，600 步。存下的权重和重新训练逐位相同；页面自己算的分数和引擎的前向在每个点上判成同一类 | 定论 | 代码：`boundary-data.ts` 的 `TRAIN`、`trainModel`；`scripts/data/generalize/train-boundary.ts`；测试 `boundary-weights.ts is exactly what … writes`、`the page's score picks the same class as the engine's forward pass` | 推导（代码：见来源列的文件、函数和测试；核查者独立重算同一数） | 实验二的 `Source`；正文细究 |
| 27 | 圆环：只用 x₁、x₂，600 步分对 107 个（53.5%），训练到 4000 步还是 53.5%；加二次项、加三次项、加 x₁² + x₂²：200 个全分对 | 定论 | 代码：`MODELS`、`LONG_RUN`、`fitOf`；测试 | 推导（代码：见来源列的文件、函数和测试；核查者独立重算同一数） | 片子 `trained`、`longer`、`bent`；正文；实验二 |
| 28 | 月牙：只用 x₁、x₂ 87.0%，加二次项 86.5%（交叉熵 0.256 → 0.251），再加三次项 99.5%（1 个分错）。这是这一次训练的读数：保持二次权重、只移阈值能到 182/200，高于所有直线的 179/200，所以不写成「二次曲线对不上月牙」 | 定论 | 代码：`boundary-weights.ts` 的 `MODELS`；`boundary.ts` 的 `classifier`、`fitOf`；`boundary-data.ts` 的 `bestLineRight`。按二次模型的分数差排序，枚举相邻分数间的阈值，最高 182 个 | 推导（代码：见来源列的文件、函数和测试；核查者独立重算同一数） | 预测题二；正文；实验二 |
| 29 | 螺旋：只用 x₁、x₂ 49.5%，加二次项 45.5%（交叉熵 0.682 → 0.676），再加三次项 91.0%（18 个分错）；只用螺旋专用的两个特征 cos(θ − 3πr)、sin(θ − 3πr)：200 个全分对 | 定论 | 代码：`boundary-weights.ts` 的 `MODELS`；`boundary.ts` 的 `classifier`、`fitOf`；组件和片子测试的螺旋用例 | 推导（代码：见来源列的文件、函数和测试；核查者独立重算同一数） | 片子 `conic`、`clumps`；正文、细究；实验二 |
| 30 | 圆环上，任何一条直线最多分对 145 个（72.5%）：枚举直线在这 200 个点上能得到的分法（按相邻临界方向间的点投影排序、每个切分）得出；2000 个方向的扫描不超过它 | 定论 | 代码：`bestLineRight`（结果存在 `BEST_LINE`）；测试重算并和扫描对照 | 推导（代码：见来源列的文件、函数和测试；核查者独立重算同一数） | 正文细究；片子第 2 章手摆的三条线（各取分错少的那种分法）分错 99、57、58 个，都不少于 200 − 145 = 55（`film.test.ts`） |
| 31 | 实验一：平面放平时，内圈最高 0.311、外环最低 0.576，高度在两者之间全分对；滑条（一格 0.01）上是 0.32 到 0.57；开始时高度 1、半径 1，分对 137 个（68.5%），外环有 63 个点在圆里 | 定论 | 代码：`LEVEL_GAP`、`levelSliderRange`、`liftFit`；测试 | 推导（代码：见来源列的文件、函数和测试；核查者独立重算同一数） | 正文；实验一 |
| 32 | 两类各 100 个点时，每个点以一半机会随机选一类，平均分对一半（单次可高可低；屏幕写「每点随机二选一，平均 50%」） | 定论 | 推导 I | 推导 | 片子 `trained`、画面「每点随机二选一，平均 50%」；实验二的 `LabNote` |
| 33 | 片子第 1 章那个点的两个分数、softmax 概率，以及边界上那一点两类分数相等，都由月牙模型的权重算出 | 定论 | 代码：`Film.tsx` 的 `FILM_NUMBERS`（`scoresAt`）；`film.test.ts` | 推导（代码：见来源列的文件、函数和测试；核查者独立重算同一数） | 片子画面 |
| 34 | 回想题：上一节讲 softmax 把分数变成概率（OUTLINE：「概率、softmax 与交叉熵」）；两个分数相等时两个概率各 0.5 | 定论 | OUTLINE `generalize/classification`；推导 B | 推导 | 回想题（按大纲出，上一节合并后要对一遍） |
| 35 | 下一节是过拟合，神经网络在第二阶段 | 定论 | `docs/OUTLINE.md` 1.2、二 | 开 | 片子 `more`、`learn`；正文 |

### 推导 A：两类的边界是直线，权重之差和它垂直

两类分数 $s_k=\mathbf w_k\cdot\mathbf x+b_k$。判第 1 类当且仅当 $s_1>s_0$，即 $z=(\mathbf w_1-\mathbf w_0)\cdot\mathbf x+(b_1-b_0)>0$。边界 $z=0$：记 $\mathbf u=\mathbf w_1-\mathbf w_0$，$\mathbf u\ne\mathbf 0$ 时 $\{\mathbf x:\mathbf u\cdot\mathbf x=-(b_1-b_0)\}$ 在二维里是一条直线；$\mathbf u=\mathbf 0$ 时 z 是常数，打平点集是空集或整个平面（打平点集不等于能翻转类别的边界：类别不翻转，没有边界）。直线上任取两点 $\mathbf p,\mathbf q$，$\mathbf u\cdot(\mathbf p-\mathbf q)=0$，所以 $\mathbf u$ 和直线方向垂直。改 $\mathbf u$ 的方向，直线跟着转；只改 $b_1-b_0$，直线沿 $\mathbf u$ 方向平移（到原点的有向距离是 $-(b_1-b_0)/\lvert\mathbf u\rvert$）。训练只改 $\mathbf w_k,b_k$，z 始终是 x 的一次式，所以边界始终是直线，或恒判一类、没有边界（第 7 条）。

### 推导 B：softmax 的两个概率

$p_1=\frac{e^{s_1}}{e^{s_0}+e^{s_1}}=\frac{1}{1+e^{-(s_1-s_0)}}$，只依赖 $s_1-s_0$。$s_1=s_0$ 时 $p_1=p_0=\tfrac12$，与 $s_0$ 的大小无关（两个都是 10 或都是 1 都一样）。$1/(1+e^{-z})$ 就是 logistic 函数（sklearn 的 expit、PyTorch 的 Sigmoid）。

### 推导 C：凸包里的点和直线

直线一侧 $H=\{\mathbf x:\mathbf u\cdot\mathbf x+c>0\}$。若 $\mathbf x_1,\dots,\mathbf x_m\in H$，$\lambda_i\ge0$，$\sum\lambda_i=1$，则 $\mathbf u\cdot\sum\lambda_i\mathbf x_i+c=\sum\lambda_i(\mathbf u\cdot\mathbf x_i+c)>0$，加权平均也在 H 里。凸包就是所有这样的加权平均。若某个内圈点在外环点的凸包里，任何把外环全放在一侧（开半平面或闭半平面同理）的直线，也把这个内圈点放在同一侧，判成同一类，所以没有直线能把两类全分对。测试用单调链算外环 100 个点的凸包，检查 100 个内圈点都严格在每条边的内侧。

### 推导 D：抬高以后，平面切出圆

点 $(x_1,x_2)$ 抬到高度 $h=x_1^2+x_2^2$。平面 $h=c+kx_1$ 和这个碗的交线满足 $x_1^2+x_2^2=c+kx_1$，即 $(x_1-k/2)^2+x_2^2=c+k^2/4$：$c+k^2/4>0$ 时是圆心 $(k/2,0)$、半径 $\sqrt{c+k^2/4}$ 的圆，$=0$ 时只碰到一点 $(k/2,0)$，$<0$ 时没有交点（平面整个在碗下面）。$h<c+kx_1$（在平面下面）就是在圆里。这条交线在三维里是 $\{(x_1,x_2,c+kx_1)\}$，它在斜平面里是把圆沿 $x_1$ 方向拉长 $\sqrt{1+k^2}$ 倍的椭圆，竖直投影回原平面才是圆。一般地，训练出的 $w_1x_1+w_2x_2+w_3(x_1^2+x_2^2)+c=0$（$w_3\ne0$）配方得圆心 $(-w_1/2w_3,-w_2/2w_3)$、半径平方 $(w_1^2+w_2^2)/4w_3^2-c/w_3$ 的圆（`radiusCircle`）。

### 推导 E：二次项的边界是二次曲线

加上 x₁²、x₁x₂、x₂² 以后，$z=Ax_1^2+Bx_1x_2+Cx_2^2+Dx_1+Ex_2+F$（A…F 由权重之差和常数给出）。$z=0$ 是二元二次方程，旋转坐标消去交叉项、再配方后化为标准形：$B^2-4AC<0$ 时是椭圆（$A=C$、$B=0$ 时是圆）或退化成一个点、空集；$=0$ 时是抛物线或退化成平行的两条线、一条线、空集；$>0$ 时是双曲线或退化成相交的两条直线。这一族就是圆锥曲线。螺旋二次模型的 $B^2-4AC>0$（测试），实验里看到的是双曲线的两支。

二次项权重之差全为 0 时只剩一次式：一次项之差不全为 0 是直线，全为 0 则分差为常数、分类恒定。二次项非零时，打平点集只是二次方程的解集，未必是决策边界：例如分差为 $-(x_1^2+x_2^2)$，原点打平，其余点分差都为负，本课打平规则下全判第 0 类。设二次项矩阵为 $Q$、一次项系数列向量为 $\ell$、常数项为 $F$，齐次矩阵是 $\begin{pmatrix}Q&\ell/2\\\ell^T/2&F\end{pmatrix}$；它的行列式非零且 $B^2-4AC>0$ 时是非退化双曲线（螺旋的这个行列式约 −0.0417）。

### 推导 F：旧特征的加权和不增加东西

特征已有 $x_1,x_2$，再加 $x_3=\alpha x_1+\beta x_2$：$z=w_1x_1+w_2x_2+w_3(\alpha x_1+\beta x_2)+c=(w_1+\alpha w_3)x_1+(w_2+\beta w_3)x_2+c$，仍是 x₁、x₂ 的一次式，能画的边界还是那些直线。

### 推导 G：小测一的算术

四个点 (0,0)、(1,1) 第一类，(0,1)、(1,0) 第二类。$x_1+x_2$：第一类 0、2，第二类 1、1，第二类夹在中间，一个阈值分不开。$x_1^2$：0、1 对 0、1（取 0、1 时 $x_1^2=x_1$），混在一起。$(x_1-x_2)^2$：第一类 0、0，第二类 1、1，阈值 0.5 分开。不是线性可分：Grosse §5.2 Example 3 的凸性论证（(0,1)、(1,0) 连线和 (0,0)、(1,1) 连线交于 (0.5, 0.5)）。

### 推导 H：次数越高，能画的边界只多不少

三次特征组包含二次的，二次的包含一次的。把多出来的特征的权重设成 0，就得到低次模型的任何一个边界，所以高次特征能画的边界集合包含低次的（「越能弯」）。训练出的模型是否用上了这些弯，要看训练（本课螺旋：二次 45.5%、三次 91.0%）。

### 推导 I：随便猜

每个点以 1/2 的概率判成任一类，分对个数的期望是 $200\times\tfrac12=100$，即 50%。

## 课文对照

| 课文、片子、画面里的说法 | 条目 |
| --- | --- |
| 分类模型给每一类打分，softmax 变成概率，哪类概率大判哪类 | 2、5、34 |
| 把每个位置问一遍，涂颜色；交界是决策边界；边界上两类分数一样高、概率各一半 | 1、3、4 |
| 分数是加权和加常数；两类之间的边界是一条直线 | 2、3 |
| 训练更新权重和偏置，直线可以转、挪；圆环训练到 4000 步仍分对 107 个 | 6、7、27 |
| 圆环：直线放在哪都有一大片分错（最好的直线也只分对 72.5%）；这一次 53.5%，和随便猜差不多 | 10、27、30、32 |
| 线性可分；这一份不是 | 8、9、10 |
| 特征：模型拿到的数，可以从输入算出来 | 11、12 |
| x₁² + x₂² 是离中心距离的平方；抬高；一个平面隔开；俯视是圆；200 个全分对 | 13、14、27 |
| 每类分数是加权和加常数；本例在特征里是隔板，回到原平面是圆 | 12、14 |
| 螺旋这次加二次项得到双曲线，分对 45.5% | 15、29 |
| 照螺旋的画法算两个特征，一左一右分到两边，200 个全分对 | 25、29 |
| 特征工程；没有通用的配方；往往要先懂数据 | 18、19 |
| 保留低次项再加高次项，可选边界更多，也可能拟合噪声 | 22、35 |
| 神经网络前面几层的输出常被看成学出来的特征；第二阶段 | 20、21、35 |
| 实验一的数、预测题一 | 13、31 |
| 实验二的数、预测题二 | 15、26、28、29 |
| 训练压低的是交叉熵，不是分错的个数 | 23、29、30 |
| 细究：logistic 函数、权重之差垂直于直线、凸包 | 3、5、6、9、10 |
| 细究：二次曲线、旧特征的加权和、螺旋专用特征、训练设置 | 15、16、25、26、27 |
| 细究：三条路 | 19、20、21 |
| 小测一（XOR） | 16、17 |
| 小测二（各类分数仍是加权和加常数） | 7、12、14、27 |
| 小测三（全分对不等于学会） | 22、23 |
