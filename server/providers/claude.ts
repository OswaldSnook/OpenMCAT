// Claude login through the user's own, unmodified Claude Code program.
// OpenMCAT never sees or stores Claude credentials: `claude` signs in and talks to Anthropic itself.
import { mkdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { DATA } from "../db.ts";
import { emit } from "../bus.ts";
import { cleanEnv, lines, which, type Provider, type Status, type Turn } from "./types.ts";

const CWD = join(DATA, "agent"); mkdirSync(CWD, { recursive: true });
const TYPES: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp" };
const EFFORTS = ["low", "medium", "high", "xhigh", "max"];
const bin = () => { const b = process.env.OPENMCAT_CLAUDE ?? which("claude"); if (!b) throw new Error("Claude Code is not installed."); return b; };
const message = (text: string, images: string[]) => JSON.stringify({ type: "user", message: { role: "user", content: [...images.map((p) => ({ type: "image", source: { type: "base64", media_type: TYPES[extname(p).toLowerCase()] ?? "image/jpeg", data: readFileSync(p).toString("base64") } })), { type: "text", text }] } }) + "\n";
const COMMON = ["-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--tools", "", "--strict-mcp-config", "--setting-sources", "", "--disable-slash-commands", "--no-chrome", "--permission-prompts", "none"];

async function drive(args: string[], text: string, images: string[], on: (m: any) => void, signal?: AbortSignal) {
  const p = Bun.spawn([bin(), ...COMMON, ...args], { cwd: CWD, env: cleanEnv(), stdin: "pipe", stdout: "pipe", stderr: "pipe" });
  const stop = () => p.kill("SIGINT"); signal?.addEventListener("abort", stop);
  if (signal?.aborted) stop();
  p.stdin.write(message(text, images)); p.stdin.end();
  let result: any = null;
  const err = new Response(p.stderr).text();
  for await (const l of lines(p.stdout)) { let m; try { m = JSON.parse(l); } catch { continue; } if (m.type === "result") result = m; on(m); }
  await p.exited; signal?.removeEventListener("abort", stop);
  if (signal?.aborted) return null;
  if (!result || result.is_error) {
    const why = String(result?.result || result?.errors?.join(" ") || (await err).trim().slice(-400) || "Claude could not finish that answer.");
    if (/not logged in|\/login|authenticat|oauth/i.test(why)) { emit({ type: "providers" }); throw new Error("Claude is not signed in. Open Settings and choose Sign in with Claude."); }
    throw new Error(why);
  }
  return result;
}

export const claude: Provider = {
  id: "claude", name: "Claude",
  async status() {
    const s: Status = { id: "claude", installed: !!(process.env.OPENMCAT_CLAUDE ?? which("claude")), signedIn: false, plan: null, version: null, error: null };
    if (!s.installed) return s;
    try {
      const p = Bun.spawn([bin(), "auth", "status"], { env: cleanEnv(), stdout: "pipe", stderr: "ignore" });
      const t = setTimeout(() => p.kill(), 10000), j = JSON.parse(await new Response(p.stdout).text()); clearTimeout(t);
      s.signedIn = !!j.loggedIn; s.plan = j.subscriptionType ?? null;
      if (j.loggedIn && /api.?key|console/i.test(j.authMethod ?? "")) { s.signedIn = false; s.error = "Claude Code is using an API key. Sign in with your Claude plan instead."; }
    } catch { s.error = "Could not check Claude Code."; }
    return s;
  },
  async models() {
    return [["", "Default"], ["opus", "Opus"], ["sonnet", "Sonnet"], ["haiku", "Haiku"]].map(([id, name]) => ({ id, name, efforts: id === "haiku" ? [] : EFFORTS, defaultEffort: null, isDefault: !id }));
  },
  async login() {
    const p = Bun.spawn([bin(), "auth", "login", "--claudeai"], { env: cleanEnv(), stdin: "ignore", stdout: "ignore", stderr: "ignore" });
    const t = setTimeout(() => p.kill(), 10 * 60e3);
    p.exited.then(() => { clearTimeout(t); emit({ type: "providers" }); });
    return { message: "Claude Code opened your browser. Finish signing in there. If nothing opened, run `claude auth login` in Terminal." };
  },
  async logout() { await Bun.spawn([bin(), "auth", "logout"], { env: cleanEnv(), stdout: "ignore", stderr: "ignore" }).exited; emit({ type: "providers" }); },
  async run(t: Turn) {
    const args = ["--include-partial-messages", "--system-prompt", t.system, "--system-prompt-snapshot", "off", "--mcp-config", JSON.stringify({ mcpServers: { openmcat: { type: "http", url: t.mcpUrl } } }), "--allowedTools", "mcp__openmcat"];
    if (t.model) args.push("--model", t.model);
    if (t.effort && EFFORTS.includes(t.effort)) args.push("--effort", t.effort);
    if (t.extId) args.push("--resume", t.extId);
    let wrote = false, gap = false;
    await drive(args, t.text, t.images, (m) => {
      if (m.type === "system" && m.subtype === "init" && m.session_id) t.onExt(m.session_id);
      else if (m.type === "stream_event") {
        const e = m.event;
        if (e.type === "content_block_start" && e.content_block.type === "text" && wrote) gap = true;
        if (e.type === "content_block_start" && e.content_block.type === "thinking") t.on({ type: "thinking" });
        if (e.type === "content_block_delta" && e.delta.type === "text_delta") { t.on({ type: "text", text: (gap ? "\n\n" : "") + e.delta.text }); wrote = true; gap = false; }
      } else if (m.type === "assistant") {
        for (const b of m.message.content) if (b.type === "tool_use") t.on({ type: "tool", id: b.id, name: b.name.replace(/^mcp__openmcat__/, ""), input: b.input, status: "running" });
      } else if (m.type === "user" && Array.isArray(m.message.content)) {
        for (const b of m.message.content) if (b.type === "tool_result") t.on({ type: "tool", id: b.tool_use_id, name: "", status: b.is_error ? "failed" : "done" });
      }
    }, t.signal);
  },
  async once(prompt, images, schema) {
    const r = await drive(["--no-session-persistence", "--json-schema", JSON.stringify(schema)], prompt, images, () => {}, AbortSignal.timeout(180000));
    if (!r) throw new Error("Claude took too long.");
    return r.structured_output ?? JSON.parse(r.result);
  },
};
