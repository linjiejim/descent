/*
 * npm run facts:stale [-- <months>]
 *
 * Lists the entries in src/site/dated-facts.ts last checked more than <months> ago (default 6), oldest first,
 * so someone can open each source and update value and asOf. Prints and exits 0; it does not fail a build.
 */
import { DATED_FACTS, formatAsOf, staleFacts } from "../src/site/dated-facts.ts"

const arg = process.argv[2]
const months = arg === undefined ? 6 : Number(arg)
if (!Number.isInteger(months) || months < 0) {
  console.error(`用法：npm run facts:stale -- <月数>（整数，默认 6），收到 "${arg}"`)
  process.exit(2)
}

const total = Object.keys(DATED_FACTS).length
const stale = staleFacts(DATED_FACTS, months)
if (stale.length === 0) {
  console.log(`共 ${total} 条，没有超过 ${months} 个月没复查的。`)
} else {
  console.log(`共 ${total} 条，${stale.length} 条超过 ${months} 个月没复查：\n`)
  for (const { id, fact, age } of stale) {
    console.log(`  ${id}  ${fact.value}  截至 ${formatAsOf(fact.asOf)}（${age} 个月前）`)
    console.log(`    ${fact.source}`)
  }
}
