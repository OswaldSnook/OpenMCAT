import { StrictMode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowDownToLine, ArrowLeft, CircleHelp, Columns2, Ellipsis, Maximize2, Minimize2, PanelLeft, PanelTop, Pin, PinOff, Search, Settings as Gear, SquarePen, Trash2, X } from "lucide-react";
import { paint } from "./themes";
import "./styles.css";
import { api, attempt, go, useApi, useEvents, toast, useToasts, type ProviderInfo, type State } from "./api";
import { dropDraft, PAGES, TOOLS, back, beside, closeTab, docked, drag, EDGE, keyOf, layout, mac, MID, native, openPage, pageUp, set, show, toggleSide, toggleTool, toggleWork, toolOf, unseen, useLayout, useUpdate, WORK, signing } from "./store";
import { Lead, Session } from "./chat";
import { Cards, Exam, Intro, Library, Mistakes, ModelPage, Notes, Palette, Plan, Practice, Progress, QuizPage, Reference, Section, Settings, Shortcuts, VisualPage, Visuals, warm } from "./lazy";
import { Timer } from "./timer";
import { Dialog, Err, IconBtn, Item, Loading, Menu, Safe, Slot, ago, mayLeave } from "./ui";

function ToolView({ path, s, providers }: { path: string; s: State; providers: ProviderInfo[] | null }) {
  const u = new URL(path, "http://x"), [, a, b] = u.pathname.split("/"), q = (k: string) => u.searchParams.get(k), wait = <Loading />;
  switch (a) {
    case "cards": return <Cards wait={wait} s={s} deck={q("deck")} all={q("all") === "1"} />;
    case "practice": return <Practice wait={wait} s={s} topic={q("topic")} />;
    case "quiz": return <QuizPage wait={wait} id={b} s={s} />;
    case "mistakes": return <Mistakes wait={wait} s={s} />;
    case "notes": return <Notes wait={wait} s={s} id={b ?? null} />;
    case "library": return b ? <Section wait={wait} key={b} id={b} s={s} /> : <Library wait={wait} s={s} />;
    case "reference": return <Reference wait={wait} />;
    case "visuals": return <Visuals wait={wait} s={s} />;
    case "visual": return <VisualPage wait={wait} id={b} />;
    case "model": return <ModelPage wait={wait} name={b} params={Object.fromEntries(u.searchParams)} />;
    case "progress": return <Progress wait={wait} s={s} />;
    default: return <Plan wait={wait} s={s} providers={providers} />;
  }
}

function Splitter({ side }: { side: "side" | "work" }) {
  const down = (e: React.PointerEvent) => {
    e.preventDefault(); const x0 = e.clientX, l = layout(), w0 = side === "side" ? l.sideW : document.querySelector<HTMLElement>(".panel")!.offsetWidth, total = innerWidth; document.body.classList.add("sizing");
    const move = (m: PointerEvent) => side === "side" ? set({ sideW: Math.max(216, Math.min(400, total - MID - (l.open && !l.full ? EDGE + WORK : 46), w0 + m.clientX - x0)) }) : set({ workW: Math.max(WORK, Math.min(total - (docked(l) ? l.sideW : 0) - EDGE - MID, w0 - (m.clientX - x0))) });
    const up = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); document.body.classList.remove("sizing"); }; addEventListener("pointermove", move); addEventListener("pointerup", up);
  };
  return <div className={`split ${side}`} role="separator" aria-orientation="vertical" onPointerDown={down} onDoubleClick={() => set(side === "side" ? { sideW: 272 } : { workW: 0 })} />;
}
const group = (c: any) => { const d = new Date(); d.setHours(0, 0, 0, 0); return c.pinned ? "Pinned" : c.updated >= +d ? "Today" : c.updated >= +d - 864e5 ? "Yesterday" : c.updated >= +d - 6 * 864e5 ? "This week" : "Earlier"; };
const ORDER = ["Pinned", "Today", "Yesterday", "This week", "Earlier"];
function Sidebar({ s, chats, today, run }: { s: State; chats: any[] | null; today: any; run: (a: string) => void }) {
  const up = useUpdate(), l = useLayout(), [by, setBy] = useState(() => localStorage.getItem("group") ?? "date"), pick = (x: string) => { setBy(x); localStorage.setItem("group", x); };
  const groups = useMemo(() => { const m = new Map<string, any[]>(); const name = (c: any) => c.pinned ? "Pinned" : by === "topic" ? s.sections.find((x) => x.id === s.categories.find((k) => k.id === c.category)?.section)?.short ?? "General" : group(c); for (const g of by === "topic" ? ["Pinned", ...s.sections.map((x) => x.short), "General"] : ORDER) m.set(g, []); chats?.forEach((c) => m.get(name(c))!.push(c)); return [...m].filter(([, v]) => v.length); }, [chats, by, s]);
  const on = l.page && keyOf(l.page), due = today ? today.cards.due + today.cards.fresh : 0, meta: Record<string, any> = { today: today?.left > 0 ? `${today.left}d` : "", cards: due > 99 ? "99+" : due || "", practice: today?.redo || "" }, tip: Record<string, string> = { today: `${today?.left} days left`, cards: `${due} cards due`, practice: `${today?.redo} missed questions due` };
  return <aside className="side" style={{ width: l.sideW }} aria-label="Sidebar">
    <div className="top" {...drag}><span className="lights" /><IconBtn label="Hide sidebar (⌘B)" onClick={toggleSide}><PanelLeft size={16} /></IconBtn><IconBtn label="New session (⌘N)" onClick={() => go("/new")}><SquarePen size={15} /></IconBtn><span className="grow" />
      <Menu label="Sort sessions" className="icon-btn" icon right width={180} face={<Ellipsis size={16} />}>{(close) => <><Item on={by === "date"} name="Group by date" onClick={() => { pick("date"); close(); }} /><Item on={by === "topic"} name="Group by section" onClick={() => { pick("topic"); close(); }} /></>}</Menu></div>
    <button type="button" className="nav" onClick={() => run("palette")}><Search size={15} /><span>Search</span><kbd>⌘K</kbd></button>
    <h2>Pages</h2>{PAGES.map(({ key, name, icon: I }) => <button type="button" className="nav" key={key} aria-current={on === key ? "page" : undefined} onClick={() => openPage(`/${key}`)}><I size={15} /><span>{name}</span>{meta[key] !== "" && meta[key] != null && <em title={tip[key]}>{meta[key]}</em>}</button>)}
    <nav className="sessions" aria-label="Sessions">{chats && !chats.length && <><h2>Sessions</h2><p className="dim">Your sessions with the tutor appear here.</p></>}{groups.map(([g, list]) => <section key={g}><h2>{g}</h2>{list.map((c) => <SessionRow key={c.id} c={c} s={s} on={!l.page && l.chat === c.id} />)}</section>)}</nav>
    {up?.state === "ready" && <button type="button" className="upd" title={`Version ${up.next} also installs when you quit`} onClick={() => native("update", { do: "restart" })}><ArrowDownToLine size={14} />Restart to update</button>}
    <footer><IconBtn label="Settings (⌘,)" onClick={() => go("/settings")}><Gear size={16} /></IconBtn><Menu label="Help" className="icon-btn" icon up width={210} face={<CircleHelp size={16} />}>{(close) => <><Item name="Introduction" onClick={() => { close(); run("intro"); }} /><Item name="Open the sample session" onClick={() => { close(); sample(); }} /><Item name="Keyboard shortcuts" onClick={() => { close(); run("keys"); }} /></>}</Menu></footer></aside>;
}
export const sample = async () => { const r = await attempt(() => api("/chats/sample", "POST")); if (r) go(`/chat/${r.id}`); };
function SessionRow({ c, s, on }: { c: any; s: State; on: boolean }) {
  const cat = s.categories.find((x) => x.id === c.category);
  return <div className="ses-row"><a className="nav ses" href={`/chat/${c.id}`} title={cat ? `${c.title}\n${cat.title}` : c.title} aria-current={on ? "page" : undefined} onClick={(e) => { e.preventDefault(); go(`/chat/${c.id}`); }}><i className={cat ? `dot s-${cat.section}` : "dot"} /><span>{c.title}</span>{c.running ? <b className="pulse" title="Answering" /> : unseen(c.id, c.updated) ? <b className="new-dot" title="New answer" /> : <time>{ago(c.updated)}</time>}</a>
    <span className="ses-acts"><button type="button" title={c.pinned ? "Unpin" : "Pin"} aria-label={c.pinned ? "Unpin" : "Pin"} onClick={() => attempt(() => api(`/chats/${c.id}`, "PATCH", { pinned: !c.pinned }))}>{c.pinned ? <PinOff size={13} /> : <Pin size={13} />}</button><button type="button" title="Delete" aria-label="Delete" onClick={async () => { if (!confirm(`Delete “${c.title}”? This cannot be undone.`)) return; if (!(await attempt(() => api(`/chats/${c.id}`, "DELETE")))) return; if (layout().chat === c.id) set({ chat: null }); dropDraft(c.id); }}><Trash2 size={13} /></button></span></div>;
}
function CenterPage({ s, providers }: { s: State; providers: ProviderInfo[] | null }) {
  const l = useLayout(), t = toolOf(keyOf(l.page!)), [slot, setSlot] = useState<HTMLElement | null>(null), root = useRef<HTMLElement>(null);
  // In a narrow column the page's buttons move to a line of their own
  useLayoutEffect(() => { const o = new ResizeObserver(([e]) => e.target.classList.toggle("slim", e.contentRect.width < 640)); o.observe(root.current!); return () => o.disconnect(); }, []);
  return <main className="center" ref={root}><header className="top" {...drag}><Lead /><IconBtn label={l.pageBack.length ? "Back" : "Back to the session"} onClick={pageUp}><ArrowLeft size={16} /></IconBtn><h1>{t.name}</h1><span className="grow" /><div className="slot" ref={setSlot} /><IconBtn label="Open beside the session" onClick={() => { const p = l.page!; set({ page: null }); beside(p); }}><Columns2 size={15} /></IconBtn></header>
    <div className="tab-body"><Slot.Provider value={slot}>{slot && <Safe at={l.page!}><ToolView path={l.page!} s={s} providers={providers} /></Safe>}</Slot.Provider></div></main>;
}
function Panel({ s, providers }: { s: State; providers: ProviderInfo[] | null }) {
  const l = useLayout(), t = l.tabs.find((x) => x.key === l.active), page = t && PAGES.some((p) => p.key === t.key);
  return <section className="panel" style={l.full || !l.workW ? undefined : { ["--w" as any]: `${l.workW}px` }} aria-label="Study tools"><header {...drag}>{(l.full || l.small) && <Lead />}{t && t.back.length > 0 && <IconBtn label="Back" onClick={() => back(t.key)}><ArrowLeft size={15} /></IconBtn>}
    <div className="tabs-bar" role="tablist">{l.tabs.map((x) => { const T = toolOf(x.key); return <div key={x.key} ref={x.key === l.active ? (el) => el?.scrollIntoView({ block: "nearest", inline: "nearest" }) : undefined} className="tab" role="tab" tabIndex={0} aria-selected={x.key === l.active} onClick={() => set({ active: x.key })} onAuxClick={(e) => e.button === 1 && closeTab(x.key)} onKeyDown={(e) => e.key === "Enter" && set({ active: x.key })}><span>{x.title ?? T.name}</span><button type="button" aria-label={`Close ${T.name}`} onClick={(e) => { e.stopPropagation(); closeTab(x.key); }}><X size={12} /></button></div>; })}</div>
    {page && <IconBtn label="Open as a page" onClick={() => { closeTab(t.key); openPage(t.path); }}><PanelTop size={15} /></IconBtn>}<IconBtn label={l.full ? "Shrink" : "Fill the window"} onClick={() => set({ full: !l.full })}>{l.full ? <Minimize2 size={14} /> : <Maximize2 size={14} />}</IconBtn><IconBtn label="Close panel (⌘\)" onClick={() => set({ open: false, full: false })}><X size={16} /></IconBtn></header>
    {l.tabs.map((x) => <div key={x.key} className="tab-body" hidden={x.key !== l.active}><Safe at={x.path}><ToolView path={x.path} s={s} providers={providers} /></Safe></div>)}</section>;
}
const RAIL = [["library", "reference"], ["notes", "visuals"], ["cards", "practice"]];
const RailBtn = ({ k, on }: { k: string; on: boolean }) => { const t = toolOf(k), I = t.icon, i = TOOLS.findIndex((x) => x.key === k); return <button type="button" className="icon-btn" aria-label={t.name} data-tip={i > 4 && i < 8 ? `${t.name}  ⌘${i + 1}` : t.name} aria-pressed={on} onClick={() => toggleTool(k)}><I size={16} /></button>; };
function Rail() {
  const l = useLayout();
  return <nav className="rail" aria-label="Study tools"><button type="button" className="icon-btn st" aria-label="Session details" data-tip="Session details" disabled={!!l.page || !l.chat} onClick={() => dispatchEvent(new Event("status"))}><PanelTop size={16} /></button>{RAIL.map((g) => <div key={g[0]}>{g.map((k) => <RailBtn key={k} k={k} on={l.open && l.active === k} />)}</div>)}<span className="grow" /><Timer /></nav>;
}
function App() {
  const l = useLayout(), { data: s, error, reload } = useApi<State>("/state", ["state"]), { data: providers } = useApi<ProviderInfo[]>("/providers", ["providers"]), { data: chats } = useApi<any[]>("/chats", ["chats"]), { data: today } = useApi("/today", ["progress", "plan", "chats"]), toasts = useToasts(), [pal, setPal] = useState(false), [keys, setKeys] = useState(false), [intro, setIntro] = useState(false);
  const up = useUpdate(); useEffect(() => { if (up?.updated) toast(`Updated to version ${up.version}.`); }, [!!up?.updated]);
  const theme = s?.settings.theme, look = s?.settings.look;
  useEffect(() => { if (!s) return; const m = matchMedia("(prefers-color-scheme: dark)"), f = () => { const p = paint(theme, look); native("theme", { dark: p.dark, bg: p.bg }); }; f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, [!!s, theme, look]);
  useEffect(() => { warm(); }, []); useEffect(() => { if (s) { native("ready"); native("update"); } }, [!!s]);
  const run = useRef<(a: string) => void>(() => {});
  run.current = (a) => { if (layout().exam || intro || (/^(new|palette|work|sample|intro|tool)/.test(a) && !mayLeave())) return; if (a === "new") go("/new"); else if (a === "palette") setPal(true); else if (a === "sidebar") toggleSide(); else if (a === "work") toggleWork(); else if (a === "settings") go("/settings"); else if (a === "about") go("/settings/about"); else if (a === "keys") setKeys(true); else if (a === "intro") { set({ settings: null }); setIntro(true); } else if (a === "sample") sample(); else if (a.startsWith("tool")) show(TOOLS[+a.slice(4)].key); };
  useEffect(() => {
    (window as any).openmcat = (a: string) => run.current(a);
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && layout().drawer && !e.defaultPrevented) return toggleSide(); if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || layout().exam) return; const a = ({ j: "new", n: "new", k: "palette", b: "sidebar", "\\": "work", ",": "settings", "/": "keys" } as any)[e.key] ?? (/^[1-8]$/.test(e.key) ? `tool${+e.key - 1}` : null); if (a) { e.preventDefault(); run.current(a); } };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, []);
  useEffect(() => { for (const p of providers ?? []) if (p.signedIn && signing.delete(p.id)) { toast(`Signed in to ${p.name}. Your tutor is ready.`); if (document.hidden || !document.hasFocus()) native("done"); } }, [providers]);
  useEvents((e) => { if (e.type === "setup" && e.say) toast(e.say, e.bad); if (e.type === "chat" && e.event === "done" && document.hidden) native("done"); });
  if (error && !s) return <Err retry={reload}>{error}</Err>; if (!s) return null;
  const chat = chats?.find((c) => c.id === l.chat);
  if (l.exam) return <><Exam key={l.exam} id={l.exam} s={s} />{toastList(toasts)}</>;
  if (intro || (providers && s.settings.onboarded !== "1")) return <><Intro s={s} providers={providers ?? []} onDone={() => { setIntro(false); reload(); }} />{toastList(toasts)}</>;
  return <div className={`app ${mac ? "mac" : ""} ${docked(l) ? "" : "no-side"} ${l.drawer ? "drawer" : ""} ${l.open ? "with-work" : ""} ${l.full && l.open ? "full" : ""}`} style={{ ["--s" as any]: `${docked(l) ? l.sideW : 0}px` }}>
    {(docked(l) || l.drawer) && <>{l.drawer && <div className="scrim" onClick={toggleSide} />}<Sidebar s={s} chats={chats} today={today} run={(a) => run.current(a)} />{docked(l) && <Splitter side="side" />}</>}
    <Session key={l.chat ?? "new"} id={l.chat} row={chat} s={s} providers={providers} today={today} hidden={!!l.page} />{l.page && <CenterPage key={keyOf(l.page)} s={s} providers={providers} />}
    {l.open && l.tabs.length > 0 && <><Splitter side="work" /><Panel s={s} providers={providers} /></>}<Rail />
    {pal && <Palette s={s} chats={chats ?? []} onClose={() => setPal(false)} run={(a: string) => run.current(a)} />}{keys && <Dialog title="Keyboard shortcuts" onClose={() => setKeys(false)}><Shortcuts /></Dialog>}
    {s.notice && <Dialog title="Your study data" onClose={() => attempt(() => api("/notice", "POST")).then(reload)}><p>{s.notice}</p></Dialog>}
    {l.settings && <Settings s={s} providers={providers} at={l.settings} onClose={() => set({ settings: null })} />}{toastList(toasts)}</div>;
}
const toastList = (t: any[]) => <div className="toasts" role="status">{t.map((x) => <div key={x.id} className={x.bad ? "bad" : ""}>{x.text}</div>)}</div>;
document.documentElement.classList.toggle("is-mac", mac);
// A window left open across an update asks for files that no longer exist: load the new page once
addEventListener("vite:preloadError", () => { const t = +(sessionStorage.getItem("reloaded") ?? 0); if (Date.now() - t > 1e4) { sessionStorage.setItem("reloaded", String(Date.now())); location.reload(); } });
createRoot(document.getElementById("root")!).render(<StrictMode><Safe whole><App /></Safe></StrictMode>);
