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

## 部署

推到 `main` 就上线：`.github/workflows/deploy.yml` 跑测试和构建，把 `dist/` 发到 GitHub Pages，地址 https://descent.linjiejim.com 。Pull request 上只跑检查，不发布。自定义域名、DNS（腾讯云 DNSPod：`CNAME descent → linjiejim.github.io.`）和 HTTPS 在仓库的 Pages 设置里配过一次，以后不用动。

登录和进度同步还没开：账号服务要先放行 `https://descent.linjiejim.com`（登记在 jim-learn 的 `courses.ts`，服务更新后生效），再加仓库变量 `VITE_ACCOUNT_BASE = https://account.jimlin.me`，重新部署一次。没有这个变量时，进度只存在浏览器里。

## 许可证

[MIT](LICENSE)。唐诗语料来自 [chinese-poetry](https://github.com/chinese-poetry/chinese-poetry)（MIT，诗作本身是公有领域）；手写数字样例来自 MNIST 测试集，不在本仓库的许可范围内。
