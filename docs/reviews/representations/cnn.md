# representations/cnn 卷积：核查记录

## 主笔

**这节课有什么**
- 片子 6 章，草稿时长 3:30（210 秒），28 句、约 830 个汉字，12 个音效；没配音，时间轴是 `npm run films:draft` 估的。分章：图为什么不直接连 / 核、窗口和特征图 / 权重共享 / 图挪了，结果跟着挪 / 池化 / 接下来动手做什么。
- 2 个实验（都是「调」，都标 `live`）：「核在图上滑一遍」（`KernelLab`：拖窗口看 9 个乘积和它们的和，点格子改核，或换成 8 个学出来的核）；「把图挪一挪」（`ShiftLab`：挪数字，看像素、特征图、池化图）。外加 1 道押注题（`<Predict>`）、3 道小测、1 道回想题。
- 数值来源：卷积、池化、权重个数、挪动的对照全是浏览器里当场算的，函数在 `src/widgets/representations/cnn.ts`、`shifting.ts`，正文数字走 `CnnNum`。图是 MNIST 测试集里挑出的 10 张（每类第一张笔画离边至少 4 格的），8 个学出来的核来自 `scripts/data/representations/cnn.py` 训练的小网络（种子 20261208，前 20,000 张训练图，5 轮，一次训练）；原始记录是 `public/data/representations/cnn-digits.json`（18 KB）、`cnn-kernels.json`。这两个 JSON 用相对路径 import 进代码（不 fetch），所以实验、正文和片子读的是同一份字节，片子才能是 `t` 的纯函数。
- 底稿 `docs/facts/representations/cnn.md`：20 条，来源是 LeNet 论文全文（pdftotext 读的）、PyTorch Conv2d 文档、Azulay & Weiss 摘要页，推导写全了。

**偏离 OUTLINE**
- 实验里补零（same padding），所以窗口能贴在边上、特征图和原图一样大。没有讲步长、通道、ReLU 和多层叠加（叠加只在「哪里会错」和细究里讲了感受野的算式）。
- 池化放进了本课（OUTLINE 的关键词里有）。第二个实验把池化图一起摆出来。
- 没有用「不共享」那种方案当实验对象（不共享的权重没有训练过，比不了），只用权重个数的表格比较。

**公共文件**
- 只改了 `src/site/glossary-data.ts`（末尾新开一组 `representations/cnn`，5 条一条一行：卷积、卷积核、特征图、权重共享、池化）。没动别的公共文件。新文件：`src/widgets/representations/*`、`src/films/representations/cnn/*`、`src/content/representations/cnn.mdx`、`public/data/representations/cnn-*.json`、`scripts/data/representations/cnn.py`。
- `scripts/data/representations/cnn.py` 在这台满载的机器上跑了约 4 分钟；改过一次 `.detach()`（只消除警告），没重跑，数据文件是改之前跑出的，不影响内容。

**要主理人改 `curriculum.ts` 的**：没有。摘要「图像用共享的小窗口扫描，参数少，还能认出平移后的同一个图案」里「还能认出」说得偏满：本课实验给出的是「特征图跟着挪」，池化后只在整块挪时对得上。建议改成「图像用共享的小窗口扫描，参数少，图案挪到哪，结果就跟到哪」。

**自己拿不准、请核查重点看的地方**
1. 旁白 `paper`：「讲 LeNet 的那篇论文里说，缩小特征图的分辨率，能降低输出对位置挪动的敏感程度」，论文原句是「reducing the resolution of the feature map and reducing the sensitivity of the output to shifts and distortions」，里面是求平均的子采样；我们用的是取最大，旁白没写这一点，正文细究里写了。
2. 押注题答案：挪 1 格，池化图和「原池化图整体挪一块」比对不上。数字（最大差 2.737）来自 `pooledMismatch`，定义是和「向下取整、向上取整的整块挪法」里最接近的比。请核查这个定义有没有被说清。我试过「像素、特征图、池化图各自和没挪的图直接比」的差异百分比，结果杂乱（有的核池化图比特征图差得还多），所以没有写任何「池化降低了敏感度」的实验结论，只引了论文的说法并注明归属。
3. 「学出来的核」看起来没有手写的那么整齐，正文只说「训练一步步改出来的」，没有解释它们在找什么。
4. 正文 Recall 考的是 `math/vectors`（点积），不是前一节 `representations/embeddings`（还没合并）；同章里别的课合并后，主理人统一对一遍。
5. MNIST 官方页（yann.lecun.com/exdb/mnist）当天打不开，MNIST 的说法只引了 LeNet 论文 III.A，正文没有链接那个页面。
6. 联系表：每张都看过；脚本报的 layout 问题清零。草稿节奏里第 2 章前 3 秒（核卡片出现前）画面只有数字，已把核卡片提前到旁白「拿一个很小的表格」就出现。

**回想题**：按 OUTLINE 出的（考 math/vectors 的点积），不是按前一节出的。
