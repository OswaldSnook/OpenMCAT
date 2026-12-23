export { ask, go } from "./store";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

let writing = 0; // changes on their way to the server
export const written = async (ms: number) => { for (const end = Date.now() + ms; writing && Date.now() < end; ) await new Promise((r) => setTimeout(r, 20)); };
export async function api<T = any>(path: string, method = "GET", body?: any): Promise<T> {
  if (method === "GET") return call(path, method, body); writing++; try { return await call(path, method, body); } finally { writing--; }
}
async function call<T = any>(path: string, method: string, body?: any): Promise<T> {
  const form = body instanceof FormData;
  const r = await fetch(`/api${path}`, { method, headers: method === "GET" || form ? {} : { "content-type": "application/json" }, body: method === "GET" ? undefined : form ? body : JSON.stringify(body ?? {}) }).catch(() => { throw new Error("OpenMCAT is not responding. Close it and open it again."); });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error ?? "Something went wrong."), j.columns && { columns: j.columns, sample: j.sample, guess: j.guess });
  return j;
}
export const upload = (path: string, name: string, files: File[]) => { const f = new FormData(); files.forEach((x) => f.append(name, x)); return api(path, "POST", f); };

// ---------- live events ----------
type Fn = (e: any) => void;
const subs = new Set<Fn>();
let source: EventSource | null = null, wasDown = false;
function connect() {
  source = new EventSource("/api/events");
  source.onmessage = (m) => { const e = JSON.parse(m.data); subs.forEach((f) => f(e)); };
  source.onerror = () => { wasDown = true; };
  source.onopen = () => { if (wasDown) subs.forEach((f) => f({ type: "reconnected" })); wasDown = false; };
}
export function useEvents(f: Fn) {
  const r = useRef(f); r.current = f;
  useEffect(() => { if (!source) connect(); const g = (e: any) => r.current(e); subs.add(g); return () => void subs.delete(g); }, []);
}

// What a screen showed last time appears at once, then the fresh copy replaces it.
// The first answers arrive inside the page itself, so launch needs no round trips.
const cache = new Map<string, any>(Object.entries((() => { try { return JSON.parse(document.getElementById("boot")?.textContent || "{}"); } catch { return {}; } })()));
const keep = (path: string) => !/^\/(quizzes\/|cards|anki|library\/search)/.test(path);
export function useApi<T = any>(path: string | null, events: string[] = []) {
  const [s, set] = useState<{ data: T | null; error: string | null; path: string | null }>(() => ({ data: path ? cache.get(path) ?? null : null, error: null, path }));
  const cur = useRef(path); cur.current = path;
  const load = useCallback(async () => {
    if (!path) return;
    try { const data = await api<T>(path); if (keep(path)) { cache.delete(path); cache.set(path, data); if (cache.size > 80) cache.delete(cache.keys().next().value!); } if (cur.current === path) set({ data, error: null, path }); }
    catch (e: any) { if (cur.current === path) set((o) => ({ data: o.path === path ? o.data : null, error: e.message, path })); }
  }, [path]);
  useEffect(() => { load(); }, [load]);
  useEvents((e) => { if (events.includes(e.type) || e.type === "reconnected") load(); });
  return { data: s.path === path ? s.data : path ? (cache.get(path) as T) ?? null : null, error: s.path === path ? s.error : null, reload: load };
}

// ---------- toasts ----------
let toasts: { id: number; text: string; bad?: boolean }[] = []; const tsubs = new Set<() => void>(); let tid = 0;
export const toast = (text: string, bad = false) => { const id = ++tid; toasts = [...toasts, { id, text, bad }]; tsubs.forEach((f) => f()); setTimeout(() => { toasts = toasts.filter((t) => t.id !== id); tsubs.forEach((f) => f()); }, bad ? 7000 : 3500); };
export const useToasts = () => useSyncExternalStore((f) => { tsubs.add(f); return () => tsubs.delete(f); }, () => toasts);
export const attempt = async (f: () => Promise<any>, ok?: string) => { try { const r = await f(); if (ok) toast(ok); return r; } catch (e: any) { toast(e.message, true); } };

export type State = { sections: { id: string; name: string; short: string; questions: number; minutes: number }[]; categories: { id: string; section: string; title: string; weight: number }[]; modes: { id: string; name: string; about: string }[]; settings: Record<string, string | null>; reasons: string[]; statuses: string[]; manim: boolean; library: { source: string; n: number }[]; notice: string | null };
export type ProviderInfo = { id: string; name: string; installed: boolean; signedIn: boolean; plan: string | null; error: string | null; models: { id: string; name: string; efforts: string[]; defaultEffort: string | null; isDefault: boolean }[] };
