import { CodeExcerpt } from "@/lab"
import loopSource from "../../../scripts/data/agent/loop.ts?raw"

/** The loop the recordings came from: the region of scripts/data/agent/loop.ts that the lesson walks through. */
export function LoopCode() {
  return <CodeExcerpt source={loopSource} region="loop" file="scripts/data/agent/loop.ts" className="my-6" />
}
