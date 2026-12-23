import { makeQueue, metrics, runContinuous, runStatic, stepMs } from "./serving-core"

/* The queue the lab opens with. */
const reqs = makeQueue(1)
const eager = metrics(reqs, runStatic(reqs, "eager"))
const cont = metrics(reqs, runContinuous(reqs))

export const TEXT_NUMBERS = {
  eagerRate: eager.rate.toFixed(1),
  contRate: cont.rate.toFixed(1),
  eagerFirst: String(Math.round(eager.firstWait)),
  contFirst: String(Math.round(cont.firstWait)),
  one: (1000 / stepMs(1)).toFixed(0),
  eight: (1000 / stepMs(8)).toFixed(0),
}

export function ServeNum({ k }: { k: keyof typeof TEXT_NUMBERS }) {
  return <span className="tabular">{TEXT_NUMBERS[k]}</span>
}
