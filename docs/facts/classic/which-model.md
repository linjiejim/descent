# 事实底稿：什么时候不需要深度学习（`classic/which-model`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文；`代码` 表示这个数由本课的代码当场算出，测试断言同一个数（`src/widgets/classic/which-model.test.tsx`、`src/films/classic/which-model/film.test.ts`）。来源都在 2026-12-08 由主笔打开读过，条目后附读到的原句（WebFetch 读网页；PDF 下载后用 `pdftotext` 抽出文字读）。

## 条目

### 方法和概念

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 深度学习用由多层处理层组成的模型学习数据的表示；用反向传播告诉机器每一层的参数该怎么改（各层一起训练） | 定论 | LeCun、Bengio、Hinton，「Deep learning」，*Nature* 521, 436–444（2015），<https://www.cs.toronto.edu/~hinton/absps/NatureDeepReview.pdf>，摘要：「Deep learning allows computational models that are composed of multiple processing layers to learn representations of data with multiple levels of abstraction.」「by using the backpropagation algorithm to indicate how a machine should change its internal parameters that are used to compute the representation in each layer」 | 开 | 片子 `dl`（「很多层可调的函数叠在一起训练」）、`神经网络` 的 Term 说明 |
| 2 | 深度学习大大刷新了语音识别、视觉物体识别等任务的最好成绩 | 定论（2015 年的综述） | 同上，摘要：「These methods have dramatically improved the state-of-the-art in speech recognition, visual object recognition, object detection」 | 开 | 片子 `dl`（「看图、听声音，它刷新了以前的最好成绩」） |
| 3 | 传统机器学习处理原始数据（如图像的像素值）的能力有限：几十年里，要靠细致的工程和大量领域知识设计特征提取器，把原始数据变成合适的特征，再交给分类器 | 定论 | 同上，正文第 2 段：「Conventional machine-learning techniques were limited in their ability to process natural data in their raw form. For decades, constructing a pattern-recognition or machine-learning system required careful engineering and considerable domain expertise to design a feature extractor that transformed the raw data (such as the pixel values of an image) into a suitable internal representation or feature vector」 | 开 | 片子 `feat`；术语「特征工程」；小测三 |
| 4 | 表示学习让机器直接吃原始数据、自己找出检测或分类需要的表示；深度学习的关键是各层特征不是工程师设计的，而是从数据里学的 | 定论 | 同上：「Representation learning is a set of methods that allows a machine to be fed with raw data and to automatically discover the representations needed for detection or classification.」「The key aspect of deep learning is that these layers of features are not designed by human engineers: they are learned from data using a general-purpose learning procedure.」 | 开 | 片子 `learn`、第 5 章 `why`；小结；小测三 |
| 5 | 深度卷积网络在图像、视频、语音、音频上带来突破，循环网络在文本、语音这类序列数据上表现突出（图像、声音、文字这类原始数据是深度学习的长项） | 定论 | 同上，摘要：「Deep convolutional nets have brought about breakthroughs in processing images, video, speech and audio, whereas recurrent nets have shone light on sequential data such as text and speech.」 | 开 | 片子 `four`、第 5 章标题；正文「代价」第 4 条；小结 |
| 6 | 「特征工程」指人来设计、从原始数据里算出有用的量（hand-engineered features）；常见的做法是在人工设计的特征上接一个简单的（线性）分类器 | 定论 | 同上，第 3 条原句（design a feature extractor）；Supervised learning 一节：「Many of the current practical applications of machine learning use linear classifiers on top of hand-engineered features.」；同文：「the aim of researchers has been to replace hand-engineered features with trainable multilayer networks」 | 开 | 术语「特征工程」；片子 `feat`（「再交给简单的模型」）、`fe` 的 Term；小测三 |
| 7 | 线性模型：预测 = 各个特征的加权和再加一个常数（$\hat y = w_1x_1+\dots+w_dx_d+b$）；做是非判断时再过一个 sigmoid（逻辑回归，用引擎的 `bceWithLogits`） | 定论 | Zhang 等，*Dive into Deep Learning* §2.1.1.2 The Linear Model，<https://d2l.ai/chapter_linear-regression/linear-regression.html>：「The linear assumption posits that the target can be approximated by a weighted sum of the features plus an offset」，式 (2.1.2)；引擎 `src/engine/nn.ts` 的注释「logistic regression is a Linear(nIn, 1) with bceWithLogits」 | 开 | 片子 `base`（「各列乘上系数相加，再加一个常数」）、屏幕上的式子 |
| 8 | 决策树按数据的特征学出简单的判断规则；每个节点选一个特征和一个阈值把数据分成两份 | 定论 | scikit-learn 文档 §1.10 Decision Trees，<https://scikit-learn.org/stable/modules/tree.html>：「The goal is to create a model that predicts the value of a target variable by learning simple decision rules inferred from the data features.」§1.10.7：「For each candidate split θ = (j, t_m) consisting of a feature j and threshold t_m, partition the data into Q_m^left(θ) and Q_m^right(θ) subsets」 | 开 | 片子 `tree`（「按这样的门槛，一刀一刀把数据切开」） |
| 9 | 集成方法把多个基础模型的预测合起来；梯度提升树每一轮拟合当前损失的负梯度，各棵树相加；GBDT 在表格数据上是很好的模型 | 定论 | scikit-learn 文档 §1.11 Ensembles，<https://scikit-learn.org/stable/modules/ensemble.html>：「Ensemble methods combine the predictions of several base estimators」；§1.11.1：「GBDT is an excellent model for both regression and classification, in particular for tabular data.」；§1.11.1.2.3：「GBRT regressors are additive models」「the estimator h_m is fitted to predict the negative gradients of the samples」 | 开 | 片子 `tree`（「很多棵树合起来，叫树模型集成」）；实验的「树模型集成」 |
| 10 | 实验里梯度提升树的做法：XGBoost 的二阶形式，叶子值 $-G/(H+\lambda)$，分裂增益 $G_L^2/(H_L+\lambda)+G_R^2/(H_R+\lambda)-G^2/(H+\lambda)$（论文式子前另有 ½ 和 −γ，只差一个常数倍和门槛，不改变挑哪个分裂）；每棵树乘一个缩小系数 η（shrinkage） | 定论 | Chen、Guestrin，「XGBoost: A Scalable Tree Boosting System」，KDD 2016，<https://arxiv.org/abs/1603.02754>，§2.2 式 (5)(7)：「are first and second order gradient statistics on the loss function」「the loss reduction after the split is given by」；§2.3：「Shrinkage scales newly added weights by a factor η after each step of tree boosting」 | 开 | `which-gbdt.ts` 的注释；实验 `Source` 的说明（学习率 0.1） |
| 11 | 「表格数据」：每一列是不同性质的量；把图像和「每一列是同一种信号在不同传感器上的读数」的信号数据排除在外 | 定论（基准研究的定义） | Grinsztajn、Oyallon、Varoquaux，「Why do tree-based models still outperform deep learning on typical tabular data?」，NeurIPS 2022 Datasets and Benchmarks Track，<https://arxiv.org/abs/2207.08815>（HTML 版 <https://arxiv.org/html/2207.08815>），§3.1：「Columns should correspond to features of different nature.」「This excludes images or signal datasets where each column corresponds to the same signal on different sensors.」；会议页 <https://proceedings.neurips.cc/paper_files/paper/2022/hash/0378c7692da36807bdec87ab043cdadc-Abstract-Datasets_and_Benchmarks.html> | 开 | 术语「表格数据」（「每行一个对象，每列一个有含义的量」）；片子 `table`；细究 |

### 选哪一类：规则、基线、留出数据、数据量

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 12 | 不必非用机器学习：机器学习需要数据；简单的启发式规则能先把产品做出来；机器学习不是非用不可时，有数据之前别用 | 主流做法（一份工程实践指南的建议） | Martin Zinkevich，*Rules of Machine Learning: Best Practices for ML Engineering*，<https://developers.google.com/machine-learning/guides/rules-of-ml>，Rule #1「Don't be afraid to launch a product without machine learning.」：「Machine learning is cool, but it requires data.」「If machine learning is not absolutely required for your product, don't use it until you have data.」 | 开 | 片子 `feeRule`（「规则写得清，就直接写」）；小结第 1 条 |
| 13 | 复杂的启发式规则难以维护；有了数据、目标清楚以后，转向机器学习 | 主流做法（同上） | 同上，Rule #3「Choose machine learning over a complex heuristic.」：「A complex heuristic is unmaintainable.」「Once you have data and a basic idea of what you are trying to accomplish, move on to machine learning.」 | 开 | 片子 `feeRule`（「多到写不清、改不动，才轮到机器学习」）；正文「代价」第 2 条；小结第 1 条 |
| 14 | 第一个模型保持简单；简单模型给出基线指标，用来检验更复杂的模型 | 主流做法（同上） | 同上，Rule #4「Keep the first model simple and get the infrastructure right.」：「Your simple model provides you with baseline metrics and a baseline behavior that you can use to test more complex models.」 | 开 | 术语「基线」；片子 `base`；正文「诊断台」第 1 段；小测一；小结 |
| 15 | 选模型和超参数不能看训练误差，要用训练时没用过的验证数据比 | 定论 | d2l §2.6 Generalization，<https://d2l.ai/chapter_linear-regression/generalization.html>：「We can never choose hyperparameters by minimizing training error.」；验证集的作用「to compare candidate hyperparameter settings and select the winner」 | 开 | 片子 `todo3`、第 6 章 `why`；正文；小测二；小结最后一条 |
| 16 | 模型相对数据量太灵活时，会把训练样本里的随机噪声也拟合进去（过拟合）；模型太复杂是相对于信号和能约束它的数据量而言的；多收集数据是压低方差最直接的办法 | 定论 | 同上 §2.6：「so flexible relative to the dataset size that it fits the random noise in the training examples」「it is only too complex relative to the signal and data available to constrain it」「the most direct way to crush variance is to collect more training data」 | 开 | 片子 `memo`、`fail`（「连噪声都背下来了」「过拟合」）、`base`（「数据多了，再看复杂的能不能赢它」）；正文；小测二；小结第 3 条 |
| 17 | 数据很少时，再固定留出一部分做验证，训练和验证的数据都太少，验证也不可靠 | 定论 | 同上 §2.6：a 20% validation set「leaves too few examples to train on and too few to validate reliably」 | 开 | 细究「这四个案子是怎么造的」（「留出的那部分也太少，看不准」） |
| 18 | 迁移学习把在源数据集上学到的东西转到目标数据集；微调是迁移学习的常用技术；目标数据集比源数据集小得多时，微调有助于提高泛化 | 定论 | d2l「Fine-Tuning」一节（当前网页版编号 §20.2），<https://d2l.ai/chapter_computer-vision/fine-tuning.html>：「to transfer the knowledge learned from the source dataset to the target dataset」「a common technique in transfer learning: fine-tuning」「When target datasets are much smaller than source datasets, fine-tuning helps to improve models' generalization ability.」 | 开 | 片子 `finetune`；正文「代价」第 4 条；小结第 4 条 |
| 19 | 价目表（产生标签的规则）一改，从旧订单学出来的模型学的还是旧价格；要学新价格，就要有按新价格算的订单，再训练一遍 | 定论 | 推导 A；实验：同一个网络在新价格上平均差 4.12 元（第 31 条） | 推导 | 片子 `feeChange`；实验的 `LabNote`（「要等新订单攒够，再训练一遍」） |

### 表格数据：基准研究和新的进展

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 20 | 2022 年 Grinsztajn 等的基准研究：45 个表格数据集；训练数据超过一万行的截到一万行；在这个中等规模上（约一万行），树模型（随机森林、梯度提升树、XGBoost）仍然领先于深度学习模型（MLP、ResNet、FT-Transformer、SAINT） | 定论（这项研究的结果） | 第 11 条的论文：摘要「tree-based models remain state-of-the-art on medium-sized data (∼10K samples)」；§3.1「we compiled 45 tabular datasets from various domains」；§3.2「We truncate the training set to 10,000 samples for bigger datasets.」；§4.1 树模型「3 state-of-the-art models」RandomForest、GradientBoostingTrees、XGBoost，深度模型「We benchmark the following deep models:」MLP、Resnet、FT_Transformer、SAINT；§4：「Tree-based models are superior for every random search budget」 | 开 | 片子 `bench`；细究「还没有定论」；小测一的提示；小结第 2 条 |
| 21 | 论文的解释之一：这些数据集里的目标函数不平滑，神经网络倾向于学出平滑的（低频的）函数，拟合这种不规则的函数不如树模型 | 主流解释（论文给的解释） | 同上，§5.2「Finding 1: NNs are biased to overly smooth solutions」：「Such results suggest that the target functions in our datasets are not smooth,」「and that NNs struggle to fit these irregular functions compared to tree-based models.」 | 开 | 片子 `why`（说成「论文的解释之一」）；细究 |
| 22 | 论文的另两条解释：多层感知机这类网络对无关的特征更不稳健（去掉无关特征差距缩小，加上就变大）；表格数据的方向有意义，旋转不变的学习方法会丢掉这层信息 | 主流解释（同上） | 同上，§5.3：「This shows that MLPs are less robust to uninformative features」「while adding uninformative features widens the gap.」；去掉无关特征「reduces the performance gap between MLPs (Resnet) and the other models」；§5.4「Finding 3: Data are non invariant by rotation, so should be learning procedures」「the information contained in the orientation of the data is lost」 | 开 | 细究「还没有定论」；实验「猜续订」开关的 `LabNote`（只说「这份数据上」） |
| 23 | 同一论文附录：训练数据更多时，多数情况下神经网络和树模型的差距缩小；作者说严格研究留待以后 | 定论（这项研究的观察） | 同上，§A.2.2：「it seems that, in most cases, increasing the train set size reduces the gap between neural networks and tree-based models.」「We leave a rigorous study of this trend to future work.」 | 开 | 细究「还没有定论」 |
| 24 | 2025 年 Hollmann 等在 *Nature* 发表 TabPFN：一个在数百万个合成数据集上预先训练的、Transformer 编码器变体的表格模型；在一万行以内的数据上大幅超过此前所有方法（对比的有随机森林、XGBoost、CatBoost、LightGBM 等）；评测限于一万行、500 列以内，更大的数据和规律很不平滑的回归问题上，CatBoost、XGBoost 或 AutoGluon 一类方法可能更好 | 有争议或在变（一篇论文的报告） | Hollmann 等，「Accurate predictions on small data with a tabular foundation model」，*Nature* 637, 319–326（2025），DOI 10.1038/s41586-024-08328-6；全文（Europe PMC，PMC11711098）<https://www.ebi.ac.uk/europepmc/webservices/rest/PMC11711098/fullTextXML>：「outperforms all previous methods on datasets with up to 10,000 samples by a wide margin」「Our architecture is a variation of the original transformer encoder.」「pre-trained on millions of synthetic datasets」；对比方法「tree-based methods (random forest, XGBoost (XGB), CatBoost, LightGBM), linear models」；When to use TabPFN：「For larger datasets and highly non-smooth regression datasets,」「approaches such as CatBoost, XGB or AutoGluon are likely to outperform TabPFN.」；Limitations：「our evaluation focused on datasets with up to 10,000 samples and 500 features;」 | 开 | 片子 `change`（「也有论文报告……超过了它们。结论还在变」）；细究「还没有定论」；正文「代价」第 3 条 |
| 25 | 梯度提升树在表格数据上占主导已有二十年 | 定论（论文的说法） | 同上，摘要：「have dominated tabular data for the past 20 years」 | 开 | 只在底稿里作背景，课文没用 |

### 2012 年的图像识别比赛

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 26 | ILSVRC-2012 比赛里，一个深度卷积神经网络的前五错误率是 15.3%，第二名是 26.2%；前五错误率 = 模型认为最可能的五个标签里都没有正确标签的测试图像所占的比例 | 定论 | Krizhevsky、Sutskever、Hinton，「ImageNet Classification with Deep Convolutional Neural Networks」，NeurIPS 2012，<https://papers.nips.cc/paper_files/paper/2012/file/c399862d3b9d6b76c8436e924a68c45b-Paper.pdf>，摘要：「We also entered a variant of this model in the ILSVRC-2012 competition and achieved a winning top-5 test error rate of 15.3%, compared to 26.2% achieved by the second-best entry.」§2：「the top-5 error rate is the fraction of test images for which the correct label is not among the five labels considered most probable by the model.」（注：NeurIPS 网页上的摘要是另一个版本，只有 ILSVRC-2010 的数；PDF 里的摘要有上面这句。） | 开 | 片子 `imagenet`（「给五个候选都没猜中的比例」） |
| 27 | 同一比赛后来被深度学习综述描述为：深度卷积网络把错误率降到接近最好的其他方法的一半 | 定论 | 第 1 条的综述：「they achieved spectacular results, almost halving the error rates of the best competing approaches」 | 开 | 只在底稿里，课文没用（片子直接念两个数） |

### 回想题（上一节）

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 28 | 聚类在没有标签的数据里把样本分组；降维（如主成分分析）把多列数据分解成少数几个能解释最多变化的方向，可以投到两维上看 | 定论 | scikit-learn 文档 §2.3 Clustering，<https://scikit-learn.org/stable/modules/clustering.html>：「Clustering of unlabeled data can be performed with the module sklearn.cluster.」；§2.5.1.1，<https://scikit-learn.org/stable/modules/decomposition.html>：「PCA is used to decompose a multivariate dataset in a set of successive orthogonal components that explain a maximum amount of the variance.」「projected on the 2 dimensions that explain most variance」（这两节都在文档的「2. Unsupervised learning」下） | 开 | 回想题（按大纲出，`classic/unsupervised` 合并后要对一遍） |
| 29 | 有监督学习要有标好的例子：每个样本标上类别 | 定论 | 第 1 条的综述，Supervised learning 一节：「We first collect a large data set of images of houses, cars, people and pets, each labelled with its category.」 | 开 | 回想题的解释（「要预测谁会流失，得有标好的例子」） |

### 实验里的数（代码）

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 30 | 四份合成数据的造法：算运费 4 个区域，首重（1 公斤以内）8/10/12/15 元，续重每公斤（向上取整）2/3/5/8 元，重量在 0.1–20 公斤之间按对数均匀取，300 条训练、1000 条留出；猜续订 12 列（8 列有用、4 列无关），标签 = 几道门槛（登录 ≥ 10 天、自动续费、投诉 ≥ 2 次、用了 ≥ 12 个月、月费 ≥ 99 且登录 < 18 天、设备 ≥ 3）的加权和加逻辑斯谛噪声，2000 训练、2000 留出；估销量 5 列，杯数 = 30 + 5(气温 − 15) − 下雨 × (10 + 2.5(气温 − 15)) + 18 周末 + 15 活动 + 0.8 减价 + 标准差 12 的正态噪声，取整、不小于 0，20 天训练（开关：2000 天）、500 天留出；听故障 64 个点 = 振幅 0.5–1.5、频率 0.02–0.06 的正弦 + 标准差 0.3 的噪声，有故障的再加振幅 0.25–0.5、频率 0.3–0.4 的正弦，2000 训练、1000 留出 | 定论 | `src/widgets/classic/which-model.ts`：`FEE_TABLE`、`feeRows`、`renewScore`、`renewRows`、`salesTruth`、`salesRows`、`waveParts`、`SIZES`；种子 `SEED` = 101/202/303/404 | 代码 | 细究「这四个案子是怎么造的」；实验 `Source` |
| 31 | 默认条件下留出数据上的成绩：算运费 写规则 0、树模型集成 0.98 元、神经网络 1.14 元、线性模型 8.12 元；猜续订 树模型集成 86.1%、线性模型 82.2%（82.15）、神经网络 80.3%（80.35）；估销量 线性模型 14.15 杯、树模型集成 17.73 杯、神经网络 19.24 杯（训练数据上 1.26 杯）；听故障 神经网络 91.4%、树模型集成 68.3%、线性模型 49.9%。所以神经网络只在「听故障」一个案子上最好 | 定论 | `which-model.ts` 的 `training`、`score`；`which-model.test.tsx`「the four cases: held-out scores」 | 代码 | 预测题的答案和解释；实验；片子 `feeErr`、`memo`、`fail`；正文「代价」最后一条（「训练数据上几乎不错……三类里最差」） |
| 32 | 开关打开后：算运费（新价目表，模型不重训）规则 0、神经网络 4.12 元、树模型集成 3.59 元；猜续订去掉 4 列无关的列，神经网络 80.35% → 83.10%、树模型集成 86.10% → 86.45%，仍然领先；估销量 2000 天，树模型集成 10.12、神经网络 10.34、线性模型 11.64 杯，且神经网络学到的「气温从 20 到 35 度多卖的杯数」雨天不到晴天的 0.75 倍；听故障只用一个特征（相邻两点差值的平方和），线性模型 91.9%，神经网络在原始波形上 91.4% | 定论 | 同上；测试「…with the new table」「…without the 4 unrelated columns」「…with 2000 days」「…with one hand-made feature」 | 代码 | 实验的 `LabNote`；片子 `feeChange`；小测三的提示 |
| 33 | 换 5 组随机种子（11、22、33、44、55）重新生成数据并训练，四个案子留出数据上最好的那一类都不变（写规则、树模型集成、线性模型、神经网络） | 定论 | 测试「the same verdicts on other draws of the data」 | 代码 | 细究「这四个案子是怎么造的」 |
| 34 | 片子里的数：算运费的历史订单 300 条、新订单 1000 条；猜续订第一棵树的第一刀是「上月登录天数 < 9.5」（即不到 10 天）：不到 10 天的 664 人里续订 28%，10 天以上的 1336 人里 82%；第二刀左边「月费 < 89」（即不到 99 元）42% / 8%，右边「近三月投诉 < 1.5」（即不到 2 次）87% / 43%；按登录天数的续订比例（训练数据）；估销量的网络有 1281 个参数（5×32+32 + 32×32+32 + 32+1）；听故障画的那段波形差值平方和 21.3，正常的一段 7.0；圈出的那一点 −1.24 | 定论 | `Film.tsx` 的 `filmNumbers()`、`RENEW`、`firstTree`、`netParams`；`film.test.ts` | 代码 | 片子 |
| 35 | 实验的三类模型同一组设置：线性模型全量数据 AdamW 600 步；神经网络 2 层各 32 个单元、ReLU、AdamW（学习率 0.003、权重衰减 1e-4）、每批 32 行、2000 步；树模型集成 150 棵、深 3 层、学习率 0.1、λ = 1、叶子至少 5 行；输入按训练数据标准化（树模型用原始值） | 定论 | `which-model.ts` 的 `LINEAR`、`NET`，`which-gbdt.ts` 的 `BOOST_DEFAULTS` | 代码 | 实验 `Source`；细究（「没有为哪个案子细调」） |
| 36 | 「听故障」里单看一个采样点几乎分不出有没有故障：在训练数据上为每个采样点挑最好的一刀，拿到留出数据上，64 个点里最好的也不到 58% | 定论 | 测试「听故障: one sample alone tells little」 | 代码 | 片子 `wave`（「单看一个点看不出来」）、屏幕「这一点：−1.24，看不出有没有故障」；预测题的解释 |

### 推导 A：规则改了，模型为什么跟不上

监督学习的模型从 (输入, 标签) 的例子里学（第 29 条）。算运费的标签由价目表算出；价目表改了，新订单的标签按新表算，旧订单的标签还是旧表的。模型只见过旧订单，学到的是旧表的近似，所以在新订单上会错；要学新表，必须有按新表标好的订单，再训练一遍。规则本身就是那张表，改表即可。实验里同一个网络、同样的旧订单，在按新表算的 1000 条新订单上平均差 4.12 元（第 32 条）。

### 推导 B：线性模型表达不了「下雨天，气温的影响变小」

线性模型的预测是 $\sum_i w_i x_i + b$（第 7 条），气温那一项是 $w_{\text{温}}\cdot$气温，不管下不下雨，气温每升一度都加同样的 $w_{\text{温}}$。估销量的真实规律里，晴天气温每升一度多 5 杯，雨天只多 2.5 杯（第 30 条的式子：$5 - 2.5\cdot$下雨）。所以线性模型在这五列上写不出这条规律（要额外加一列「气温 × 下雨」才行）。树模型和神经网络不受这个限制；数据够多（2000 天）时，网络学到的雨天斜率不到晴天的 0.75 倍（第 32 条），误差也低于线性模型。

## 写法提醒

- 「表格数据上树模型集成领先」一律说成「2022 年的一项基准研究」「中等规模」，并带上「结论在变」（第 20、24 条）；不写「树模型总是更好」。
- 四个案子的结果都是「这份合成数据上」的；推广只引用论文。
- 「神经网络倾向于学出平滑的函数」是论文的解释，旁白说「论文的解释之一」。
- 不拟人：网络「学出」特征，不「理解」。
