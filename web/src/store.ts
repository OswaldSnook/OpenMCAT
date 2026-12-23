// Layout state: a session or a page in the centre, study tools in a floating panel beside it
import { useSyncExternalStore } from "react";
import { Activity, BookOpen, CalendarCheck, FileText, Layers, ListChecks, Shapes, Sigma, TableProperties } from "lucide-react";

export type Tab = { key: string; path: string; back: string[]; title?: string };
export type Layout = { chat: string | null; page: string | null; pageBack: string[]; tabs: Tab[]; active: string | null; open: boolean; full: boolean; side: boolean; drawer: boolean; small: boolean; room: boolean; sideW: number; workW: number; exam: string | null; settings: string | null };
type Tool = { key: string; name: string; icon: any };
export const PAGES: Tool[] = [{ key: "today", name: "Plan", icon: CalendarCheck }, { key: "cards", name: "Cards", icon: Layers }, { key: "practice", name: "Practice", icon: ListChecks }, { key: "mistakes", name: "Mistakes", icon: TableProperties }, { key: "progress", name: "Progress", icon: Activity }];
export const TOOLS: Tool[] = [...PAGES, { key: "notes", name: "Notes", icon: FileText }, { key: "library", name: "Library", icon: BookOpen }, { key: "visuals", name: "Visuals", icon: Shapes }, { key: "reference", name: "Equations and amino acids", icon: Sigma }];
export const toolOf = (key: string) => TOOLS.find((t) => t.key === key) ?? { key, name: "Visual", icon: Shapes };
export const keyOf = (path: string) => { const [, a, b] = path.split(/[/?]/); return !a || a === "plan" ? "today" : a === "quiz" ? "practice" : a === "visual" || a === "model" ? `${a}:${b}` : a; };
const isPage = (key: string) => PAGES.some((p) => p.key === key);
export const mac = !!(window as any).webkit?.messageHandlers?.app;
export const signing = new Set<string>(); // Accounts whose sign-in page was opened, so the app can say when it worked
export const native = (type: string, data: any = {}) => (window as any).webkit?.messageHandlers?.app?.postMessage({ type, ...data });

// Who gets the space: the centre keeps at least MID, the panel at least WORK. When the sidebar no longer fits
// beside both it tucks away, opens on request as a drawer over the page, and returns once there is room
export const MID = 460, WORK = 360, EDGE = 54;
function fit(l: Layout) { const small = innerWidth <= 860; return { small, room: !small && innerWidth - l.sideW - (l.open && l.tabs.length && !l.full ? EDGE + WORK : 46) >= MID }; }
const boot = (): Layout => {
  const base: Layout = { chat: null, page: null, pageBack: [], tabs: [], active: null, open: false, full: false, side: true, drawer: false, small: false, room: true, sideW: 272, workW: 0, exam: null, settings: null };
  try { Object.assign(base, JSON.parse(localStorage.getItem("layout2") ?? "{}"), { exam: null, settings: null }); } catch {}
  const [, a, b] = location.pathname.split("/");
  if (a === "chat" && b) Object.assign(base, { chat: b, page: null }); else if (a === "new") Object.assign(base, { chat: null, page: null });
  else if (a && isPage(keyOf(location.pathname))) base.page = location.pathname + location.search;
  if (innerWidth <= 860) base.open = false;
  return { ...base, drawer: false, ...fit(base) };
};
export const docked = (l = s) => l.side && l.room;
export const toggleSide = () => (docked() ? set({ side: false }) : s.drawer ? set({ drawer: false }) : s.room ? set({ side: true }) : set({ drawer: true }));
let s = boot(); const subs = new Set<() => void>();
export const layout = () => s;
export function set(x: Partial<Layout>) {
  s = { ...s, ...x }; Object.assign(s, fit(s)); if (docked()) s.drawer = false;
  try { localStorage.setItem("layout2", JSON.stringify(s)); } catch {}
  const url = s.page ?? (s.chat ? `/chat/${s.chat}` : "/new"); if (location.pathname + location.search !== url) history.replaceState(null, "", url);
  subs.forEach((f) => f());
}
addEventListener("resize", () => { const f = fit(s); if (f.small !== s.small || f.room !== s.room) set({ drawer: false }); });
export const useLayout = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => s);

// Links open where they were clicked: in the panel, in a page, or beside the session
let inPanel = false; for (const t of ["pointerdown", "keydown"]) addEventListener(t, (e) => { inPanel = !!(e.target as Element)?.closest?.(".panel"); }, true);
export function go(to: string) {
  const [, a, b] = to.split(/[/?]/), small = { drawer: false, ...(narrow() ? { open: false } : {}) };
  if (a === "new") return set({ chat: null, page: null, exam: null, settings: null, full: false, ...small });
  if (a === "chat") return set({ chat: b, page: null, settings: null, full: false, ...small });
  if (a === "exam") return set({ exam: b });
  if (a === "settings") return set({ settings: b || "accounts", drawer: false });
  const key = keyOf(to); s.page && isPage(key) && !inPanel ? openPage(to) : beside(to);
}
export function openPage(to: string) {
  const path = to === "/" ? "/today" : to, same = s.page && keyOf(s.page) === keyOf(path);
  set({ page: path, pageBack: same && s.page !== path ? [...s.pageBack, s.page!].slice(-20) : same ? s.pageBack : [], settings: null, full: false, drawer: false, ...(narrow() ? { open: false } : {}) });
}
export const pageUp = () => { const b = s.pageBack; b.length ? set({ page: b[b.length - 1], pageBack: b.slice(0, -1) }) : set({ page: null }); };
export function beside(path: string) {
  const key = keyOf(path), cur = s.tabs.find((t) => t.key === key);
  const tabs = cur ? s.tabs.map((t) => (t.key === key ? { ...t, path, back: t.path === path ? t.back : [...t.back, t.path].slice(-20) } : t)) : [...s.tabs, { key, path, back: [] }].slice(-7);
  set({ tabs, active: key, open: true, settings: null, drawer: false });
}
export const back = (key: string) => set({ tabs: s.tabs.map((t) => (t.key === key && t.back.length ? { ...t, path: t.back[t.back.length - 1], back: t.back.slice(0, -1) } : t)) });
export const closeTab = (key: string) => { const i = s.tabs.findIndex((t) => t.key === key), tabs = s.tabs.filter((t) => t.key !== key); set({ tabs, active: s.active === key ? (tabs[Math.max(0, i - 1)]?.key ?? null) : s.active, open: tabs.length ? s.open : false, full: tabs.length ? s.full : false }); };
export const nameTab = (key: string, title: string) => { if (s.tabs.find((t) => t.key === key && t.title !== title)) set({ tabs: s.tabs.map((t) => (t.key === key ? { ...t, title } : t)) }); };
// A tool opens where you left it; choosing the visible one closes the panel
export const toggleTool = (key: string) => { if (s.open && s.active === key) return set({ open: false, full: false }); const t = s.tabs.find((x) => x.key === key); t ? set({ active: key, open: true, drawer: false }) : beside(`/${key}`); };
export const toggleWork = () => (s.open ? set({ open: false, full: false }) : s.tabs.length ? set({ open: true }) : beside("/library"));
export const show = (key: string) => (isPage(key) ? (s.page && keyOf(s.page) === key ? set({ page: null }) : openPage(`/${key}`)) : toggleTool(key));
export const narrow = () => s.small;

// ---------- Text on its way to the composer, and messages waiting for the current answer ----------
let draft: string | null = null; const dsubs = new Set<() => void>();
export const ask = (text: string) => { draft = text; set({ page: null, settings: null, full: false, drawer: false, ...(narrow() ? { open: false } : {}) }); dsubs.forEach((f) => f()); };
export const takeDraft = () => { const d = draft; draft = null; return d; };
export const onDraft = (f: () => void) => { dsubs.add(f); return () => void dsubs.delete(f); };
export type Queued = { text: string; images: string[] };
let queue: Record<string, Queued[]> = {}; const qsubs = new Set<() => void>();
export const setQueue = (id: string, q: Queued[]) => { queue = { ...queue, [id]: q }; qsubs.forEach((f) => f()); };
export const queued = () => Object.values(queue).some((q) => q.length);
export const dropDraft = (id: string) => { localStorage.removeItem(`draft:${id}`); localStorage.removeItem(`photos:${id}`); };
export const getQueue = (id: string) => queue[id] ?? NONE; const NONE: Queued[] = [];
export const useQueue = (id: string) => useSyncExternalStore((f) => { qsubs.add(f); return () => qsubs.delete(f); }, () => getQueue(id));
// Sessions that finished while you were elsewhere get a dot
let seen: Record<string, number> = JSON.parse(localStorage.getItem("seen") ?? "{}");
export const markSeen = (id: string) => { seen = { ...seen, [id]: Date.now() }; localStorage.setItem("seen", JSON.stringify(seen)); };
export const unseen = (id: string, updated: number) => s.chat !== id && seen[id] != null && updated > seen[id] + 500;
// Opening a tool address directly shows it beside the last session
{ const a = location.pathname.split("/")[1]; if (a && !["chat", "new"].includes(a) && !isPage(keyOf(location.pathname))) go(location.pathname + location.search); }
// Updates are handled by the Mac app, which reports how they are going
export type Update = { state: "idle" | "checking" | "downloading" | "ready" | "current" | "failed" | "off"; version: string; next: string; text: string; auto: boolean; updated: boolean };
let upd: Update | null = null; const usubs = new Set<() => void>();
(window as any).openmcatUpdate = (u: Update) => { upd = u; usubs.forEach((f) => f()); };
export const useUpdate = () => useSyncExternalStore((f) => { usubs.add(f); return () => usubs.delete(f); }, () => upd);
// Empty bars move the window in the Mac app
export const drag = { onMouseDown: (e: { button: number; detail: number; target: EventTarget }) => { if (mac && e.button === 0 && !(e.target as HTMLElement).closest("button,a,input,select,textarea,[role=tab],[role=menu],dialog")) native(e.detail === 2 ? "zoom" : "drag"); } };
