/**
 * The site's own share card, public/og.png: the home page's first screen at 1200 × 630, with the model halfway
 * through a poem. The kit's `jim-learn-og site` draws its own home page's layout, which this course doesn't use.
 * Needs `npm run dev`.
 *
 *   node scripts/og-home.mjs [http://localhost:5291]
 */
import { chromium } from "playwright-core"

const browser = await chromium.launch({ channel: "chrome" })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: "light", reducedMotion: "reduce" })
await page.goto(process.argv[2] ?? "http://localhost:5291/")
await page.locator("[data-next]").waitFor()
await page.evaluate(() => document.fonts.ready)
// the picture, not the page: nothing that only makes sense when it can be pressed, and the model larger
await page.addStyleTag({
  content: `
    header button, header a, main > section:first-child a, [data-source], [data-controls] { display: none !important }
    header { padding: 28px 48px 0 !important; height: auto !important }
    header span { font-size: 22px !important }
    header svg { width: 30px !important; height: 30px !important }
    main { max-width: 1104px !important }
    main > section:first-child { padding-top: 12px !important }
    main > section:nth-child(2) { padding-top: 0 !important; zoom: 1.13 }
    main > section:nth-child(n + 3), footer { display: none !important }
  `,
})
await page.waitForTimeout(300)
await page.screenshot({ path: "public/og.png" })
await browser.close()
console.log("public/og.png")
