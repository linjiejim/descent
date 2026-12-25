# Descent · AI 原理

**https://descent.linjiejim.com**

一门交互式课程：从梯度下降到 Agent，亲手训练一个小语言模型，再把它拆开看。不要求会写代码，用到的数学哪里不会补哪里。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/home-dark.png">
  <img alt="Descent 首页：稿纸上一首五言诗写到「不知何」，下一格是问号，右边是模型给下一个字的概率" src="docs/images/home-light.png">
</picture>

## 每节课长什么样

- **先看一段讲解**：带字幕的动画，把这节课的知识点过一遍（第一节直接上手，没有动画）。
- **先猜再动手**：先押一个结果，再到实验里去看。能用真模型的地方都用真模型：有的在浏览器里现场训练，有的拿训练好的权重现场算，大模型的部分放真实调用的记录。
- **数字有来处**：每个实验都标着数值从哪来，分现场算、预计算、真实记录、示意四种，点开有说明。
- **养一个自己的模型**：从一条直线开始，一路养成会写五言诗的小 GPT。
- 一节大多在十分钟以内，至少两道小测，错误选项来自真实的误解。

全课 25 章、120 节，约 17 小时：机器怎么学、神经网络、Transformer、炼成大模型、扩散和多模态、可解释性和评测，最后是检索、Agent 和上线。不想学训练原理、只想把 AI 用好的，《全课地图》里有一条 36 节的短路线。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/chapters-dark.png">
  <img alt="首页的目录：每章一张卡片，一张示意图加一句话，鼠标指着的那张飘出这一章的关键词" src="docs/images/chapters-light.png">
</picture>

## 运行

```bash
npm install
npm run dev     # http://localhost:5291
npm test        # vitest
npm run build   # 类型检查 + 每页一份 HTML
```

和 Ohmwork、Turnery、Headroom、Whitespace 同一个系列，外壳、首页骨架、课程页、小测、图表、进度同步和版面检查都来自共用底座 [jim-learn kit](https://github.com/linjiejim/jim-learn)（接法见它的 `docs/kit.md`）。本仓库只放这门课自己的东西：课文、讲解动画、交互组件、小模型引擎、示意图、颜色含义和目录。

`src/curriculum/curriculum.ts` 是全课目录，课文在 `src/content/<章>/<课>.mdx`。英文版还没发布，只在开发环境的 `/en` 能看到。各课进度见 [docs/PROGRESS.md](docs/PROGRESS.md)，怎么写见 [docs/AUTHORING.md](docs/AUTHORING.md)。

首页改过以后，开着开发服务器重画分享图和上面的截图：`npx jim-learn-og site`、`npx jim-learn-og readme`。

## 部署

推到 `main` 就上线：`.github/workflows/deploy.yml` 跑测试和构建，把 `dist/` 发到 GitHub Pages，地址 https://descent.linjiejim.com 。Pull request 上只跑检查，不发布。自定义域名、DNS（腾讯云 DNSPod：`CNAME descent → linjiejim.github.io.`）和 HTTPS 在仓库的 Pages 设置里配过一次，以后不用动。

登录和进度同步还没开：账号服务要先放行 `https://descent.linjiejim.com`（登记在 jim-learn 的 `courses.ts`，服务更新后生效），再加仓库变量 `VITE_ACCOUNT_BASE = https://account.jimlin.me`，重新部署一次。没有这个变量时，进度只存在浏览器里。

## 许可证

[MIT](LICENSE)。唐诗语料来自 [chinese-poetry](https://github.com/chinese-poetry/chinese-poetry)（MIT，诗作本身是公有领域）；手写数字样例来自 MNIST 测试集，不在本仓库的许可范围内。
