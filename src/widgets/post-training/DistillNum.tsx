import n from "./distillation-numbers.json"
import { loss2 } from "../pretraining/train-gpt-core.ts"
import { best } from "./DistillCurvesLab.tsx"

/* The numbers of the recorded students as the text quotes them, <DistillNum k="soft30" />. */
export const DISTILL = {
  teacher: loss2(n.teacher.loss),
  teacherParams: String(n.teacher.params),
  studentParams: String(n.studentParams),
  hard30: loss2(best(30, "hard")),
  soft30: loss2(best(30, "soft")),
  hard300: loss2(best(300, "hard")),
  soft300: loss2(best(300, "soft")),
}

export function DistillNum({ k }: { k: keyof typeof DISTILL }) {
  return <span className="tabular">{DISTILL[k]}</span>
}
