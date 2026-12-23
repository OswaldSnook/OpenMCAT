import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
export type Curve = { f: (x: number) => number; label?: string; color?: number; dash?: boolean; muted?: boolean };
type P = { x: [number, number]; y: [number, number]; xl: string; yl: string; curves: Curve[]; h?: number; marks?: { x: number; y: number; label?: string; color?: number; at?: "l" | "r" | "t" | "b" }[]; lines?: { x?: number; y?: number; label?: string }[]; children?: (sx: (x: number) => number, sy: (y: number) => number) => ReactNode; fx?: number };
// Draw at the real width so labels keep their size in a narrow column
export function useW(ref: React.RefObject<HTMLElement | null>, d = 620) { const [w, set] = useState(d); useLayoutEffect(() => { const el = ref.current; if (!el) return; const f = () => el.clientWidth && set(Math.max(280, Math.min(900, el.clientWidth))); f(); const o = new ResizeObserver(f); o.observe(el); return () => o.disconnect(); }, []); return w; }
export const nf = (v: number) => (!isFinite(v) ? "–" : Math.abs(v) >= 1e4 || (v !== 0 && Math.abs(v) < 0.01) ? v.toExponential(1) : String(+v.toPrecision(3)));
export function ticks([a, b]: [number, number], n = 5) { const r = (b - a) / n, p = 10 ** Math.floor(Math.log10(r)), s = [1, 2, 5, 10].map((k) => k * p).find((k) => k >= r)!; const out = []; for (let v = Math.ceil(a / s - 1e-9) * s; v <= b + s * 1e-6; v += s) out.push(Math.abs(v) < s * 1e-6 ? 0 : +v.toPrecision(10)); return out; }

export function Plot({ x, y, xl, yl, curves, h = 300, marks = [], lines = [], children }: P) {
  const box = useRef<HTMLDivElement>(null), W = useW(box), L = 54, R = 16, T = 14, B = 42, ref = useRef<SVGSVGElement>(null), [hv, setHv] = useState<number | null>(null), clip = useId();
  const sx = (v: number) => L + ((v - x[0]) / (x[1] - x[0])) * (W - L - R), sy = (v: number) => h - B - ((v - y[0]) / (y[1] - y[0])) * (h - T - B);
  const path = (f: (x: number) => number) => { let d = "", pen = false; const span = y[1] - y[0]; for (let i = 0; i <= 300; i++) { const vx = x[0] + ((x[1] - x[0]) * i) / 300, v = f(vx); if (!isFinite(v) || v > y[1] + span || v < y[0] - span) { pen = false; continue; } d += `${pen ? "L" : "M"}${sx(vx).toFixed(1)} ${sy(v).toFixed(1)}`; pen = true; } return d; };
  const named = curves.filter((c) => c.label);
  const move = (e: React.PointerEvent) => { const b = ref.current!.getBoundingClientRect(), px = ((e.clientX - b.left) / b.width) * W; setHv(px < L || px > W - R ? null : x[0] + ((px - L) / (W - L - R)) * (x[1] - x[0])); };
  return <div className="plot" ref={box}>
    {named.length > 1 && <div className="legend">{named.map((c, i) => <span key={i}><i className={`c${c.color ?? 1} ${c.dash ? "dash" : ""}`} />{c.label}</span>)}</div>}
    <svg ref={ref} viewBox={`0 0 ${W} ${h}`} onPointerMove={move} onPointerLeave={() => setHv(null)} role="img" aria-label={`${yl} against ${xl}`}>
      <clipPath id={clip}><rect x={L} y={T - 4} width={W - L - R} height={h - T - B + 8} /></clipPath>
      {ticks(y).map((t) => <g key={t}><line x1={L} x2={W - R} y1={sy(t)} y2={sy(t)} className="grid" /><text x={L - 8} y={sy(t) + 4} textAnchor="end">{nf(t)}</text></g>)}
      {ticks(x, W < 420 ? 4 : 6).map((t) => <text key={t} x={sx(t)} y={h - B + 18} textAnchor="middle">{nf(t)}</text>)}
      <line x1={L} x2={W - R} y1={sy(Math.max(y[0], Math.min(y[1], 0)))} y2={sy(Math.max(y[0], Math.min(y[1], 0)))} className="axis" />
      <text x={(L + W - R) / 2} y={h - 6} textAnchor="middle" className="lab">{xl}</text><text transform={`translate(13 ${(T + h - B) / 2}) rotate(-90)`} textAnchor="middle" className="lab">{yl}</text>
      <g clipPath={`url(#${clip})`}>
        {lines.map((l, i) => l.x != null ? <line key={i} x1={sx(l.x)} x2={sx(l.x)} y1={T} y2={h - B} className="ref" /> : <line key={i} x1={L} x2={W - R} y1={sy(l.y!)} y2={sy(l.y!)} className="ref" />)}
        {curves.map((c, i) => <path key={i} d={path(c.f)} className={`curve k${c.color ?? 1} ${c.dash ? "dash" : ""} ${c.muted ? "muted" : ""}`} />)}
      </g>
      {lines.map((l, i) => l.label && (l.x != null ? <text key={i} x={sx(l.x) + 5} y={T + 10}>{l.label}</text> : <text key={i} x={W - R - 4} y={sy(l.y!) - 6} textAnchor="end">{l.label}</text>))}
      {children?.(sx, sy)}
      {marks.map((m, i) => <g key={i}><circle cx={sx(m.x)} cy={sy(m.y)} r={5} className={`mk f${m.color ?? 2}`} />{m.label && <text className="mlab" x={sx(m.x) + (m.at === "l" ? -10 : m.at === "t" ? 0 : 10)} y={sy(m.y) + (m.at === "t" ? -12 : m.at === "b" ? 22 : 4)} textAnchor={m.at === "l" ? "end" : m.at === "t" ? "middle" : "start"}>{m.label}</text>}</g>)}
      {hv != null && <g pointerEvents="none"><line x1={sx(hv)} x2={sx(hv)} y1={T} y2={h - B} className="cross" />{curves.filter((c) => !c.muted).map((c, i) => { const v = c.f(hv); return v >= y[0] && v <= y[1] ? <circle key={i} cx={sx(hv)} cy={sy(v)} r={4} className={`mk f${c.color ?? 1}`} /> : null; })}</g>}
    </svg>
    <div className="readout" aria-hidden>{hv != null ? <>{xl.split(" (")[0]} {nf(hv)}{curves.filter((c) => !c.muted).map((c, i) => <span key={i}><i className={`c${c.color ?? 1}`} />{c.label ?? yl.split(" (")[0]} {nf(c.f(hv))}</span>)}</> : "Move over the plot to read values"}</div>
  </div>;
}
