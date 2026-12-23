# Descent · AI 原理

一门交互式课程：从梯度下降到 Agent，亲手训练一个小语言模型，再把它拆开看。线上地址 https://descent.linjiejim.com 。

和 Ohmwork、Turnery、Headroom 同一个系列，外壳、课程页、小测、图表、进度同步和版面检查都来自共用底座 [jim-learn kit](https://github.com/linjiejim/jim-learn)（接法见它的 `docs/kit.md`）。本仓库只放这门课自己的东西：课文、交互组件、颜色含义和目录。

```bash
npm install
npm run dev     # http://localhost:5291
npm test        # vitest
npm run build   # 类型检查 + 每页一份 HTML
```

目录：`src/curriculum/curriculum.ts` 是全课目录，课文在 `src/content/<章>/<课>.mdx`，没有课文的课显示「编写中」。英文版还没发布，只在开发环境的 `/en` 能看到。各课进度见 [docs/PROGRESS.md](docs/PROGRESS.md)，怎么写见 [docs/AUTHORING.md](docs/AUTHORING.md)。
