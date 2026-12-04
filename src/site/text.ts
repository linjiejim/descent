import type { Locale, TextOverrides } from "jim-learn/kit/config"

/*
 * Where this course's words differ from the kit's (jim-learn/kit text.ts): search, the glossary's example, and the
 * page descriptions the build writes. Only Chinese for now; English falls back to the kit's own words.
 * The build reads it in Node too (src/site/seo.ts), so it imports nothing but types.
 */
export const TEXT: Partial<Record<Locale, TextOverrides>> = {
  zh: {
    search: { placeholder: "搜索课程和术语" },
    glossary: { placeholder: "例如：梯度、损失、注意力" },
  },
}
