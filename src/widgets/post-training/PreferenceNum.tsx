import { QUESTIONS, obedientCount } from "./preference-core.ts"
import n from "./preference-numbers.json"

/* The numbers of the recorded rule-labelled runs as the text quotes them, <PreferenceNum k="sceneAll" />. */
const rule = (taste: string) => n.rule.find((r) => r.taste === taste)!
const range = (taste: string, i: number) => {
  const v = rule(taste).sizes[i].runs.map((r) => r.liked)
  return `${Math.min(...v).toFixed(2)}–${Math.max(...v).toFixed(2)}`
}

export const PREFERENCE = {
  asked: String(QUESTIONS),
  obedient: String(obedientCount(n.before.follow)),
  sceneBefore: n.before.scene.toFixed(2),
  sceneTen: range("scene", 0),
  sceneAll: range("scene", 1),
  allPairs: String(rule("scene").sizes[1].n),
}

export function PreferenceNum({ k }: { k: keyof typeof PREFERENCE }) {
  return <span className="tabular">{PREFERENCE[k]}</span>
}
