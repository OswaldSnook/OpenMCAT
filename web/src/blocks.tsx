// Visuals the tutor writes as data: diagrams, figures, worked steps and comparisons
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Eye, EyeOff, RotateCcw, Table2 } from "lucide-react";
import { Structure } from "./structure";
import { P, cycle, flow, type N } from "./graph";
import { side, under, wrap } from "./label";
import { Md } from "./md";
import { Key, Pattern, nf, shape, ticks, useW } from "./plot";
import { Seg } from "./kit";
import { Btn } from "./ui";

// ---------- Diagram ----------
function Diagram({ p }: any) {
  const [hide, setHide] = useState(!!p.hide), [seen, setSeen] = useState<Set<string>>(new Set()), id = useId().replace(/:/g, ""), box = useRef<HTMLDivElement>(null), room = useW(box);
  const g: any = useMemo(() => (p.layout === "cycle" ? cycle(p.nodes, p.edges ?? []) : flow(p.nodes, p.edges ?? [], p.direction, room)), [p, room]);
  const covered = (k: string) => hide && !seen.has(k), show = (k: string) => hide && setSeen(new Set(seen).add(k)), left = g.ns.filter((n: N) => covered(n.id)).length;
  return <div className="dia"><div className="tools"><button type="button" className="chip" aria-pressed={hide} onClick={() => { setHide(!hide); setSeen(new Set()); }}>{hide ? <Eye size={14} /> : <EyeOff size={14} />}{hide ? "Show labels" : "Hide labels"}</button>{hide && <span className="dim">{left ? `Say each one, then click to check. ${left} left` : "All checked"}</span>}</div>
    <div className="dia-box" ref={box}><svg viewBox={`${g.x0} ${g.y0} ${g.W} ${g.H}`} style={{ width: g.W, minWidth: Math.min(g.W, Math.max(290, g.W * 0.5)) }} role="img" aria-label={`Diagram: ${p.nodes.map((n: any) => n.label).join(", ")}`}>
      <defs><marker id={`a${id}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 .8 7 4 0 7.2z" className="tip" /></marker><marker id={`b${id}`} viewBox="0 0 4 12" refX="2" refY="6" markerWidth="4" markerHeight="12" orient="auto"><path d="M2 0V12" className="blunt" /></marker></defs>
      {g.es.map((e: any, i: number) => <path key={i} d={e.d} className={`edge ${e.kind === "inhibits" ? "inh" : ""}`} markerEnd={`url(#${e.kind === "inhibits" ? "b" : "a"}${id})`} />)}
      {g.es.map((e: any, i: number) => e.label && <g key={i} className="elab" onClick={() => show(`e${i}`)}>{covered(`e${i}`) ? <rect x={e.lx - e.label.length * 3.3} y={e.ly - 8} width={e.label.length * 6.6} height={16} rx={4} className="cover" /> : <text x={e.lx} y={e.ly + 4} textAnchor="middle">{e.label}</text>}</g>)}
      {g.ns.map((n: N) => <g key={n.id} className={`node t-${n.tone ?? "plain"} ${covered(n.id) ? "hid" : ""}`} onClick={() => show(n.id)}><rect x={n.x - n.w / 2} y={n.y - n.h / 2} width={n.w} height={n.h} rx={7} />{covered(n.id) ? <text x={n.x} y={n.y + 5} textAnchor="middle" className="q">?</text> : <>{n.lines.map((l, i) => <text key={i} x={n.x} y={n.y - n.h / 2 + 24 + i * 18} textAnchor="middle">{l}</text>)}{n.notes.map((l, i) => <text key={`n${i}`} x={n.x} y={n.y - n.h / 2 + 22 + n.lines.length * 18 + i * 15} textAnchor="middle" className="nt">{l}</text>)}</>}</g>)}
    </svg></div></div>;
}

// ---------- Data figure ----------
const stop = (s: string) => (/[.!?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);
const notes = (p: any) => [p.caption && stop(p.caption), p.error_bars && stop(`Error bars show ${p.error_bars.replace(/^\s*error bars (show|are|represent|indicate|mean)\s+/i, "")}`), p.n && stop(`Sample size: ${p.n}`), p.mark_means && stop(p.mark_means)].filter(Boolean).join(" ");
export function Figure({ p }: any) {
  const [hv, setHv] = useState<{ s: number; i: number } | null>(null), [tab, setTab] = useState(false), box = useRef<HTMLDivElement>(null), pat = useId(), W = useW(box), R = 14, T = 20, bar = p.kind === "bar", ser: any[] = p.series;
  const cats: string[] = bar ? [...new Set(ser.flatMap((s) => s.points.map((q: any) => String(q.x))) as string[])] : [], ys = ser.flatMap((s) => s.points.flatMap((q: any) => [q.y + (q.error ?? 0), q.y - (q.error ?? 0)])), xs = bar ? [] : ser.flatMap((s) => s.points.map((q: any) => +q.x));
  // Bars always start at zero. Lines and points zoom in when every value is far from it, as with exam scores
  const min = Math.min(...ys), near = !bar && min > 0 && min > Math.max(...ys) * 0.6 && Math.max(...ys) > min, lo = near ? min : Math.min(0, min), hi = Math.max(0, ...ys) || 1, y1 = hi + (hi - lo) * 0.1, y0 = near || lo < 0 ? lo - (hi - lo) * (near ? 0.15 : 0.06) : 0, few = [...new Set(xs)].sort((a, b) => a - b), X0 = Math.min(...xs), X1 = Math.max(...xs), padX = (X1 - X0 || 1) * 0.04;
  const name = wrap(p.x_label ?? "", Math.floor((W - 72) / 6.7)).slice(0, 2), low = under(cats, (W - 90 - R) / Math.max(1, cats.length), 58), B = Math.max(52, low.drop + 23) + (name.length - 1) * 14, H = (W < 420 ? 280 : 320) + B - 52, { lines: up, L } = side(p.y_label ?? "", ticks([y0, y1]).map(nf), H - T - B, 58);
  const sy = (v: number) => H - B - ((v - y0) / (y1 - y0)) * (H - T - B), sx = (v: number) => L + ((v - X0 + padX) / (X1 - X0 + 2 * padX || 1)) * (W - L - R), band = (W - L - R) / Math.max(1, cats.length), bw = Math.min(46, (band * 0.72) / ser.length);
  const px = (s: number, q: any) => (bar ? L + band * (cats.indexOf(String(q.x)) + 0.5) + (s - (ser.length - 1) / 2) * (bw + 2) : sx(+q.x)), h = hv && ser[hv.s].points[hv.i];
  return <div className="plot fig" ref={box}><div className="legend">{ser.length > 1 && ser.map((s, i) => <span key={i}><Key n={i + 1} kind={p.kind} />{s.label}</span>)}<span className="grow" /><button type="button" className="chip" aria-pressed={tab} onClick={() => setTab(!tab)}><Table2 size={14} />Table</button></div>
    {tab ? <div className="table-wrap"><table className="data"><thead><tr><th>{p.x_label}</th>{ser.map((s, i) => <th key={i}>{ser.length > 1 ? s.label : p.y_label}</th>)}</tr></thead><tbody>{(bar ? cats : [...new Set(xs)].sort((a, b) => a - b)).map((c) => <tr key={c}><td>{c}</td>{ser.map((s, i) => { const q = s.points.find((z: any) => String(z.x) === String(c) || +z.x === +c); return <td key={i} className="num">{q ? `${nf(q.y)}${q.error ? ` ± ${nf(q.error)}` : ""}${q.mark ? ` ${q.mark}` : ""}` : "–"}</td>; })}</tr>)}</tbody></table></div> :
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${p.y_label} against ${p.x_label}`} onPointerLeave={() => setHv(null)}>
        {bar && ser.map((_, i) => i > 0 && <Pattern key={i} id={`${pat}${i}`} n={i + 1} />)}
        {ticks([y0, y1]).map((t) => <g key={t}><line x1={L} x2={W - R} y1={sy(t)} y2={sy(t)} className="grid" /><text x={L - 8} y={sy(t) + 4} textAnchor="end">{nf(t)}</text></g>)}
        {bar ? low.rows.map((r, i) => r.map((l, k) => { const x = L + band * (i + 0.5), y = H - B + 16 + (low.tilt ? 0 : k * 13); return <text key={`${i}-${k}`} x={x} y={y} transform={low.tilt ? `rotate(-35 ${x} ${y}) translate(0 ${k * 13})` : undefined} textAnchor={low.tilt ? "end" : "middle"}>{l}</text>; })) : (few.length <= 6 && few.every(Number.isInteger) && few.every((x, i) => !i || x - few[i - 1] === few[1] - few[0]) ? few : ticks([X0, X1], W < 420 ? 4 : 6)).map((t) => <text key={t} x={sx(t)} y={H - B + 18} textAnchor="middle">{nf(t)}</text>)}
        <line x1={L} x2={W - R} y1={sy(near ? y0 : 0)} y2={sy(near ? y0 : 0)} className="axis" />{name.map((l, i) => <text key={`u${i}`} x={(L + W - R) / 2} y={H - 4 - (name.length - 1 - i) * 14} textAnchor="middle" className="lab">{l}</text>)}{up.map((l, i) => <text key={`s${i}`} transform={`translate(${13 + i * 14} ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" className="lab">{l}</text>)}
        {ser.map((s, si) => <g key={si}>{p.kind === "line" && <path d={P([...s.points].sort((a: any, b: any) => a.x - b.x).map((q: any) => [px(si, q), sy(q.y)]))} className={`curve k${si + 1} d${si + 1}`} />}
          {s.points.map((q: any, i: number) => { const x = px(si, q), on = hv?.s === si && hv.i === i, d = !bar ? "" : (() => { const a = sy(0), b = sy(q.y), r = Math.min(4, Math.abs(a - b)), d = b < a ? 1 : -1; return `M${x - bw / 2} ${a}V${b + d * r}Q${x - bw / 2} ${b} ${x - bw / 2 + r} ${b}H${x + bw / 2 - r}Q${x + bw / 2} ${b} ${x + bw / 2} ${b + d * r}V${a}Z`; })(); const ebar = q.error > 0 && <path className="ebar" d={`M${x} ${sy(q.y + q.error)}V${sy(q.y - q.error)}M${x - 4} ${sy(q.y + q.error)}h8M${x - 4} ${sy(q.y - q.error)}h8`} />; return <g key={i} onPointerEnter={() => setHv({ s: si, i })}>
            {bar ? <><path className={`f${si + 1}`} opacity={hv && !on ? 0.55 : 1} d={d} />{si > 0 && <path d={d} fill={`url(#${pat}${si})`} />}<rect x={x - bw / 2 - 1} y={T} width={bw + 2} height={H - T - B} fill="transparent" /></> : <><path d={shape(si + 1, x, sy(q.y), on ? 6.6 : 5.2)} className={`mk f${si + 1}`} />{ebar && <>{ebar}<path d={shape(si + 1, x, sy(q.y), on ? 5.6 : 4.2)} className={`f${si + 1}`} /></>}<circle cx={x} cy={sy(q.y)} r={13} fill="transparent" /></>}
            {bar && ebar}{q.mark && <text x={x} y={sy(q.y + (q.error ?? 0)) - 5} textAnchor="middle" className="mlab">{q.mark}</text>}</g>; })}</g>)}
      </svg>}
    {!tab && <div className="readout" aria-hidden>{h ? <><span><Key n={hv!.s + 1} kind={p.kind} />{ser.length > 1 ? `${ser[hv!.s].label}, ` : ""}{h.x}: {nf(h.y)}{h.error ? ` ± ${nf(h.error)}` : ""}</span></> : "Point at a mark to read it"}</div>}
    {(p.caption || p.source) && <p className="cap">{notes(p)} {p.source && <span>Data: {p.source}.</span>}</p>}</div>;
}

// ---------- Worked problem ----------
function Steps({ p }: any) {
  const [n, setN] = useState(0), all = n > p.steps.length;
  return <div className="steps-b"><Md>{p.problem}</Md><ol>{p.steps.slice(0, n).map((s: any, i: number) => <li key={i}><b>{s.title}</b><Md>{s.body}</Md></li>)}</ol>{all && <div className="ans"><b>Answer</b><Md>{p.answer}</Md></div>}
    <div className="row">{!all ? <><Btn kind={n ? "" : "primary"} onClick={() => setN(n + 1)}>{n === 0 ? "Show the first step" : n < p.steps.length ? "Next step" : "Show the answer"}</Btn>{n === 0 ? <span className="dim">Try it on paper first</span> : <button type="button" className="link" onClick={() => setN(p.steps.length + 1)}>Show all</button>}</> : <button type="button" className="link" onClick={() => setN(0)}><RotateCcw size={14} />Try again</button>}<span className="grow" /><span className="dim num">{Math.min(n, p.steps.length)} of {p.steps.length}</span></div></div>;
}

// ---------- Comparison ----------
function Compare({ p }: any) {
  const [hide, setHide] = useState(false), [seen, setSeen] = useState<Set<string>>(new Set());
  return <div><div className="tools"><button type="button" className="chip" aria-pressed={hide} onClick={() => { setHide(!hide); setSeen(new Set()); }}>{hide ? <Eye size={14} /> : <EyeOff size={14} />}{hide ? "Show cells" : "Cover and recall"}</button></div>
    <div className="table-wrap"><table className="cmp"><thead><tr><th />{p.columns.map((c: string, i: number) => <th key={i}><Md>{c}</Md></th>)}</tr></thead><tbody>{p.rows.map((r: any, i: number) => <tr key={i}><th><Md>{r.label}</Md></th>{r.cells.map((c: string, j: number) => { const k = `${i}.${j}`; return <td key={j}>{hide && !seen.has(k) ? <button type="button" className="cover" aria-label={`Reveal ${p.columns[j]}, ${r.label}`} onClick={() => setSeen(new Set(seen).add(k))} /> : <Md>{c}</Md>}</td>; })}</tr>)}</tbody></table></div></div>;
}

export const BLOCKS: Record<string, { title: string; cat: string; C: any; hidden?: boolean }> = { diagram: { title: "Diagram", cat: "", C: Diagram, hidden: true }, figure: { title: "Figure", cat: "", C: Figure, hidden: true }, steps: { title: "Worked problem", cat: "", C: Steps, hidden: true }, compare: { title: "Comparison", cat: "", C: Compare, hidden: true }, structure: { title: "3D structure", cat: "", C: Structure, hidden: true } };
