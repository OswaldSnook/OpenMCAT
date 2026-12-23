import { Component, createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { Check, X } from "lucide-react";
import { written, type State } from "./api";
import { queued } from "./store";

export const Btn = ({ kind = "", children, ...p }: { kind?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" {...p} className={`btn ${kind} ${p.className ?? ""}`}>{children}</button>;
export const IconBtn = ({ label, children, ...p }: { label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" title={label} aria-label={label} {...p} className={`icon-btn ${p.className ?? ""}`}>{children}</button>;
// A page in the centre puts its buttons in the top bar; in the panel they stay with the page
export const Slot = createContext<HTMLElement | null>(null);
export const Page = ({ title, actions, children, wide }: { title: string; actions?: ReactNode; children: ReactNode; wide?: boolean }) => {
  const slot = useContext(Slot);
  return <div className="page"><div className={`page-in ${wide ? "wide" : ""}`}><h1 className="sr">{title}</h1>{actions && (slot ? createPortal(actions, slot) : <header className="page-head">{actions}</header>)}{children}</div></div>;
};
export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;
export const Err = ({ children, retry }: { children: ReactNode; retry?: () => void }) => <div className="err" role="alert">{children}{retry && <Btn onClick={retry}>Try again</Btn>}</div>;
// If one part of the screen cannot be drawn, only that part says so. Without this a single bad visual would blank the whole window.
export class Safe extends Component<{ children: ReactNode; what?: string; whole?: boolean; at?: string }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidUpdate(was: { at?: string }) { if (this.state.bad && was.at !== this.props.at) this.setState({ bad: false }); } // another page is worth a new try
  render() {
    if (!this.state.bad) return this.props.children;
    if (this.props.whole) return <div className="page"><div className="page-in"><div className="err" role="alert">This screen could not be shown. Your work is saved.<Btn onClick={() => { localStorage.removeItem("layout2"); location.href = "/new"; }}>Start a new session</Btn></div></div></div>;
    return <div className="err" role="alert">{this.props.what ?? "This page"} could not be shown. Your work is saved.<Btn onClick={() => this.setState({ bad: false })}>Try again</Btn></div>;
  }
}
export const Loading = () => <div className="loading" role="status"><span className="sr">Loading</span><i /><i /><i /></div>;

export const Topic = ({ s, id, full }: { s: State; id?: string | null; full?: boolean }) => {
  const c = s.categories.find((x) => x.id === id); if (!c) return null;
  return <span className="topic"><i className={`dot s-${c.section}`} />{c.id === "CARS" ? "CARS" : full ? `${c.id} ${c.title}` : c.id}</span>;
};
export const TopicOptions = ({ s, cars }: { s: State; cars?: boolean }) => <>{s.sections.filter((x) => cars || x.id !== "CARS").map((x) => <optgroup key={x.id} label={x.short}>{s.categories.filter((c) => c.section === x.id).map((c) => <option key={c.id} value={c.id}>{c.id === "CARS" ? c.title : `${c.id} ${c.title}`}</option>)}</optgroup>)}</>;

// ---------- Popover menu ----------
export function Menu({ label, face, children, up, right, width = 220, className = "pick", icon }: { label: string; face: ReactNode; children: (close: () => void) => ReactNode; up?: boolean; right?: boolean; width?: number; className?: string; icon?: boolean }) {
  const [open, setOpen] = useState(false), btn = useRef<HTMLButtonElement>(null), pop = useRef<HTMLDivElement>(null), [fix, setFix] = useState(0), [fit, setFit] = useState<{ up: boolean; max?: number }>({ up: !!up }), close = () => { setOpen(false); btn.current?.focus(); };
  // Opens where there is room, and scrolls when neither side has enough
  useLayoutEffect(() => {
    if (!open) return setFit({ up: !!up });
    let box: HTMLElement | null = btn.current!.parentElement; while (box && !/auto|scroll|hidden|clip/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
    const b = btn.current!.getBoundingClientRect(), c = box?.getBoundingClientRect(), h = pop.current!.scrollHeight, above = b.top - Math.max(c?.top ?? 0, 0) - 14, below = Math.min(c?.bottom ?? innerHeight, innerHeight) - b.bottom - 14;
    const to = up ? !(above < h && below > above) : below < h && above > below, room = to ? above : below; setFit({ up: to, max: room < h ? Math.max(120, room) : undefined });
  }, [open]);
  useLayoutEffect(() => { if (!open) return; const p = pop.current!, r = p.getBoundingClientRect(); setFix(r.right > innerWidth - 8 ? innerWidth - 8 - r.right : r.left < 8 ? 8 - r.left : 0); (p.querySelector<HTMLElement>("input,[aria-checked=true]") ?? p.querySelector<HTMLElement>("[role^=menuitem]"))?.focus({ preventScroll: true }); p.querySelector("[aria-checked=true]")?.scrollIntoView({ block: "nearest" }); return () => setFix(0); }, [open]);
  const key = (e: React.KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return close(); } if (e.key === "Tab") return setOpen(false); if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return; e.preventDefault(); const l = [...pop.current!.querySelectorAll<HTMLElement>("[role^=menuitem]:not(:disabled)")], i = l.indexOf(document.activeElement as HTMLElement); l[(i + (e.key === "ArrowDown" ? 1 : l.length - 1) + (i < 0 && e.key === "ArrowUp" ? 1 : 0)) % l.length]?.focus(); };
  return <div className="menu-at"><button ref={btn} type="button" title={label} aria-label={icon ? label : undefined} aria-haspopup="menu" aria-expanded={open} className={className} onClick={() => setOpen(!open)}>{face}</button>
    {open && <><div className="away" onClick={() => setOpen(false)} /><div ref={pop} role="menu" aria-label={label} className={`popover ${fit.up ? "up" : ""} ${right ? "right" : ""}`} style={{ width, marginLeft: fix, ...(fit.max ? { maxHeight: fit.max, overflowY: "auto" } : {}) }} onKeyDown={key}>{children(close)}</div></>}</div>;
}
export const Item = ({ on, icon, name, hint, bad, ...p }: { on?: boolean; icon?: ReactNode; name: ReactNode; hint?: ReactNode; bad?: boolean } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "name">) => <button type="button" tabIndex={-1} role={on == null ? "menuitem" : "menuitemradio"} aria-checked={on} {...p} className={`item ${bad ? "bad" : ""}`}>{icon}<span>{name}{hint && <small>{hint}</small>}</span>{on && <Check size={14} />}</button>;
// Search inside a menu, for long lists such as topics
export function TopicMenu({ s, value, set, face, up, cars = true }: { s: State; value: string | null; set: (id: string | null) => void; face: ReactNode; up?: boolean; cars?: boolean }) {
  const [q, setQ] = useState("");
  return <Menu label="Topic" face={face} up={up} width={340}>{(close) => { const pick = (id: string | null) => { set(id); setQ(""); close(); }, k = q.trim().toLowerCase(), list = s.categories.filter((c) => (cars || c.id !== "CARS") && (!k || `${c.id} ${c.title}`.toLowerCase().includes(k))); return <><input type="search" className="pop-search" placeholder="Find a topic" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && list[0]) { e.preventDefault(); pick(list[0].id); } }} /><div className="pop-list">{!k && <Item on={!value} name="Any topic" onClick={() => pick(null)} />}{s.sections.map((x) => { const l = list.filter((c) => c.section === x.id); return l.length ? <section key={x.id}><h3>{x.short}</h3>{l.map((c) => <Item key={c.id} on={value === c.id} icon={<i className={`dot s-${c.section}`} />} name={c.title} onClick={() => pick(c.id)} />)}</section> : null; })}{!list.length && <p className="dim">No topic matches.</p>}</div></>; }}</Menu>;
}

// Forms with something typed in them. Shortcuts that would close one ask first.
const unsaved = new Set<{ current: boolean }>();
const half = () => [...unsaved].some((t) => t.current);
export const mayLeave = () => !half() || confirm("Close without saving what you typed?");
// The Mac app calls this before it quits or reloads. Saves what saves itself, and says whether a form is still open with something in it.
(window as any).openmcatLeave = async () => { dispatchEvent(new Event("pagehide")); await written(1500); return half() || queued(); };
export function Dialog({ title, onClose, children, wide, className = "" }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null), typed = useRef(false);
  const shut = () => { if (!typed.current || confirm("Close without saving what you typed?")) onClose(); }; // a stray click must not lose a long entry
  useEffect(() => { const d = ref.current!; d.showModal(); d.querySelector<HTMLElement>("[data-first]")?.focus(); unsaved.add(typed); return () => { unsaved.delete(typed); d.close(); }; }, []);
  return <dialog ref={ref} className={`${wide ? "wide" : ""} ${className}`} aria-label={title} onInput={(e) => { if ((e.target as HTMLElement).closest("form")) typed.current = true; }} onSubmit={() => { typed.current = false; }} onCancel={(e) => { if (e.target !== ref.current) return; e.preventDefault(); shut(); }} onMouseDown={(e) => { if (e.target === ref.current) shut(); }}>
    <div className="dlg"><header><h2>{title}</h2><IconBtn label="Close" onClick={shut}><X size={16} /></IconBtn></header>{children}</div></dialog>;
}
// Fields that save when you leave them. A page that closes under the cursor sends no blur, so that counts as leaving too.
function useLeave(save: () => void) { const r = useRef(save); r.current = save; useEffect(() => { const f = () => r.current(); addEventListener("pagehide", f); return () => { removeEventListener("pagehide", f); f(); }; }, []); }
export function Kept({ value, save, ...p }: { value: string; save: (v: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, "value">) {
  const [x, set] = useState(value), half = useRef(false); useEffect(() => { set(value); half.current = false; }, [value]);
  const done = () => {
    if (x === value || half.current) return; // a half-typed date is not an empty one
    const y = p.type === "number" && x ? String(Math.min(Number(p.max ?? Infinity), Math.max(Number(p.min ?? -Infinity), Math.round(+x)))) : x; set(y); if (y !== value) save(y);
  }; useLeave(done);
  return <input {...p} value={x} onChange={(e) => { half.current = e.target.validity.badInput; set(e.target.value); }} onBlur={(e) => { half.current = e.target.validity.badInput; done(); }} />;
}
export function KeptNote({ value, save, ...p }: { value: string; save: (v: string) => void } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value">) {
  const [x, set] = useState(value); useEffect(() => set(value), [value]); const done = () => { if (x !== value) save(x); }; useLeave(done);
  return <textarea {...p} value={x} onChange={(e) => set(e.target.value)} onBlur={done} />;
}
export function pickFiles(accept: string, multiple = false): Promise<File[]> {
  return new Promise((ok) => { const i = document.createElement("input"); i.type = "file"; i.accept = accept; i.multiple = multiple; i.onchange = () => ok([...(i.files ?? [])]); i.click(); });
}
export const Switch = ({ on, set, label }: { on: boolean; set: (b: boolean) => void; label: string }) => <label className="switch"><input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} /><i /><span className="sr">{label}</span></label>;
export const Bar = ({ value, section, label }: { value: number; section?: string; label: string }) => <div className="bar" role="img" aria-label={label}><i className={section ? `s-${section}` : ""} style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} /></div>;
export const ago = (t: number) => { const m = (Date.now() - t) / 6e4; return m < 1 ? "now" : m < 60 ? `${Math.floor(m)}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`; };
export const plural = (n: number, w: string) => `${n.toLocaleString()} ${w}${n === 1 ? "" : "s"}`;
export const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
// First click asks, second click does it
export function Sure({ label, ask, icon, onYes }: { label: string; ask: string; icon?: ReactNode; onYes: () => void }) {
  const [sure, set] = useState(false);
  return sure ? <Btn kind="danger" autoFocus onBlur={() => set(false)} onClick={onYes}>{ask}</Btn> : icon ? <IconBtn label={label} onClick={() => set(true)}>{icon}</IconBtn> : <Btn onClick={() => set(true)}>{label}</Btn>;
}
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
