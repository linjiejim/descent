import { Link } from "react-router"
import { HomePage as CourseHome } from "jim-learn/kit"
import { Poem } from "./home/Poem"

/** The series' home page with this course's words and its opening: a small model halfway through a poem. */
export function HomePage() {
  return (
    <CourseHome
      title={
        <>
          {/* on a phone it breaks at the comma */}
          <span className="inline-block">亲手训练一个小语言模型，</span>
          <span className="inline-block">再把它拆开看</span>
        </>
      }
      lead="诗写到一半，下一个字是什么？点一下看看。"
      // not lazy: small, and complete before its model is there (home/Poem.tsx), so nothing moves when it comes
      demo={<Poem />}
      point={{
        title: "大模型写东西，也是这样一步接一个",
        text: (
          <>
            这些概率从哪来？从梯度下降讲起，一路讲到大模型和 Agent。一节大多在十分钟以内，先猜，再动手，再讲为什么。
            <span className="mt-3 block text-small">
              只想把 AI 用好？
              <Link to="/learn/start/map#short-route" className="text-foreground underline decoration-input underline-offset-4 hover:decoration-foreground">
                走 36 节的短路线
              </Link>
            </span>
          </>
        ),
      }}
    />
  )
}
