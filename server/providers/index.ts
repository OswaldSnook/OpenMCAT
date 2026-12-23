import { getMeta } from "../db.ts";
import { chatgpt } from "./codex.ts";
import { claude } from "./claude.ts";
import type { Provider } from "./types.ts";
export const providers: Record<string, Provider> = { chatgpt, claude };
export async function activeProvider(): Promise<Provider> {
  const pref = providers[getMeta("provider") ?? ""];
  for (const p of [pref, chatgpt, claude]) if (p && (await p.status()).signedIn) return p;
  throw new Error("Sign in with ChatGPT or Claude in Settings first.");
}
