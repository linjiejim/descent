import type { SiteConfig } from "jim-learn/kit/config"

/*
 * Everything that names this course. jim-learn/kit (the shell, pages, account, build and scripts) reads its
 * brand, addresses and storage keys from here.
 *
 * vite.config.ts and the kit's Node scripts load it directly, so it imports nothing but a type.
 */
export const SITE = {
  name: "Descent",
  /** Where the built site will live. No trailing slash. */
  origin: "https://descent.linjiejim.com",
  title: "Descent · AI 原理",
  description: "从梯度下降到 Agent：亲手训练一个小语言模型，再把它拆开看。",
  /** 1200 × 630, made by `node scripts/og-home.mjs` */
  image: "/og.png",
  /** Prefix for localStorage / sessionStorage keys ("descent:done"), so courses on one origin never mix. */
  storageKey: "descent",
  /** This site's id in the shared account service (jim-learn's courses.ts). */
  accountApp: "descent",
  repo: "https://github.com/linjiejim/descent",
  author: { name: "Jim Lin", url: "https://jimlin.me" },
  /**
   * The brand mark's stroke, drawn on a filled 24 × 24 rounded square (the kit's BrandMark, public/favicon.svg,
   * share cards). A placeholder: a line stepping downhill.
   */
  mark: "M5 7.5L10 13L13 10L19 16.5",
  /** `npm run dev`. Ohmwork uses 5273, Headroom 5283; every course in the series gets its own. */
  devPort: 5291,
  /** English works at /en/… in development; it is built and offered once its text is written. */
  published: { en: false },
} satisfies SiteConfig
