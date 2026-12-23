import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Timer as Clock } from "lucide-react";
import { api, toast } from "./api";
import { native } from "./store";
import { IconBtn } from "./ui";

const LEN = { Focus: 25, Long: 50, Break: 5 } as const; type K = keyof typeof LEN;
export function Timer() {
  const [open, setOpen] = useState(false), [kind, setKind] = useState<K>("Focus"), [end, setEnd] = useState<number | null>(null), [left, setLeft] = useState(LEN.Focus * 60), box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (end == null) return; const t = setInterval(() => { const s = Math.max(0, Math.round((end - Date.now()) / 1000)); setLeft(s); if (!s) { setEnd(null); if (kind === "Break") { toast("Break over."); setKind("Focus"); setLeft(LEN.Focus * 60); } else { api("/focus", "POST", { minutes: LEN[kind] }).catch(() => {}); toast(`${LEN[kind]} minutes done. Take a break.`); setKind("Break"); setLeft(LEN.Break * 60); } native("done"); } }, 500); return () => clearInterval(t); }, [end, kind]);
  useEffect(() => { if (!open) return; const f = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false), k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false); addEventListener("mousedown", f); addEventListener("keydown", k); return () => { removeEventListener("mousedown", f); removeEventListener("keydown", k); }; }, [open]);
  const mm = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`, pick = (k: K) => { setKind(k); setEnd(null); setLeft(LEN[k] * 60); }, going = end != null || left !== LEN[kind] * 60;
  return <div className="timer" ref={box}><button type="button" className={going ? "clock num" : "icon-btn"} aria-label={going ? `Timer, ${mm} left` : "Focus timer"} data-tip={open ? undefined : "Focus timer"} aria-expanded={open} onClick={() => setOpen(!open)}>{going ? mm : <Clock size={16} />}</button>
    {open && <div className="popover timer-pop"><b className="big num">{mm}</b><div className="seg">{(Object.keys(LEN) as K[]).map((k) => <button type="button" key={k} aria-pressed={k === kind} onClick={() => pick(k)}>{k === "Long" ? "Long" : k} {LEN[k]}</button>)}</div><div className="row"><button type="button" className="btn primary" onClick={() => { if (end != null) setEnd(null); else setEnd(Date.now() + left * 1000); }}>{end != null ? <><Pause size={14} />Pause</> : <><Play size={14} />Start</>}</button><IconBtn label="Reset" onClick={() => pick(kind)}><RotateCcw size={15} /></IconBtn></div></div>}</div>;
}
