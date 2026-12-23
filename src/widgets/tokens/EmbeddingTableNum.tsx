import { TABLE_DATA as D } from "./embedding-table-data"

/** The numbers the lesson's text quotes, from embedding-table-data.ts (computed from the model; the test recomputes). */
const NUMS = {
  vocab: D.vocab,
  width: D.width,
  tableParams: D.tableParams,
  params: D.params,
  share: `${D.sharePct}%`,
  neverCount: D.never.count,
  neverChar: D.never.example,
  neverLowest: D.never.lowest.toFixed(3),
  farPartners: D.partners.far,
  nearPartners: D.partners.near,
  pool: D.pool,
  bedId: D.sentence[0].id,
  frontId: D.sentence[1].id,
  changedOnly: D.changed.only,
  changedMoved: D.changed.moved,
}

export function TableNum({ k }: { k: keyof typeof NUMS }) {
  return <span className="tabular">{NUMS[k]}</span>
}
