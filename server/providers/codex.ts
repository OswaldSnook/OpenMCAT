// ChatGPT login through OpenAI's Codex app-server (JSON-RPC over stdio)
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Subprocess } from "bun";
import { DATA } from "../db.ts";
import { emit } from "../bus.ts";
import { cleanEnv, lines, patience, which, type ModelInfo, type Provider, type Status, type Turn } from "./types.ts";

const CWD = join(DATA, "agent"); mkdirSync(CWD, { recursive: true });
let proc: Subprocess<"pipe", "pipe", "ignore"> | null = null, nextId = 1, ready: Promise<void> | null = null;
const pending = new Map<number, { ok: (v: any) => void; no: (e: Error) => void }>();
const listeners = new Map<string, (method: string, p: any) => void>();
const loaded = new Set<string>();

const send = (o: any) => { proc!.stdin.write(JSON.stringify(o) + "\n"); proc!.stdin.flush(); };
function rpc(method: string, params: any = {}, ms = 30000): Promise<any> {
  return start().then(() => new Promise((ok, no) => {
    const id = nextId++, t = setTimeout(() => { pending.delete(id); no(new Error(`ChatGPT did not respond (${method}).`)); }, ms);
    pending.set(id, { ok: (v) => { clearTimeout(t); ok(v); }, no: (e) => { clearTimeout(t); no(e); } });
    send({ id, method, params });
  }));
}
function start(): Promise<void> {
  if (proc && ready) return ready;
  const bin = which("codex");
  if (!bin) return Promise.reject(new Error("Codex is not installed."));
  const p = (proc = Bun.spawn([bin, "app-server"], { cwd: CWD, env: cleanEnv(), stdin: "pipe", stdout: "pipe", stderr: "ignore" }));
  const died = (why: string) => {
    if (proc !== p) return;
    proc = null; ready = null; loaded.clear();
    for (const x of pending.values()) x.no(new Error(why)); pending.clear();
    for (const f of [...listeners.values()]) f("closed", { why });
  };
  (async () => { try { for await (const l of lines(p.stdout)) { try { handle(JSON.parse(l)); } catch {} } } finally { died("The ChatGPT connection closed. Try again."); } })();
  ready = new Promise<void>((ok, no) => {
    const id = nextId++, t = setTimeout(() => { died("ChatGPT did not start. Try again, or restart OpenMCAT."); p.kill(); }, patience.start);
    pending.set(id, { ok: () => { clearTimeout(t); send({ method: "initialized" }); ok(); }, no: (e) => { clearTimeout(t); no(e); } });
    send({ id, method: "initialize", params: { clientInfo: { name: "openmcat", title: "OpenMCAT", version: "0.1.0" } } });
  });
  return ready;
}
function handle(m: any) {
  if (m.id != null && !m.method) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p?.no(new Error(m.error.message)) : p?.ok(m.result); return; }
  if (m.id != null) { // requests from the server: only our own study tools are ever approved
    if (m.method === "mcpServer/elicitation/request") send({ id: m.id, result: { action: m.params?.serverName === "openmcat" ? "accept" : "decline", content: m.params?.serverName === "openmcat" ? {} : null, _meta: null } });
    else if (/requestApproval$/.test(m.method)) send({ id: m.id, result: m.method.includes("permissions") ? { permissions: {}, scope: "turn" } : { decision: "decline" } });
    else send({ id: m.id, error: { code: -32601, message: "Not supported" } });
    return;
  }
  if (m.method === "account/login/completed" || m.method === "account/updated") emit({ type: "providers" });
  if (m.params?.threadId) listeners.get(m.params.threadId)?.(m.method, m.params);
}

// The user's own Codex setup may include powerful tool servers. Study chats must not reach them.
export async function isolationConfig() {
  const { config } = await rpc("config/read", {});
  const o: Record<string, any> = { web_search: "disabled", include_apps_instructions: false, project_doc_max_bytes: 0 };
  for (const name of Object.keys(config.mcp_servers ?? {})) if (name !== "openmcat") o[`mcp_servers.${/^[\w-]+$/.test(name) ? name : JSON.stringify(name)}.enabled`] = false;
  for (const f of ["apps", "plugins", "browser_use", "browser_use_external", "browser_use_full_cdp_access", "computer_use", "in_app_browser", "image_generation", "multi_agent", "shell_tool", "unified_exec", "hooks", "goals", "memories", "skill_search", "tool_suggest", "view_image", "remote_plugin", "skill_mcp_dependency_install", "sleep_tool", "workspace_dependencies"]) o[`features.${f}`] = false;
  return o;
}
// Always name a model: the one in the user's Codex config may not be offered on their ChatGPT plan
let models: ModelInfo[] | null = null;
const pick = async (id: string | null) => { models ??= await chatgpt.models(); return (models.find((m) => m.id === id) ?? models.find((m) => m.isDefault) ?? models[0])?.id; };
const base = async () => ({ cwd: CWD, sandbox: "read-only", approvalPolicy: "never" });

async function turn(threadId: string, input: any[], extra: any, on: (m: string, p: any) => void, signal?: AbortSignal) {
  let turnId = "";
  await new Promise<void>((ok, no) => {
    let limit: Timer | undefined;
    const stop = () => { if (turnId) rpc("turn/interrupt", { threadId, turnId }).catch(() => {}); limit ??= setTimeout(() => { loaded.delete(threadId); done(); }, patience.stop); }; // do not wait for ever for ChatGPT to confirm
    signal?.addEventListener("abort", stop);
    const done = (e?: Error) => { clearTimeout(limit); listeners.delete(threadId); signal?.removeEventListener("abort", stop); e ? no(e) : ok(); };
    listeners.set(threadId, (m, p) => {
      if (m === "closed") return done(new Error(p.why));
      if (m === "turn/started") { turnId = p.turn.id; if (signal?.aborted) stop(); }
      on(m, p);
      if (m === "turn/completed") done(p.turn.status === "failed" ? new Error(friendly(p.turn.error?.message)) : undefined);
    });
    rpc("turn/start", { threadId, input, ...extra }, 60000).catch(done);
  });
}
const friendly = (s?: string) => { try { const j = JSON.parse(s ?? ""); s = j.detail ?? j.error?.message ?? s; } catch {} return s || "ChatGPT could not finish that answer."; };

export const chatgpt: Provider = {
  id: "chatgpt", name: "ChatGPT",
  async status() {
    const s: Status = { id: "chatgpt", installed: !!which("codex"), signedIn: false, plan: null, version: null, error: null };
    if (!s.installed) return s;
    try { const { account } = await rpc("account/read", {}); s.signedIn = account?.type === "chatgpt"; s.plan = account?.planType ?? null; if (account && account.type !== "chatgpt") s.error = "Codex is using an API key. Sign in with ChatGPT to use your plan instead."; }
    catch (e: any) { s.error = e.message; }
    return s;
  },
  async models() {
    const { data } = await rpc("model/list", {});
    return models = data.filter((m: any) => !m.hidden).map((m: any): ModelInfo => ({ id: m.id, name: m.displayName, efforts: m.supportedReasoningEfforts.map((e: any) => e.reasoningEffort), defaultEffort: m.defaultReasoningEffort, isDefault: m.isDefault }));
  },
  async login() {
    const r = await rpc("account/login/start", { type: "chatgpt" });
    return { url: r.authUrl, message: "Finish signing in with ChatGPT in your browser." };
  },
  async logout() { await rpc("account/logout"); emit({ type: "providers" }); },
  async run(t: Turn) {
    const model = await pick(t.model);
    const config = { ...(await isolationConfig()), "mcp_servers.openmcat.url": t.mcpUrl, "mcp_servers.openmcat.default_tools_approval_mode": "approve", "mcp_servers.openmcat.tool_timeout_sec": 200, "mcp_servers.openmcat.required": true };
    let id = t.extId;
    if (id && !loaded.has(id)) await rpc("thread/resume", { threadId: id, ...(await base()), config, baseInstructions: t.system }, 60000).then(() => loaded.add(id!), (e: any) => { throw new Error(`Session not found (${e.message})`); }); // chat.ts then starts over with the conversation as text
    if (!id) { const r = await rpc("thread/start", { ...(await base()), config, baseInstructions: t.system, model }, 60000); id = r.thread.id as string; loaded.add(id); t.onExt(id); }
    const input = [{ type: "text", text: t.text, text_elements: [] }, ...t.images.map((path) => ({ type: "localImage", path }))];
    let last = "";
    await turn(id, input, { model, effort: t.effort || undefined }, (m, p) => {
      if (m === "item/agentMessage/delta") { if (last && last !== p.itemId) t.on({ type: "text", text: "\n\n" }); last = p.itemId; t.on({ type: "text", text: p.delta }); }
      else if (m === "item/started" && p.item.type === "reasoning") t.on({ type: "thinking" });
      else if ((m === "item/started" || m === "item/completed") && p.item.type === "mcpToolCall") t.on({ type: "tool", id: p.item.id, name: p.item.tool, input: p.item.arguments, status: m === "item/started" ? "running" : p.item.status === "failed" ? "failed" : "done" });
    }, t.signal);
  },
  async once(prompt, images, schema) {
    const r = await rpc("thread/start", { ...(await base()), config: await isolationConfig(), ephemeral: true, model: await pick(null), baseInstructions: "You turn study material into structured data. Follow the request exactly." }, 60000);
    let out = "";
    await turn(r.thread.id, [{ type: "text", text: prompt, text_elements: [] }, ...images.map((path) => ({ type: "localImage", path }))], { outputSchema: schema }, (m, p) => { if (m === "item/completed" && p.item.type === "agentMessage") out = p.item.text; }, AbortSignal.timeout(180000));
    return JSON.parse(out);
  },
};
// How much of the ChatGPT plan's limits is used
export async function codexUsage() {
  if (!which("codex")) return { windows: [] };
  try {
    const { rateLimits: r } = await rpc("account/rateLimits/read", {});
    return { windows: [r?.primary, r?.secondary].filter(Boolean).map((w: any) => ({ label: w.windowDurationMins >= 10000 ? "Weekly" : w.windowDurationMins >= 60 ? `${Math.round(w.windowDurationMins / 60)}-hour` : `${w.windowDurationMins}-minute`, used: w.usedPercent, resets: w.resetsAt * 1000 })) };
  } catch { return { windows: [] }; }
}
export const mcpServersFor = (threadId: string) => rpc("mcpServerStatus/list", { threadId });
export const stopCodex = () => proc?.kill();
