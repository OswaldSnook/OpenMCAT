export type ModelInfo = { id: string; name: string; efforts: string[]; defaultEffort: string | null; isDefault: boolean };
export type Status = { id: "chatgpt" | "claude"; installed: boolean; signedIn: boolean; plan: string | null; version: string | null; error: string | null };
export type Event =
  | { type: "text"; text: string }
  | { type: "thinking" }
  | { type: "tool"; id: string; name: string; status: "running" | "done" | "failed"; input?: any };
export type Turn = {
  chatId: string; extId: string | null; model: string | null; effort: string | null; system: string; text: string; images: string[]; mcpUrl: string;
  on: (e: Event) => void; onExt: (id: string) => void; signal: AbortSignal;
};
export const patience = { start: 30000, stop: 5000 }; // how long an AI program may take to say hello, and to confirm a stop
export interface Provider {
  id: "chatgpt" | "claude"; name: string;
  status(fresh?: boolean): Promise<Status>;
  models(): Promise<ModelInfo[]>;
  login(): Promise<{ url?: string; message: string }>;
  logout(): Promise<void>;
  run(t: Turn): Promise<void>;
  once(prompt: string, images: string[], schema: any): Promise<any>;
}
// Keys in the environment would bypass the login and bill an API account, so child processes never see them
export function cleanEnv() {
  const e: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) if (v != null && !/^(ANTHROPIC_|CLAUDE|OPENAI_|CODEX_(?!HOME))/.test(k)) e[k] = v;
  e.PATH = [e.PATH, "/opt/homebrew/bin", "/usr/local/bin", `${e.HOME}/.local/bin`].filter(Boolean).join(":");
  if (process.env.CLAUDE_CONFIG_DIR) e.CLAUDE_CONFIG_DIR = process.env.CLAUDE_CONFIG_DIR;
  return e;
}
export const which = (bin: string) => Bun.which(bin, { PATH: cleanEnv().PATH });
export async function* lines(s: ReadableStream<Uint8Array>) {
  const d = new TextDecoder(); let buf = "";
  for await (const c of s as any) { buf += d.decode(c, { stream: true }); let i; while ((i = buf.indexOf("\n")) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l) yield l; } }
  if (buf.trim()) yield buf.trim();
}
