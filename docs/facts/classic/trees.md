# 事实底稿：决策树与集成（`classic/trees`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。来源都在 2026-12-08 由主笔打开读过，条目后附读到的原句（WebFetch 读网页；PDF 用 WebFetch 取回后逐页看过，引号里是原文）。`代码` 表示这个数由本课的代码当场算出，测试断言同一个数（`src/widgets/classic/trees.test.tsx`、`src/films/classic/trees/film.test.ts`）。

来源简称：

- **sklearn 树**：scikit-learn 用户指南 1.10 Decision Trees，<https://scikit-learn.org/stable/modules/tree.html>
- **sklearn 分类器**：`DecisionTreeClassifier` 文档，<https://scikit-learn.org/stable/modules/generated/sklearn.tree.DecisionTreeClassifier.html>
- **sklearn 集成**：scikit-learn 用户指南 1.11 Ensembles，<https://scikit-learn.org/stable/modules/ensemble.html>
- **Breiman 2001**：L. Breiman, *Random Forests*（2001 年 1 月稿，作者主页 <https://www.stat.berkeley.edu/~breiman/randomforest2001.pdf>；正式发表在 *Machine Learning* 45, 2001）
- **Breiman 1996**：L. Breiman, *Bagging Predictors*（UC Berkeley 技术报告 421，1994 年 9 月，<https://www.stat.berkeley.edu/~breiman/bagging.pdf>；Breiman 2001 引作「bagging (Breiman [1996])」）
- **Friedman 2001**：J. H. Friedman, *Greedy Function Approximation: A Gradient Boosting Machine*, *The Annals of Statistics* 29(5), 1189–1232, 2001（[期刊版 PDF](https://public.websites.umich.edu/~jizhu/jizhu/wuke/Friedman-AoS01.pdf)，[同一刊版的可读副本](https://cafri-labs.github.io/lab-manual/papers/gbm_1.pdf)）
- **Grinsztajn 2022**：L. Grinsztajn, E. Oyallon, G. Varoquaux, *Why do tree-based models still outperform deep learning on typical tabular data?*, NeurIPS 2022 Datasets and Benchmarks Track（会议页 <https://proceedings.neurips.cc/paper_files/paper/2022/hash/0378c7692da36807bdec87ab043cdadc-Abstract-Datasets_and_Benchmarks.html>；全文 arXiv:2207.08815，HTML 版 <https://ar5iv.labs.arxiv.org/html/2207.08815>）
- **McElfresh 2023**：D. McElfresh 等，*When Do Neural Nets Outperform Boosted Trees on Tabular Data?*，NeurIPS 2023 Datasets and Benchmarks Track（arXiv 页注明），<https://arxiv.org/abs/2305.02997>
- **d2l**：Zhang 等，*Dive into Deep Learning*

## 条目

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 表格数据：每一排是一条记录，每一列记一种信息；做预测时先指定目标列，用其余列当输入特征（d2l 的例子里目标是房价，列放最后是该例的排法）。本课的表：前两列输入，最后一列是类别 | 定论（定义） | d2l §1.2.1.1：CSV 是「one comma-delimited record per subsequent line」，DataFrame 是「a two-dimensional table of named, typed columns with a row index」；§1.2.1.3：「we predict a designated target (or label) column, here Price, from the remaining input (feature) columns」（<https://d2l.ai/chapter_preliminaries/pandas.html>） | 开 | 片子 `table`；正文；术语「表格数据」 |
| 2 | 决策树用从数据里得到的一串简单的判断规则来预测；它的预测是分段常数的 | 定论 | sklearn 树开头：「The goal is to create a model that predicts the value of a target variable by learning simple decision rules inferred from the data features. A tree can be seen as a piecewise constant approximation.」 | 开 | 片子 `tree`；术语「决策树」 |
| 3 | 本课的轴对齐树在每个分支节点比较一个特征和一个阈值（这个特征小于等于阈值走左边，大于走右边（本课的 t 约 −0.047，片子说「约 −0.05」）），每个节点分成两支 | 定论 | sklearn 树 §1.10.7 数学表述：「For each candidate split θ = (j, t_m) consisting of a feature j and threshold t_m, partition the data into Q_m^left(θ) and Q_m^right(θ) subsets」；§1.10.6：「CART constructs binary trees using the feature and threshold that yield the largest information gain at each node.」「scikit-learn uses an optimized version of the CART algorithm」；以多列的组合斜切的例子见 [Murthy 等 1994 §1](https://arxiv.org/abs/cs/9408103) | 开 | 片子 `ask`；正文细究（「这种长树的做法叫 CART，scikit-learn 用的是它优化过的版本」） |
| 4 | 分类树的叶子：这片叶子里各类训练样本的比例；判成比例最高的那一类（打平时 sklearn 取下标小的；本课的树打平时算半票，见第 33 条） | 定论 | sklearn 树 §1.10.7.1：「be the proportion of class k observations in node m. If m is a terminal node, predict_proba for this region is set to p_mk.」§1.10.1：「In case that there are multiple classes with the same and highest probability, the classifier will predict the class with the lowest index amongst those classes.」 | 开 | 片子 `leaf`；术语「叶子」 |
| 5 | 本课的树每一问只比一列和一个数；两个特征画成横纵坐标时切口是一条和坐标轴平行的直线（两个特征时：横线或竖线），整棵树把平面分成一块块边和坐标轴平行的矩形（在画面的边框里截出来） | 定论 | 推导 A | 推导 | 片子 `boxes`、`along`；正文；小结 |
| 6 | 挑切口：把候选的（特征，阈值）都试一遍，挑让两边加权不纯度 $G=\frac{n_\text{左}}{n}H_\text{左}+\frac{n_\text{右}}{n}H_\text{右}$ 最小的一刀 | 定论 | sklearn 树 §1.10.7：$G(Q_m,\theta)=\frac{n_m^{left}}{n_m}H(Q_m^{left}(\theta))+\frac{n_m^{right}}{n_m}H(Q_m^{right}(\theta))$；「Select the parameters that minimises the impurity」 | 开 | 片子 `grow`；细究 |
| 7 | 基尼不纯度 $H=\sum_k p_k(1-p_k)$；两类时是 $2p(1-p)$：全是一类时为 0，两类各一半时最大（0.5）；sklearn 默认用它 | 定论 | sklearn 树 §1.10.7.1：「Gini: H(Q_m) = Σ_k p_mk (1 − p_mk)」；sklearn 分类器 `criterion` 默认 `"gini"`；两类的形式和最大值见推导 B | 开 | 片子 `gini`；细究；术语 |
| 8 | 本课的单树把两列、每列相邻不同取值的中点都试一遍（只接受让不纯度变小的切分）；切完一刀，两边各自用同样的办法再切，一直到停止条件（例如到了最大深度） | 定论 | sklearn 树 §1.10.7：「the same splitting procedure is then applied recursively to each partition … until a stopping condition is reached, such as: the maximum allowable depth is reached (max_depth);」 | 开 | 片子 `greedy` |
| 9 | 常用的 CART 逐节点贪心生长：每个节点只做局部最优的选择，不保证得到全局最优的树（在几种最优的意义下，求最优决策树都是 NP 完全的） | 定论 | sklearn 树「Disadvantages」：「The problem of learning an optimal decision tree is known to be NP-complete under several aspects of optimality and even for simple concepts.」「practical decision-tree learning algorithms are based on heuristic algorithms such as the greedy algorithm where locally optimal decisions are made at each node. Such algorithms cannot guarantee to return the globally optimal decision tree.」；整树优化的例子见 [Bertsimas、Dunn 2017](https://doi.org/10.1007/s10994-017-5633-9) | 开 | 片子 `greedy`；术语「决策树」 |
| 10 | 树的深度：树根到任何一片叶子的最大距离（最多问几次） | 定论（定义） | sklearn 分类器 `get_depth`：「The depth of a tree is the maximum distance between the root and any leaf.」 | 开 | 片子 `depth`；术语「树的深度」 |
| 11 | 树越深，规则越复杂、对训练数据贴得越紧；太深的树可能不能推广到新数据，这就是过拟合；限制最大深度是防止它的办法之一 | 定论 | sklearn 树开头：「The deeper the tree, the more complex the decision rules and the fitter the model.」；「Disadvantages」：「Decision-tree learners can create over-complex trees that do not generalize the data well. This is called overfitting. Mechanisms such as pruning, setting the minimum number of samples required at a leaf node or setting the maximum depth of the tree are necessary to avoid this problem.」；§1.10.5：「Use max_depth to control the size of the tree to prevent overfitting.」 | 开 | 片子第 3 章；正文；小结 |
| 12 | 决策树不稳：数据稍有变化，得到的树可能完全不同；放进集成里能缓解 | 定论 | sklearn 树「Disadvantages」：「Decision trees can be unstable because small variations in the data might result in a completely different tree being generated. This problem is mitigated by using decision trees within an ensemble.」 | 开 | 片子 `unstable`、`jumpy`（重抽后的测试准确率范围见第 37 条） |
| 13 | 训练集上的成绩偏乐观；要估计在新数据上的表现，要用一份训练时没用过的测试集 | 定论 | d2l §2.6.1（<https://d2l.ai/chapter_linear-regression/generalization.html>）：「an independent held-out test set (or validation set) D′ that played no role in fitting its parameters.」；训练误差「becomes optimistically biased downward relative to the true risk」 | 开 | 回想题；正文 |
| 14 | 自助采样（bootstrap）：从 n 个训练样本里有放回地抽 n 次，组成一份新的训练集 | 定论 | Breiman 2001 §3.1：「Each new training set is drawn, with replacement, from the original training set.」；sklearn 集成：「each tree in the ensemble is built from a sample drawn with replacement (i.e., a bootstrap sample) from the training set.」 | 开 | 片子 `unstable`、`forest`；正文细究；Source |
| 15 | 每份自助样本约有三分之一的原始样本抽不到：$(1-1/n)^n\to 1/e\approx 0.368$；本课 240 个点、200 份样本平均 36.4% | 定论 | Breiman 2001 §3.1：「In each bootstrap training set, about one-third of the instances are left out.」；推导 C；`trees-lab.ts` 的 `leftOutShare` | 开 | 细究 |
| 16 | 装袋（bagging）：用自助样本得到同一个预测方法的多个版本，分类时投票、回归时平均；关键是方法不稳：训练集一变、预测器就变很多时，装袋可能提高准确率 | 定论 | Breiman 1996 摘要：「The aggregation averages over the versions when predicting a numerical outcome and does a plurality vote when predicting a class. The multiple versions are formed by making bootstrap replicates of the learning set」「The vital element is the instability of the prediction method. If perturbing the learning set can cause significant changes in the predictor constructed, then bagging can improve accuracy.」 | 开 | 细究 |
| 17 | 随机森林：很多棵树，每棵由独立同分布的随机向量决定，投票选最多的那一类。Breiman 的做法：每棵树用一份自助样本，每个节点只在随机挑出的一小组特征里找最好的切口，树长到最大、不剪枝；他试过每次只挑 1 个特征 | 定论 | Breiman 2001 Definition 1.1：「A random forest is a classifier consisting of a collection of tree-structured classifiers {h(x,Θk), k=1,...} where the {Θk} are independent identically distributed random vectors and each tree casts a unit vote for the most popular class at input x.」；§3.1：「bagging is used in tandem with random feature selection.」「The trees grown are not pruned.」；§4：「selecting at random, at each node, a small group of input variables to split on. Grow the tree using CART methodology to maximum size and do not prune.」「The first used only one randomly selected variable, i.e., F=1.」 | 开 | 片子 `forest`、`vote`；正文；术语；Source |
| 18 | sklearn 文档给分类推荐的经验值是每次切分只看 √特征数 个随机特征（两个特征时取 1 个）；sklearn 把各棵树的概率平均，原论文是投票（本课按原论文投票） | 定论 | sklearn 集成：「max_features="sqrt" (using a random subset of size sqrt(n_features)) for classification tasks」，页面把它写成经验上的好默认值（empirical good default）；「In contrast to the original publication [B2001], the scikit-learn implementation combines classifiers by averaging their probabilistic prediction, instead of letting each classifier vote for a single class.」 | 开 | Source；细究 |
| 19 | 两种随机（自助采样、每刀随机挑特征）是为了降低森林的方差：单棵树方差大、容易过拟合 | 定论 | sklearn 集成：「The purpose of these two sources of randomness (bootstrapping the samples and randomly selecting features at each split) is to decrease the variance of the forest estimator. Indeed, individual decision trees typically exhibit high variance and tend to overfit.」 | 开 | 片子 `vote`（说成「乱切的地方抵掉一部分」）；正文 |
| 20 | 森林里树越来越多时，泛化误差几乎必然收敛到一个极限，所以加树不会让随机森林越加越过拟合（只是误差趋向的极限本身不保证低，有限棵数时可上下浮动；方差变小只能说相对单棵树，且受树间相关性限制）；森林的误差取决于单棵树的强弱和树之间的相关 | 定论 | Breiman 2001 Theorem 1.2 及其后：「This result explains why random forests do not overfit as more trees are added, but produce a limiting value of the generalization error.」；摘要：「The generalization error of a forest of tree classifiers depends on the strength of the individual trees in the forest and the correlation between them.」；sklearn 集成 `n_estimators`：「results will stop getting significantly better beyond a critical number of trees.」 | 开 | 小测一；细究 |
| 21 | 梯度提升：把函数估计看成函数空间里的最速下降，一步一步往加法展开里加新的一项；每一步让基学习器（回归树）去拟合损失对当前预测的负梯度（伪响应） | 定论 | Friedman 2001 摘要：「Function estimation/approximation is viewed from the perspective of numerical optimization in function space, rather than parameter space. A connection is made between stagewise additive expansions and steepest-descent minimization.」；§3 Algorithm 1 第 3–4 行：$\tilde y_i=-[\partial L(y_i,F(x_i))/\partial F(x_i)]_{F=F_{m-1}}$，$a_m=\arg\min\sum[\tilde y_i-\beta h(x_i;a)]^2$；sklearn 集成：「the estimator h_m is fitted to predict the negative gradients of the samples」 | 开 | 片子 `boost`、`gd`；正文细究；术语 |
| 22 | 用平方误差 $L=(y-F)^2/2$ 时，负梯度就是 $y-F_{m-1}$（还差多少），梯度提升就是「每次拟合当前的残差」；起点 $F_0$ 是 y 的平均 | 定论 | Friedman 2001 §4.1：「Here L(y, F) = (y − F)²/2. The pseudoresponse in line 3 of Algorithm 1 is ỹᵢ = yᵢ − F_{m−1}(xᵢ). Thus, line 4 simply fits the current residuals」「gradient boosting on squared-error loss produces the usual stagewise approach of iteratively fitting the current residuals.」；Algorithm 2 (LS_Boost)：$F_0(x)=\bar y$；推导 D | 开 | 片子 `boost`、`gd`；细究；小测三 |
| 23 | 收缩：每一步的更新乘上一个 0 到 1 之间的数 ν，叫学习率；学习率越小，最好的步数越多；ν 较大时可以看到过拟合：步数加到某处最好，再加就变差；较小的 ν 过拟合少些 | 定论 | Friedman 2001 §5：「F_m(x) = F_{m−1}(x) + ν · ρ_m h(x; a_m), 0 < ν ≤ 1」「Each update is simply scaled by the value of the "learning rate" parameter ν.」「Decreasing the value of ν increases the best value for M.」§5（Figure 1 的说明）：「For the larger values, behavior characteristic of overfitting is observed; performance reaches an optimum at some value of M and thereafter diminishes as M increases beyond that point.」「For smaller values of ν there is less overfitting, as would be expected.」 | 开 | 片子 `boost`（「乘一个小系数」）；正文「代价和失效方式」；术语 |
| 24 | 树的棵数可以看训练、测试误差的曲线来定，即提前停止 | 定论 | sklearn 集成（梯度提升一节）：「Plots like these can be used to determine the optimal number of trees (i.e. n_estimators) by early stopping.」；Friedman 2001 §5：「The best value for M can be estimated by some model selection method, such as using an independent "test" set, or cross-validation.」 | 开 | 正文「代价和失效方式」 |
| 25 | 均方误差对第 i 个预测的偏导是 $\frac2n(F_i-y_i)$，所以「还差多少」$(y_i-F_i)$ 组成的方向正是均方误差下降最快的方向 | 定论 | 推导 D | 推导 | 片子 `gd`；细究 |
| 26 | Grinsztajn 2022：NeurIPS 2022 数据集与基准赛道；45 份表格数据；训练集最多截到 1 万条，研究的是中等大小的数据；比较的树模型是 scikit-learn 的随机森林、梯度提升树和 XGBoost，神经网络是 MLP、ResNet、FT-Transformer、SAINT | 定论 | 会议页标题和赛道；全文 §3.1：「we compiled 45 tabular datasets from various domains provided mainly by OpenML」；§3.2：「We truncate the training set to 10,000 samples for bigger datasets.」「This allows us to investigate the medium-sized dataset regime.」；§4.1 树模型「we choose 3 state-of-the-art models used by practitioners」（RandomForest、GBT、XGBoost），深度模型 MLP、ResNet、FT-Transformer、SAINT | 开 | 片子 `study`；正文；细究；小测二 |
| 27 | Grinsztajn 2022 的结论：中等大小的数据上，树模型仍然是最好的；不管随机搜索多少组超参数，树模型都更好，差距在搜索很多次以后仍然很大；调超参数没让神经网络变成最好 | 定论（就这项研究而言） | 摘要：「Results show that tree-based models remain state-of-the-art on medium-sized data」；§4.2：「Tree-based models are superior for every random search budget, and the performance gap stays wide even after a large number of random search iterations.」小标题：「Tuning hyperparameters does not make NNs state-of-the-art」 | 开 | 片子 `study`（「平均排在前面，换很多组设置也一样」：图里是各组的平均归一化测试分数：分类用准确率、回归用 R²，§3.4 先按数据集归一化，图 1、2 按任务和数据类型分别汇总；每个搜索预算下先按验证成绩选设置再比测试成绩）；正文 |
| 28 | 他们挑的数据集要「各列是不同性质的特征」，去掉了图像、信号这类各列是同一种量的数据，也去掉了太容易的 | 定论 | §3.1：「Columns should correspond to features of different nature.」（图像、信号数据因「each column corresponds to the same signal on different sensors」被排除）；太容易的标准见 §3.1 | 开 | 片子 `columns`（「每一列各有意思」）；细究 |
| 29 | 论文的三条解释，都来自它对数据做变换的实验（§5.1：只在中等规模、数值特征的分类基准上做；平滑实验只用随机森林重要性最高的 5 列，附录 A.2.2、A.4.1；不是 45 份汇总）：(a) 把训练集的目标用高斯核平滑后，树模型的准确率明显下降、神经网络几乎不受影响，论文据此认为神经网络偏向过于平滑的解，这些数据的目标函数看起来不平滑；树学的是分段常数，没有这种偏向。(b) 去掉没用的特征，MLP 类网络（ResNet）和别的模型的差距缩小，加进没用的特征差距变大：MLP 类网络对没用的特征不稳健；GBT 去掉多达一半的特征准确率变化不大。(c) 随机旋转数据后排名倒过来，神经网络排到树模型前面；只有 ResNet 对旋转不变；论文认为对表格数据，旋转不变不是好事 | 主流解释（论文自己的实验解释） | §5.1：「we apply various transformations to tabular datasets which either narrow or widen the generalization performance gap」；§5.2 小标题「NNs are biased to overly smooth solutions」，「For small lengthscales, smoothing the target function on the train set decreases markedly the accuracy of tree-based models」「but barely impacts that of NNs.」「Such results suggest that the target functions in our datasets are not smooth」「Models based on decision trees, which learn piece-wise constant functions, do not exhibit such a bias.」；§5.3 小标题「Uninformative features affect more MLP-like NNs」，「reduces the performance gap between MLPs (Resnet) and the other models」「while adding uninformative features widens the gap」「MLPs are less robust to uninformative features」「the classification accuracy of a GBT is not much affected by removing up to half of the features」；§5.4：「confirms that only Resnets are rotationally invariant」「random rotations reverse the performance order: NNs are now above tree-based models and Resnets above FT Transformers」，作者的结论「rotation invariance is not desirable」 | 开 | 片子 `smooth`、`useless`、`columns`；正文；细究。片子里把 (b)(c) 说的网络限定为「最基本的那种神经网络」（MLP 类），不说成所有神经网络 |
| 30 | 论文附录：在更大的数据（只留 5 万条以上的数据集，训练集截到 5 万条）上，训练集变大让神经网络和树模型的差距缩小；作者说留待以后严格研究（探索性的趋势，不是结论） | 有争议 | 附录 A.2.2：「We only keep datasets with more than 50,000 samples and restrict the train set size to 50,000 samples.」「increasing the train set size reduces the gap between neural networks and tree-based models.」「We leave a rigorous study of this trend to future work.」；§6 列为开放问题：评测在「on very small datasets」「on very large datasets」上会怎样 | 开 | 片子 `caveat`；正文；细究 |
| 31 | McElfresh 2023：19 种算法、176 份数据；结论：「神经网络对梯度提升树」之争被夸大了，很多数据上两者差距可以忽略，给梯度提升树稍微调一下超参数比在两者之间选更重要；会议定稿 §2、表 2：57 份数据各至多 1250 条、训练集至多 1000 条，TabPFN 平均名次第一（4.88），平均归一化准确率 0.84（CatBoost 0.85），原文说它「does not dominate」；定稿 §2.1：约三分之一的数据上，对 CatBoost 或 ResNet 做轻量调参的提升大于在 GBDT 与神经网络之间选（预印本的「随机抽 3000 条」是另一个设置，课文不用）；梯度提升树处理偏斜、重尾的特征分布比神经网络好得多 | 有争议（另一项研究的结论） | arXiv 摘要：「comparing 19 algorithms across 176 datasets」「we find that the 'NN vs. GBDT' debate is overemphasized」「the performance difference between GBDTs and NNs is negligible」「light hyperparameter tuning on a GBDT is more important than choosing between NNs and GBDTs」「although it is effectively limited to training sets of size 3000」「it outperforms all other algorithms on average, even when randomly sampling 3000 training datapoints」「GBDTs are much better than NNs at handling skewed or heavy-tailed feature distributions」 | 开 | 片子 `caveat`（「也有研究认为很多数据上两边差不多」）；正文；细究「还没有定论」 |
| 32 | 最基本的神经网络（多层感知机）第一层算 $H=\phi(XW+b)$：每个隐藏单元先把输入的所有特征加权求和，再过一个激活函数，所以各列在第一步就混在一起 | 定论 | d2l §4.1.2.1（<https://d2l.ai/chapter_multilayer-perceptrons/mlp.html>）：「H = φ(XW^(1) + b^(1))」；图 4.1.3 说明：「Both parameterized layers are fully connected.」；推导 E | 开 | 片子 `columns`；正文细究 |
| 33 | 本课的树、森林、提升：(a) 树按第 6 条挑切口，对 0/1 类别，按「两边离各自平均的平方和最小」挑出的切口就是按加权基尼不纯度挑出的切口；(b) 节点的值是类别 1 的比例，大于一半投类别 1，小于一半投类别 0，单树叶子正好一半算半票；(b') 森林总票达到一半就判类别 1，深度上限 16、10 棵时有 44 个测试点恰好打平，其中 24 个标签为 1；(c) 森林 200 棵，每棵一份自助样本、每刀只从随机挑的 1 个特征里选，深度上限 16，可能提前停，到上限时也可能仍有混合叶子；(d) 梯度提升从类别的平均出发，每棵深度固定的回归树按切开后各组残差离各自平均的平方和选切口，拟合「类别 − 当前分数」（连续残差，不是类别纯度），乘学习率 0.1 加上去，加起来不小于 0.5 判类别 1 | 定论（实现） | `src/widgets/classic/trees.ts`：`growTree`、`forestTrees`、`boostTrees`、`vote`；推导 B（基尼和平方和挑同一刀）；测试对照暴力搜索的切口 | 代码 | 两个实验的 Source；细究 |
| 34 | 本课的数据：240 个训练点、2000 个测试点，均匀撒在单位圆里（种子 11、12）；类别 1 = 落在 $-0.55\lt x_1\le-0.05$ 的竖带里，或 $x_1\gt0.35$ 且 $-0.1\lt x_2\le0.6$ 的那一块；每个点以 0.1 的概率把类别翻过来。训练集里实际翻了 21 个（8.75%），测试集 2000 个里翻了 209 个（10.45%）；按规则本身去判，测试集对 1791 个（89.55%，页面用 `percent(…, 1)` 显示成 89.5%） | 定论 | `trees.ts`：`DATA_RECIPE`、`RULE`、`makeData`；`trees.test.tsx` | 代码 | 正文；Source；片子 `flipped`（「约一成」） |
| 35 | 第一刀：x₁ ≤ −0.047；240 个点里 104 个类别 1，基尼 0.491；左边 117 个（76 个类别 1）基尼 0.455，右边 123 个（28 个）基尼 0.352，加权 0.402 | 定论 | `trees-lab.ts` 的 `rootCut`；推导 B | 代码 | 片子 `root`（−0.05、0.49、0.40）；细究 |
| 36 | 一棵树：测试准确率深度 4 最高 85.0%（15 片叶子，训练 93.3%）；深度 10 起训练集全对、41 片叶子，测试 81.9% | 定论 | `treeCurve`、`bestTreeDepth`、`pureDepth`、`leavesAt` | 代码 | 片子 `four`、`ten`（85%、82%）；正文；实验 |
| 37 | 同一个做法换 8 份自助样本各切一棵到底的树，测试准确率在 78.1%–86.0% 之间（78%、86%） | 定论 | `bootTree`、`bootTestAccuracies` | 代码 | 片子 `jumpy` 的旁白和画面 |
| 38 | 随机森林（切到底）：1 棵 77.8%，10 棵 86.2%，200 棵 87.3%；200 棵时训练集全对 | 定论 | `forestCurve` | 代码 | 片子 `forestNum`（87%、82%）；小测一；正文 |
| 39 | 梯度提升（深度 3、学习率 0.1）：20 棵时测试 87.2%、训练 94.2%；200 棵时测试 84.6%、训练 100%。这份数据上浅树更好：深度 3 的最好成绩高于深度 8 的最好成绩 | 定论 | `boostCurve`；`trees.test.tsx` | 代码 | 预测题一；正文（「在这里用浅树更好」）；「代价和失效方式」 |
| 40 | 整份数据绕圆心转 45°：森林（200 棵切到底）测试准确率 87.3% → 82.0%；深度 4 的一棵树 85.0% → 74.1%；一棵树要训练集全对，深度从 10 变 15、叶子从 41 片变 58 片 | 定论 | `accuracyOf`、`pureDepth`、`leavesAt`（`deg` = 45） | 代码 | 预测题二；正文；实验二 |
| 41 | 旋转不改变点和点的距离，也不改变类别：转过的数据和原来的信息完全一样，只是方向变了 | 定论 | 推导 F | 推导 | 预测题二；实验二的说明 |
| 42 | 决策树的预测是分段常数，不擅长外推：训练数据范围之外，它沿用边上那块的值 | 定论 | sklearn 树「Disadvantages」：「Predictions of decision trees are neither smooth nor continuous, but piecewise constant approximations as seen in the above figure. Therefore, they are not good at extrapolation.」；推导 A（最外面的叶子一直延伸到无穷远） | 开 | 正文「代价和失效方式」 |
| 43 | XGBoost 是一个树提升（tree boosting）系统，也就是一种梯度提升树的实现 | 定论 | Chen、Guestrin 2016，*XGBoost: A Scalable Tree Boosting System*，<https://arxiv.org/abs/1603.02754>：「Tree boosting is a highly effective and widely used machine learning method.」「In this paper, we describe a scalable end-to-end tree boosting system called XGBoost,」 | 开 | 正文细究；小测二的提示（研究里的三个树模型都是集成） |
| 44 | 被随机翻过的类别和点的位置无关（每个点独立地以 0.1 的概率翻），所以没有哪个模型能从 x₁、x₂ 学到它们；按规则本身去判，测试集上对 89.5%，就是曲线图里的虚线 | 定论 | 推导 G；第 34 条 | 推导 | 正文；实验一的虚线和图注 |
| 45 | 论文的旋转实验说明，对这些表格数据，「顺着原来的列」这个方向本身带着有用的信息：随机旋转后树模型掉到神经网络后面，作者认为旋转不变不是好性质 | 主流解释（论文的解释） | 第 29 条 (c) 的原句 | 开 | 正文实验二之后；细究 |
| 46 | 森林棵数多了测试分数趋稳，但不逐步单调：深度上限 16 时 10 棵 86.2%、11 棵 86.0%、200 棵 87.3%（`forestCurve`）；Breiman 定理 1.2 论证泛化误差几乎必然收敛，未给逐步单调 | 定论 | Breiman 2001 §2.1；`trees.test.tsx` | 开 / 代码 | 小测一 |
| 47 | 梯度提升（学习率 0.1）在 1–200 棵里取最高的测试读数：深度 1 80.7%、深度 3 87.3%、深度 8 82.4%（`boostCurve`）；这是在同一份测试集上选，只算演示 | 定论 | `trees.test.tsx` | 代码 | 正文 |
| 48 | 本课的单树深度上限设 16 时实际最深 10 层（`grownDepth`）；同一棵树读到 8、9 层训练 239/240，10–16 层均为 240/240 | 定论 | `trees-lab.ts` | 代码 | 实验提示；术语「树的深度」 |
| 49 | 一般的梯度提升拟合所选损失的负梯度；单点半平方误差 (y−F)²/2 的负梯度才恰好等于残差 y−F（整批均方误差的负梯度是残差乘 2/n，方向相同）；分类常用的对数损失在分类分数上伪响应不同 | 定论 | Friedman 2001 §3、§4.1（LS_Boost）、§4.5 | 开 | 细究；小测三；术语 |
| 50 | 装袋原文：如果扰动训练集会让构造出的预测器明显变化，装袋可以提高准确率（可能，不是保证）；scikit-learn：各树的随机让误差有机会部分抵消 | 定论 | Breiman 1996 §1（见第 16 条）；sklearn 集成 | 开 | 细究；片子 `vote` |
| 51 | Breiman 2001 定义 1.1 的随机森林与 Forest-RI 实现是两层；scikit-learn 分类平均各树类别概率，可关 bootstrap、限深度，√特征数是经验默认 | 定论 | Breiman 2001 定义 1.1、§4；sklearn RandomForestClassifier 参数 | 开 | 细究；术语 |
| 52 | 论文高斯平滑实验：对训练集的目标做平滑（§5.2 及图注说明平滑的是训练目标，各列事先做了高斯化）；较小平滑尺度下树掉分，作者据此推测有些规律不平滑；该实验只用最重要的 5 个特征的数据 | 主流解释（论文的推测） | Grinsztajn 等 §5.2（ar5iv） | 开 | 片子 `smooth`；细究 |
| 53 | 术语「集成」：把多个模型合起来用（投票、平均或逐步相加）；12 根残差柱是 219 个未翻标签训练点里选的 12 个；验证集选配置、独立测试集做最后评估 | 定论 | sklearn 集成指南；sklearn 交叉验证 §3.1；`Film.tsx` 的 `BAR_PTS` | 开 / 代码 | 术语；片子；正文 |

### 推导 A：切口和坐标轴平行，叶子是矩形

一个节点的问题是「$x_j \le t$ 吗」。两个特征时，满足 $x_1\le t$ 的点在竖线 $x_1=t$ 的左边，满足 $x_2\le t$ 的在横线 $x_2=t$ 的下边。从树根到一片叶子，一路上的每个回答都是一个半平面 $x_j\le t$ 或 $x_j\gt t$，几个这样的半平面的交是 $\{a_1\lt x_1\le b_1,\ a_2\lt x_2\le b_2\}$（端点可以是 ±∞），也就是一个边和坐标轴平行的矩形（可以无界）。叶子的预测在矩形里是常数，所以整棵树是分段常数的，在最外面的矩形里一直延伸到无穷远（第 42 条）。

### 推导 B：两类的基尼不纯度，和它与平方和的关系

两类、类别 1 的比例是 p：$H=p(1-p)+(1-p)p=2p(1-p)$。p = 0 或 1 时为 0；对 p 求导 $2-4p=0$，p = ½ 时最大，值 ½。

一个节点 n 个点、其中 $n_1$ 个类别 1，把类别记成 0 和 1，平均是 $p=n_1/n$，离平均的平方和 $\sum (y-p)^2 = n_1(1-p)^2+(n-n_1)p^2 = np(1-p)$。所以一刀切完两边的平方和之和 $= \frac12\,(n_\text{左} H_\text{左}+n_\text{右} H_\text{右}) = \frac n2 G$：按平方和最小挑出的切口，和按加权基尼不纯度最小挑出的是同一刀。本课的 `growTree` 用平方和，所以同一个函数既长分类树，也长梯度提升里的回归树。

算例（第 35 条）：$2\cdot\frac{104}{240}\cdot\frac{136}{240}=0.491$；左 $2\cdot\frac{76}{117}\cdot\frac{41}{117}=0.455$；右 $2\cdot\frac{28}{123}\cdot\frac{95}{123}=0.352$；加权 $\frac{117\cdot0.455+123\cdot0.352}{240}=0.402$。

### 推导 C：自助样本漏掉的比例

有放回地抽 n 次，某一个样本一次都没抽到的概率是 $(1-1/n)^n$。n = 240 时是 0.3671，n → ∞ 时趋于 $1/e=0.3679$。所以每份自助样本平均漏掉约 36.8%，约三分之一；本课 200 份样本实际平均漏掉 36.4%。

### 推导 D：平方误差的负梯度就是「还差多少」

$L=\frac12(y-F)^2$ 对 F 求导得 $F-y$，取反是 $y-F$。均方误差 $\frac1n\sum_i(F_i-y_i)^2$ 对第 i 个预测 $F_i$ 的偏导是 $\frac2n(F_i-y_i)$，排成一个向量就是梯度，反过来是 $\frac2n(y-F)$，和「还差多少」的向量方向相同，只差一个正的倍数 $\frac2n$。所以每棵新树去拟合「还差多少」，再乘学习率加上去，相当于沿着均方误差下降最快的方向走一小步（新树只能近似这个方向：它在每片叶子里给出一个常数）。本课的梯度提升把类别当成 0 和 1、用的就是这种平方误差（Friedman 的 LS_Boost 加收缩）。

### 推导 E：第一层把各列混在一起

$H=\phi(XW+b)$ 里，第 j 个隐藏单元在激活之前是 $\sum_i x_i W_{ij}+b_j$：每一个输入特征都乘一个权重加进去。只要权重不是恰好只有一个非零，这个单元看的就不是某一列，而是各列的加权和。树的一问只看一列（推导 A）。

### 推导 F：旋转不改变信息

绕圆心转角 θ：$(x_1,x_2)\mapsto(x_1\cos\theta-x_2\sin\theta,\ x_1\sin\theta+x_2\cos\theta)$，是正交变换，任意两点的距离不变，可以原样转回去；类别不动。所以转过的数据和原来一一对应，信息一点没少。点均匀撒在圆里，转过以后的分布还是同一个圆上的均匀分布（`makeData` 先在圆里撒点、再转，测试断言转过的点仍在单位圆里、距离不变）。变的只是「哪个方向是一列」：原来顺着 $x_1$、$x_2$ 的边，转过以后是斜的，横竖的切口只能用台阶去贴。

### 推导 G：翻过的类别学不到

每个点先按规则得到类别，再独立地掷一次概率 0.1 的硬币决定翻不翻，硬币和 $(x_1,x_2)$ 无关。对任何只看 $(x_1,x_2)$ 的预测 $f$，在一个点上猜对的概率是 $0.9\cdot[f=\text{规则}]+0.1\cdot[f\ne\text{规则}]$，所以照着规则判是期望上最好的做法，期望准确率 90%；本课这份 2000 个点的测试集里实际翻了 209 个，照规则判对 1791 个（89.55%，显示成 89.5%）。模型在训练集上「对上」翻过的点，只是记住了那几个点，换到别的点上猜不中。

## 课文对照

| 课文、片子、画面里的说法 | 条目 |
| --- | --- |
| 表格每排一条记录，每列记一种信息。本课最后一列是类别 | 1 |
| 本课的树按一串是非题判，每问只看一个特征，小于等于阈值往左 | 2、3 |
| 叶子里多数是哪类就判哪类 | 4 |
| 横着或竖着的一刀，切成矩形 | 5 |
| 都试一遍，挑最纯的一刀；基尼不纯度：全是一类为 0，各一半最大 | 6、7 |
| 第一刀 x₁ ≤ t，片中 t 约 −0.05，不纯度 0.49 → 0.40 | 35 |
| 两边各自再挑，一层层往下分；贪心，不保证整棵树最好 | 8、9 |
| 深度是从树根往下最多问几次。本课未旋转的单树最深长到 10 层 | 10、48 |
| 深度 4 测试 85%，深度 10 训练全对、测试 82%。约一成训练点的类别随机翻过 | 11、34、36 |
| 一棵树不稳，重抽后切法可能变。本课 8 次重抽的范围是 78%–86% | 12、14、37 |
| 集成与随机森林，重抽数据、随机挑特征、投票可能抵消部分错误。本课 200 棵对 87%，单树对 82% | 16–19、33、38、50、51、53 |
| 本课的提升用均方误差，拟合类别减当前分数，乘学习率再相加。片中展示 12 个未翻签的训练点 | 21–23、25、33、49、53 |
| 2022 年研究比较 45 份中等大小的表格数据，各模型按验证集挑好设置后，树的集成平均在前 | 26、27 |
| 论文的三个解释，目标平滑的影响、无用特征的影响、列方向的影响 | 28、29、32、45、52 |
| 大数据子集里差距多半看起来在缩小。另一项研究认为很多数据上差距很小 | 30、31 |
| 预测题一：梯度提升 20 棵 → 200 棵 | 39 |
| 小测一：固定训练集和生树办法，有限棵数的测试分数仍可能浮动 | 20、38、46 |
| 预测题二、实验二：转 45° | 40、41 |
| 不擅长外推 | 42 |
| 新点翻没翻无法由位置预测。虚线是原规则在本课测试集上的 89.5% | 34、44 |
| 研究里的 XGBoost 是梯度提升的实现 | 43 |
| 论文数值分类基准上，作者提出原列方向有用 | 29、45 |
| 本课提升在 1–200 棵内的三个深度峰值，以及验证集选配置、测试集留到最后 | 47、53 |
| 回想题 | 13 |
