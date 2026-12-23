import { useEffect, useState, type ReactNode } from "react";
import { nf } from "./plot";
// Shared parts for interactive models
export type Def = { k: string; label: string; min: number; max: number; step?: number; v: number; unit?: string };
export const num = (v: any, d: number, lo = -Infinity, hi = Infinity) => { const n = Number(v); return v != null && v !== "" && isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
export function useVals(defs: Def[], p: any) { const [v, set] = useState<Record<string, number>>(() => Object.fromEntries(defs.map((d) => [d.k, num(p[d.k], d.v, d.min, d.max)]))); return [v, (k: string, x: number) => set((o) => ({ ...o, [k]: x }))] as const; }
export const Sliders = ({ defs, v, set }: { defs: Def[]; v: Record<string, number>; set: (k: string, x: number) => void }) => <div className="sliders">{defs.map((d) => <label key={d.k}><span>{d.label}<b>{nf(v[d.k])}{d.unit ? ` ${d.unit}` : ""}</b></span><input type="range" min={d.min} max={d.max} step={d.step ?? (d.max - d.min) / 100} value={v[d.k]} onChange={(e) => set(d.k, +e.target.value)} /></label>)}</div>;
export const Seg = ({ value, set, opts, label }: { value: string; set: (s: string) => void; opts: [string, string][]; label?: string }) => <div className="seg" role="group" aria-label={label}>{opts.map(([k, l]) => <button type="button" key={k} aria-pressed={value === k} onClick={() => set(k)}>{l}</button>)}</div>;
export const Say = ({ children }: { children: ReactNode }) => <p className="say">{children}</p>;
export const Facts = ({ rows }: { rows: [string, ReactNode][] }) => <dl className="facts">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export function useClock(on: boolean) { const [t, set] = useState(0); useEffect(() => { if (!on) return; let r = 0, last = performance.now(); const f = (n: number) => { const d = Math.min(0.05, (n - last) / 1000); last = n; set((x) => x + d); r = requestAnimationFrame(f); }; r = requestAnimationFrame(f); return () => cancelAnimationFrame(r); }, [on]); return t; }
