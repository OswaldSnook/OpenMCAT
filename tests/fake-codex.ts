#!/usr/bin/env bun
// Stands in for OpenAI's `codex app-server` in tests. What the student writes decides how it misbehaves.
import { appendFileSync, existsSync, readFileSync } from "node:fs";
const dir = process.env.FAKE_CODEX!, say = (o: any) => process.stdout.write(JSON.stringify(o) + "\n"), mode = existsSync(`${dir}/mode`) ? readFileSync(`${dir}/mode`, "utf8") : "";
const known = new Set<string>(), stubborn = new Set<string>(); let n = 0;
appendFileSync(`${dir}/starts`, "x");
let buf = "";
for await (const c of Bun.stdin.stream()) {
  buf += new TextDecoder().decode(c); let i;
  while ((i = buf.indexOf("\n")) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); if (l.trim()) handle(JSON.parse(l)); }
}
function handle({ id, method, params: p }: any) {
  const ok = (result: any) => say({ id, result });
  if (method === "initialize") { if (mode === "silent") return; if (mode === "dies") process.exit(1); return ok({}); }
  if (method === "account/read") return ok({ account: { type: "chatgpt", planType: "plus" } });
  if (method === "model/list") return ok({ data: [{ id: "m1", displayName: "M1", supportedReasoningEfforts: [], defaultReasoningEffort: null, isDefault: true }] });
  if (method === "config/read") return ok({ config: { mcp_servers: { shell: {} } } });
  if (method === "thread/start") { const t = `t${process.pid}-${++n}`; known.add(t); return ok({ thread: { id: t } }); }
  if (method === "thread/resume") return known.has(p.threadId) ? ok({}) : say({ id, error: { message: "no rollout found" } });
  if (method === "turn/interrupt") { if (!stubborn.has(p.threadId)) end(p.threadId, "interrupted"); return ok({}); }
  if (method !== "turn/start") return id != null && say({ id, error: { message: "unknown" } });
  const t = p.threadId, text: string = p.input[0].text, last = text.split("\n").pop()!, delta = (d: string, item = "a") => say({ method: "item/agentMessage/delta", params: { threadId: t, itemId: item, delta: d } });
  appendFileSync(`${dir}/prompts`, JSON.stringify({ t, text }) + "\n");
  ok({ turn: { id: `turn-${t}` } }); say({ method: "turn/started", params: { threadId: t, turn: { id: `turn-${t}` } } });
  if (last === "crash") { delta("Half an ans"); return setTimeout(() => process.exit(1), 30); }
  if (last === "wait" || last === "stubborn") { if (last === "stubborn") stubborn.add(t); return delta("Working"); }
  if (last === "limit") return say({ method: "turn/completed", params: { threadId: t, turn: { status: "failed", error: { message: JSON.stringify({ detail: "You have reached your limit." }) } } } });
  if (last === "noise") { process.stdout.write("not json\n{\"broken\":\n\n"); say({ method: "item/started", params: { threadId: t, item: { type: "somethingNew" } } }); say({ method: "item/agentMessage/delta", params: { threadId: "someone-else", itemId: "z", delta: "WRONG CHAT" } }); }
  if (last === "empty") return end(t, "completed");
  if (last === "slow") { let k = 0; const go = () => { if (k < 400) { delta(`w${k++} `); setTimeout(go, 4); } else end(t, "completed"); }; return go(); }
  if (last === "long") for (let k = 0; k < 3000; k++) delta(`word${k} `);
  delta(`You said ${last}`); end(t, "completed");
}
function end(threadId: string, status: string) { say({ method: "turn/completed", params: { threadId, turn: { status } } }); }
