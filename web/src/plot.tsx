import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { beside, long, names, nf, side } from "./label";
export { nf } from "./label";
export type Curve = { f: (x: number) => number; label?: string; color?: number; dash?: number; muted?: boolean };
type P = { x: [number, number]; y: [number, number]; xl: string; yl: string; curves: Curve[]; h?: number; marks?: { x: number; y: number; label?: string; color?: number; at?: "l" | "r" | "t" | "b" }[]; lines?: { x?: number; y?: number; label?: string }[]; children?: (sx: (x: number) => number, sy: (y: number) => number) => ReactNode; fx?: number };
// Draw at the real width so labels keep their size in a narrow column
export function useW(ref: React.RefObject<HTMLElement | null>, d = 620) { const [w, set] = useState(d); useLayoutEffect(() => { const el = ref.current; if (!el) return; const f = () => el.clientWidth && set(Math.max(280, Math.min(900, el.clientWidth))); f(); const o = new ResizeObserver(f); o.observe(el); return () => o.disconnect(); }, []); return w; }
export function ticks([a, b]: [number, number], n = 5) { const r = (b - a) / n, p = 10 ** Math.floor(Math.log10(r)), s = [1, 2, 5, 10].map((k) => k * p).find((k) => k >= r)!; const out = []; for (let v = Math.ceil(a / s - 1e-9) * s; v <= b + s * 1e-6; v += s) out.push(Math.abs(v) < s * 1e-6 ? 0 : +v.toPrecision(10)); return out; }

// Each series has its own point shape, line style and bar pattern as well as a color, so nobody has to tell colors apart
export function shape(n: number, x: number, y: number, r: number) {
  const at = (ps: number[][]) => `M${ps.map(([a, b]) => `${+(x + a * r).toFixed(2)} ${+(y + b * r).toFixed(2)}`).join("L")}Z`, c = 0.42, e = 1.2;
  if (n === 2) return at([[-0.92, -0.92], [0.92, -0.92], [0.92, 0.92], [-0.92, 0.92]]);
  if (n === 3) return at([[0, -1.3], [1.22, 0.85], [-1.22, 0.85]]);
  if (n === 4) return at([[0, -1.35], [1.35, 0], [0, 1.35], [-1.35, 0]]);
  if (n === 5) return at([[-c, -e], [c, -e], [c, -c], [e, -c], [e, c], [c, c], [c, e], [-c, e], [-c, c], [-e, c], [-e, -c], [-c, -c]]);
  return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
}
export const Pattern = ({ id, n }: { id: string; n: number }) => <pattern id={id} width={7} height={7} patternUnits="userSpaceOnUse" patternTransform={n === 2 || n === 5 ? "rotate(45)" : undefined} className="pat">
  {n === 3 ? <circle cx={3.5} cy={3.5} r={1.5} /> : <path d={n === 4 ? "M0 3.5H7" : n === 5 ? "M0 3.5H7M3.5 0V7" : "M3.5 0V7"} />}</pattern>;
// The sample of a series shown in legends
export function Key({ n, kind = "curve", dash = n }: { n: number; kind?: string; dash?: number }) {
  const id = useId(), wide = kind === "line" || kind === "curve", w = wide ? 32 : 14;
  return <svg className="key" width={w} height={14} viewBox={`0 0 ${w} 14`} aria-hidden>
    {wide && <path d={`M1 7H${w - 1}`} className={`curve k${n} d${dash}`} />}
    {kind === "bar" && <><rect x={0.5} y={0.5} width={13} height={13} rx={2} className={`f${n}`} />{n > 1 && <><Pattern id={id} n={n} /><rect x={0.5} y={0.5} width={13} height={13} rx={2} fill={`url(#${id})`} /></>}</>}
    {(kind === "line" || kind === "scatter") && <path d={shape(n, w / 2, 7, 4.5)} className={`mk f${n}`} />}</svg>;
}

export function Plot({ x, y, xl, yl, curves, h = 300, marks = [], lines = [], children }: P) {
  const box = useRef<HTMLDivElement>(null), W = useW(box), R = 16, T = 14, B = 42, { lines: up, L } = side(yl, ticks(y).map(nf), h - T - B, 54), ref = useRef<SVGSVGElement>(null), [hv, setHv] = useState<number | null>(null), clip = useId();
  const sx = (v: number) => L + ((v - x[0]) / (x[1] - x[0])) * (W - L - R), sy = (v: number) => h - B - ((v - y[0]) / (y[1] - y[0])) * (h - T - B);
  const path = (f: (x: number) => number) => { let d = "", pen = false; const span = y[1] - y[0]; for (let i = 0; i <= 300; i++) { const vx = x[0] + ((x[1] - x[0]) * i) / 300, v = f(vx); if (!isFinite(v) || v > y[1] + span || v < y[0] - span) { pen = false; continue; } d += `${pen ? "L" : "M"}${sx(vx).toFixed(1)} ${sy(v).toFixed(1)}`; pen = true; } return d; };
  const named = curves.filter((c) => c.label), style = (c: Curve) => c.dash ?? (curves.length > 1 ? c.color ?? 1 : 1);
  const move = (e: React.PointerEvent) => { const b = ref.current!.getBoundingClientRect(), px = ((e.clientX - b.left) / b.width) * W; setHv(px < L || px > W - R ? null : x[0] + ((px - L) / (W - L - R)) * (x[1] - x[0])); };
  const tall = lines.filter((l) => l.x != null && l.label), put = names(tall.map((l) => ({ x: sx(l.x!), label: l.label! })), W - 2), spot = marks.map((m) => (m.label && m.at !== "t" ? beside(sx(m.x), m.label, m.at, L, W - 2) : null));
  return <div className="plot" ref={box}>
    {named.length > 1 && <div className="legend">{named.map((c, i) => <span key={i}><Key n={c.color ?? 1} dash={style(c)} />{c.label}</span>)}</div>}
    <svg ref={ref} viewBox={`0 0 ${W} ${h}`} onPointerMove={move} onPointerLeave={() => setHv(null)} role="img" aria-label={`${yl} against ${xl}`}>
      <clipPath id={clip}><rect x={L} y={T - 4} width={W - L - R} height={h - T - B + 8} /></clipPath>
      {ticks(y).map((t) => <g key={t}><line x1={L} x2={W - R} y1={sy(t)} y2={sy(t)} className="grid" /><text x={L - 8} y={sy(t) + 4} textAnchor="end">{nf(t)}</text></g>)}
      {ticks(x, W < 420 ? 4 : 6).map((t) => <text key={t} x={sx(t)} y={h - B + 18} textAnchor="middle">{nf(t)}</text>)}
      <line x1={L} x2={W - R} y1={sy(Math.max(y[0], Math.min(y[1], 0)))} y2={sy(Math.max(y[0], Math.min(y[1], 0)))} className="axis" />
      <text x={(L + W - R) / 2} y={h - 6} textAnchor="middle" className="lab">{xl}</text>{up.map((l, i) => <text key={i} transform={`translate(${13 + i * 14} ${(T + h - B) / 2}) rotate(-90)`} textAnchor="middle" className="lab">{l}</text>)}
      <g clipPath={`url(#${clip})`}>
        {lines.map((l, i) => l.x != null ? <line key={i} x1={sx(l.x)} x2={sx(l.x)} y1={T} y2={h - B} className="ref" /> : <line key={i} x1={L} x2={W - R} y1={sy(l.y!)} y2={sy(l.y!)} className="ref" />)}
        {curves.map((c, i) => <path key={i} d={path(c.f)} className={`curve k${c.color ?? 1} d${style(c)} ${c.muted ? "muted" : ""}`} />)}
      </g>
      {tall.map((l, i) => put[i] && <text key={`x${i}`} x={sx(l.x!) + (put[i] === "end" ? -5 : 5)} y={T + 10} textAnchor={put[i]!}>{l.label}</text>)}
      {lines.map((l, i) => l.label && l.x == null && (<text key={i} x={W - R - 4} y={sy(l.y!) - 6} textAnchor="end">{l.label}</text>))}
      {children?.(sx, sy)}
      {marks.map((m, i) => <g key={i}><circle cx={sx(m.x)} cy={sy(m.y)} r={5} className={`mk f${m.color ?? 2}`} />{m.label && <text className="mlab" x={m.at === "t" ? Math.max(L + long(m.label, 13) / 2, Math.min(W - 2 - long(m.label, 13) / 2, sx(m.x))) : sx(m.x) + (spot[i] === "l" ? -10 : 10)} y={sy(m.y) + (m.at === "t" ? -12 : m.at === "b" ? 22 : 4)} textAnchor={m.at === "t" ? "middle" : spot[i] === "l" ? "end" : "start"}>{m.label}</text>}</g>)}
      {hv != null && <g pointerEvents="none"><line x1={sx(hv)} x2={sx(hv)} y1={T} y2={h - B} className="cross" />{curves.filter((c) => !c.muted).map((c, i) => { const v = c.f(hv); return v >= y[0] && v <= y[1] ? <circle key={i} cx={sx(hv)} cy={sy(v)} r={4} className={`mk f${c.color ?? 1}`} /> : null; })}</g>}
    </svg>
    <div className="readout" aria-hidden>{hv != null ? <>{xl.split(" (")[0]} {nf(hv)}{curves.filter((c) => !c.muted).map((c, i) => <span key={i}><Key n={c.color ?? 1} dash={style(c)} />{c.label ?? yl.split(" (")[0]} {nf(c.f(hv))}</span>)}</> : "Move over the plot to read values"}</div>
  </div>;
}
