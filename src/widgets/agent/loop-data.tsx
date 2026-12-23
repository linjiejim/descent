import * as React from "react";
import { formatCount } from "jim-learn/kit/lab";
import {
  parseRecording,
  type Part,
  type ReplayRecording,
  type RequestEvent,
  type ResponseEvent,
  type ToolResultEvent,
} from "@/lab";

/*
 * The agent/loop recordings, loaded once and shared by the replay and by every number the lesson text quotes, so
 * the prose is rendered from the same files the replay shows. Re-record and the text follows; the sentences that
 * have to be written by hand are checked against the recordings in loop-data.test.tsx.
 */

export const LOOP_FILES = {
  tools: "/data/agent/refund-tools.json",
  none: "/data/agent/refund-none.json",
  limit: "/data/agent/refund-limit.json",
  /** The raw file of the tools variant: the measurement requests for the first call's items live only here. */
  toolsRaw: "/data/agent/refund-tools.raw.json",
} as const;

export interface LoopData {
  tools: ReplayRecording;
  none: ReplayRecording;
  limit: ReplayRecording;
  /** From the raw file: input tokens of system prompt + question with no tools, and with each tool alone. */
  measured: { noToolInput: number; oneToolInput: Record<string, number> };
}

export function toLoopData(files: {
  tools: unknown;
  none: unknown;
  limit: unknown;
  toolsRaw: any;
}): LoopData {
  const tc = files.toolsRaw.tokenCounts;
  return {
    tools: parseRecording(files.tools),
    none: parseRecording(files.none),
    limit: parseRecording(files.limit),
    measured: { noToolInput: tc.noToolInput, oneToolInput: tc.oneToolInput },
  };
}

let loading: Promise<LoopData> | null = null;

function load(): Promise<LoopData> {
  loading ??= Promise.all(
    Object.values(LOOP_FILES).map(async (u) => {
      const res = await fetch(u);
      if (!res.ok) throw new Error(`${u}: ${res.status}`);
      return res.json();
    }),
  ).then(([tools, none, limit, toolsRaw]) =>
    toLoopData({ tools, none, limit, toolsRaw }),
  );
  loading.catch(() => (loading = null));
  return loading;
}

type State =
  | { status: "loading" }
  | { status: "ready"; data: LoopData }
  | { status: "error"; error: string };

export function useLoopData(): State {
  const [state, setState] = React.useState<State>({ status: "loading" });
  React.useEffect(() => {
    let live = true;
    load().then(
      (data) => live && setState({ status: "ready", data }),
      (err: unknown) =>
        live &&
        setState({
          status: "error",
          error: err instanceof Error ? err.message : String(err),
        }),
    );
    return () => {
      live = false;
    };
  }, []);
  return state;
}

// ---------- reading the recordings ----------

export const responses = (r: ReplayRecording) =>
  r.events.filter((e): e is ResponseEvent => e.kind === "response");
export const requests = (r: ReplayRecording) =>
  r.events.filter((e): e is RequestEvent => e.kind === "request");
export const inputs = (r: ReplayRecording) =>
  responses(r).map((e) => e.usage.input);
const textOf = (parts: Part[]) =>
  parts.flatMap((p) => (p.type === "text" ? [p.text] : [])).join("\n");
const callsOf = (parts: Part[]) =>
  parts.flatMap((p) => (p.type === "tool_call" ? [p] : []));

/** The tool definitions' tokens as measured: tokens(all tools) − tokens(all but this one). */
export function toolTokens(
  r: ReplayRecording,
): { name: string; tokens: number }[] {
  return (requests(r)[0].tools ?? []).map((t) => ({
    name: t.name,
    tokens: t.tokens ?? 0,
  }));
}

/** Every number and quotation the lesson's prose uses, as display strings. */
export function loopStats(d: LoopData): Record<string, string> {
  const ins = inputs(d.tools);
  const defs = toolTokens(d.tools);
  const defSum = defs.reduce((s, t) => s + t.tokens, 0);
  const none = inputs(d.none)[0];
  // what appears with tools beyond the definitions themselves: all three, and each one alone
  const extraAll = ins[0] - none - defSum;
  const extraOne = defs.map(
    (t) => d.measured.oneToolInput[t.name] - d.measured.noToolInput - t.tokens,
  );
  const lastLimit = responses(d.limit).at(-1)!;
  const n = (v: number) => formatCount(v);
  return {
    toolsCalls: String(responses(d.tools).length),
    limitCalls: String(responses(d.limit).length),
    firstInput: n(ins[0]),
    lastInput: n(ins[ins.length - 1]),
    lastCall: String(ins.length),
    grew: n(ins[ins.length - 1] - ins[0]),
    growSum: ins
      .slice(1)
      .map((v, i) => n(v - ins[i]))
      .join(" + "),
    noneInput: n(none),
    noneAnswer: textOf(responses(d.none)[0].content),
    finalAnswer: textOf(responses(d.tools).at(-1)!.content),
    defTokens: defs.map((t) => n(t.tokens)).join("、"),
    defSum: n(defSum),
    extraAll: n(extraAll),
    extraOne:
      new Set(extraOne).size === 1
        ? n(extraOne[0])
        : `${n(Math.min(...extraOne))}–${n(Math.max(...extraOne))}`,
    limitLastTool: callsOf(lastLimit.content)
      .map((c) => c.name)
      .join("、"),
    calcResult: (() => {
      const r = d.tools.events.find(
        (e): e is ToolResultEvent =>
          e.kind === "tool_result" && e.output.includes('"result"'),
      );
      return r ? String(JSON.parse(r.output).result) : "—";
    })(),
  };
}

export type LoopStatId = keyof ReturnType<typeof loopStats>;

/** One number or quotation from the recordings, inline in the prose. */
export function LoopStat({ id }: { id: string }) {
  const s = useLoopData();
  if (s.status !== "ready")
    return <span className="text-faint-foreground">…</span>;
  const v = loopStats(s.data)[id];
  if (v === undefined) throw new Error(`<LoopStat id="${id}"> is not a stat`);
  return <span className="tabular">{v}</span>;
}

// ---------- the two tables the lesson renders from the tools variant ----------

const short = (s: string, max = 36) =>
  s.length > max ? `${s.slice(0, max - 1)}…` : s;

function describeOutput(parts: Part[]): string {
  const text = textOf(parts);
  const calls = callsOf(parts).map(
    (c) =>
      `调用 ${c.name}（${Object.values(c.input as Record<string, unknown>).join("，")}）`,
  );
  return [text && `文字「${short(text)}」`, ...calls]
    .filter(Boolean)
    .join(" + ");
}

/** Per call of the tools variant: what the model output, then what the program did. */
export function LoopCallsTable() {
  const s = useLoopData();
  if (s.status !== "ready")
    return (
      <p className="text-small text-muted-foreground">
        {s.status === "error" ? `记录没有载入：${s.error}` : "载入记录…"}
      </p>
    );
  const r = s.data.tools;
  const rows = responses(r).map((res) => {
    const ran = r.events.filter(
      (e) =>
        e.kind === "tool_run" &&
        callsOf(res.content).some((c) => c.id === e.callId),
    );
    const did = ran.length
      ? ran
          .map((e) =>
            e.kind === "tool_run" ? `执行 ${e.name}，把结果放回对话` : "",
          )
          .join("；")
      : callsOf(res.content).length
        ? "没有执行，运行结束"
        : "模型没再要工具，循环结束";
    return { call: res.call, out: describeOutput(res.content), did };
  });
  return (
    // the same wrapper the lesson's markdown tables get (jim-learn/kit mdxComponents.table), so they look alike
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>模型调用</th>
            <th>模型输出了什么</th>
            <th>程序接着做了什么</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.call}>
              <td className="tabular whitespace-nowrap">第 {row.call} 次</td>
              <td>{row.out}</td>
              <td>{row.did}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Per call of the tools variant: the input tokens the API reported, and how much more than the call before. */
export function LoopTokenTable() {
  const s = useLoopData();
  if (s.status !== "ready")
    return (
      <p className="text-small text-muted-foreground">
        {s.status === "error" ? `记录没有载入：${s.error}` : "载入记录…"}
      </p>
    );
  const ins = inputs(s.data.tools);
  return (
    // the same wrapper the lesson's markdown tables get (jim-learn/kit mdxComponents.table), so they look alike
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>模型调用</th>
            <th>输入 token（接口报的）</th>
            <th>比上一次多</th>
            <th>多出来的是</th>
          </tr>
        </thead>
        <tbody>
          {ins.map((v, i) => (
            <tr key={i}>
              <td className="tabular whitespace-nowrap">第 {i + 1} 次</td>
              <td className="tabular">{formatCount(v)}</td>
              <td className="tabular">
                {i === 0 ? "—" : formatCount(v - ins[i - 1])}
              </td>
              <td>
                {i === 0
                  ? "系统提示、工具定义、问题"
                  : `第 ${i} 次的模型输出 + 那次的工具结果`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
