# 4.3 强化学习：主笔交付说明

四节都是字幕片（未配音），草稿时长：reward 2:00、q-learning 2:02、policy-gradient 2:01、rl-landmarks 2:00，各 5 章，18–21 句。

章末检查：`tsc`、本章组件与片子测试、`films.test.tsx`、`lessons.test.tsx`（rl 部分）、设计守卫与引擎测试通过；`audit --prefix rl`（1280 和 390 宽）无问题；联系表只出了浅色。audit 之后只改过片子。全套测试、build、深色联系表没跑。

环境和算法在 `src/engine/rl-*.ts`（纯 TypeScript、带种子），在 `src/engine/index.ts` 末尾各加一行导出；公共文件只改了这一处和 `glossary-data.ts`（4.3 的四组）。没有新依赖、没有下载的数据。查书时临时下载过 Sutton & Barto 和两篇论文的 PDF 到 `.cache/tmp/`，已删。

## reward

- 实验：五台机器拉 30 次，和 ε-贪心、UCB 同机器同运气比（`RewardBanditLab`）；500 组机器的平均（`RewardAverageLab`）。现场算。
- 拿不准：30 次里三种差距很小（17.3 / 18.0 / 19.0），课文照实写；UCB 的 c = 0.5 是本课选的。
- 回想题考 `pretraining/next-token`（4.2 还没合并），合并后看要不要换。

## q-learning

- 实验：看不见地图自己走（`QWalkLab`）；Q 表从零学、拖局数看分往回传、闯关（`QTrainLab`）。4 × 4 迷宫里加了一颗 +2 的「糖」，这是偏离大纲的地方：没有它，学习率和折扣几乎不影响结果。
- 默认设置（ε = 0.1）故意学不会：300 个种子里不到 5% 走到旗子；ε = 0.9 时 300/300。
- 闯关按当前种子判定，换种子结果可能变。

## policy-gradient

- 实验：拧两个旋钮投 30 球，和 REINFORCE 同一份手抖比（`PgThrowLab`）；200 个种子有无基线（`PgBaselineLab`）。现场算。
- 步子按 σ² 缩放过（细究里写了）。

## rl-landmarks

- 实验：五张案例卡（`RlCasesLab`）；仿 CoastRunners 的小网格钻空子（`RlHackLab`）。
- 案例卡没有计算出的数，`<Source>` 只有四种，先标了「示意」，说明里写了事实出处；要不要改由主理人定。
- 历史事实靠 Sutton & Barto 第 2 版（2018 年的书）和论文，AlphaGo 之后的进展没写。

## 要主理人改 `curriculum.ts` 的

- `rl-landmarks` 关键词可加「RLHF」「CoastRunners」。
- `q-learning` 关键词可加「探索率」「折扣」。
