// Visuals the tutor writes as data: diagrams, figures, worked steps, comparisons and 3D structures
import { useEffect, useId, useMemo, useRef, useState } from "react";
import dagre from "@dagrejs/dagre";
import { Eye, EyeOff, RotateCcw, Table2 } from "lucide-react";
import { Md } from "./md";
import { Key, Pattern, nf, shape, ticks, useW } from "./plot";
import { Seg } from "./kit";
import { Btn, Loading } from "./ui";

// ---------- Diagram ----------
type N = { id: string; label: string; note?: string; tone?: string; x: number; y: number; w: number; h: number; lines: string[]; notes: string[] };
const wrap = (s: string, n: number) => { const out: string[] = []; let l = ""; for (const w of s.split(/\s+/)) { if (l && (l + " " + w).length > n) { out.push(l); l = w; } else l = l ? `${l} ${w}` : w; } out.push(l); return out; };
const size = (n: any): N => { const lines = wrap(n.label, 20), notes = n.note ? wrap(n.note, 26) : []; return { ...n, lines, notes, w: Math.max(72, Math.max(...lines.map((l) => l.length * 7.7), ...notes.map((l) => l.length * 6.3)) + 30), h: lines.length * 18 + notes.length * 15 + 20, x: 0, y: 0 }; };
const inside = (n: N, x: number, y: number, pad = 5) => Math.abs(x - n.x) < n.w / 2 + pad && Math.abs(y - n.y) < n.h / 2 + pad;
const P = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
const smooth = (p: [number, number][]) => { if (p.length < 3) return P(p); let d = `M${p[0][0]} ${p[0][1]}`; for (let i = 1; i < p.length - 1; i++) { const e = i === p.length - 2 ? p[i + 1] : [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2]; d += `Q${p[i][0]} ${p[i][1]} ${e[0]} ${e[1]}`; } return d; };

function flow(nodes: any[], edges: any[], dir: string, room: number) {
  const run = (rankdir: string) => {
    const g = new dagre.graphlib.Graph({ multigraph: true }); g.setGraph({ rankdir, nodesep: 26, ranksep: 46, marginx: 10, marginy: 10 }); g.setDefaultEdgeLabel(() => ({}));
    const ns = nodes.map(size); ns.forEach((n) => g.setNode(n.id, { width: n.w, height: n.h }));
    edges.forEach((e, i) => g.setEdge(e.from, e.to, e.label ? { width: e.label.length * 6.6 + 12, height: 18, labelpos: "c" } : {}, String(i))); dagre.layout(g);
    ns.forEach((n) => { const q = g.node(n.id); n.x = q.x; n.y = q.y; }); const G = g.graph() as any;
    return { ns, W: G.width, H: G.height, es: edges.map((e, i) => { const q = g.edge(e.from, e.to, String(i)) as any; return { ...e, d: smooth(q.points.map((p: any) => [p.x, p.y])), lx: q.x, ly: q.y }; }) };
  };
  const r = run(dir === "down" ? "TB" : "LR"); if (dir === "down" || r.W <= Math.min(800, room * 1.2)) return r;
  const t = run("TB"); return t.W < r.W ? t : r; // Too wide to read here, so run it downward
}
function cycle(nodes: any[], edges: any[]) {
  const all = nodes.map(size), ring = all.filter((n) => n.tone !== "input" && n.tone !== "output"), core = ring.length > 2 ? ring : all, sideN = all.filter((n) => !core.includes(n)), k = core.length;
  const wide = Math.max(...core.map((n) => n.w)), R = Math.max(110, (k * (wide * 0.62 + 34)) / (2 * Math.PI), wide * 0.75 + 40), rx = R * 1.25;
  core.forEach((n, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / k; n.x = Math.cos(a) * rx; n.y = Math.sin(a) * R; });
  const used: Record<string, number> = {};
  sideN.forEach((n) => { const e = edges.find((x) => x.from === n.id || x.to === n.id), hub = core.find((c) => c.id === e?.from || c.id === e?.to) ?? core[0], a = Math.atan2(hub.y / R, hub.x / rx), m = (used[hub.id] = (used[hub.id] ?? 0) + 1), off = (m % 2 ? 1 : -1) * Math.ceil(m / 2) * 0.24; n.x = Math.cos(a + off) * (rx + hub.w / 2 + n.w / 2 + 44); n.y = Math.sin(a + off) * (R + hub.h / 2 + n.h / 2 + 34); });
  const es = edges.map((e) => {
    const a = all.find((n) => n.id === e.from)!, b = all.find((n) => n.id === e.to)!, i = core.indexOf(a), j = core.indexOf(b); let pts: [number, number][] = [];
    if (i >= 0 && j >= 0 && ((i + 1) % k === j || (j + 1) % k === i)) { const s = (i + 1) % k === j ? 1 : -1, t0 = -Math.PI / 2 + (i * 2 * Math.PI) / k; for (let q = 0; q <= 60; q++) { const t = t0 + (s * (q / 60) * 2 * Math.PI) / k; pts.push([Math.cos(t) * rx, Math.sin(t) * R]); } }
    else for (let q = 0; q <= 60; q++) pts.push([a.x + ((b.x - a.x) * q) / 60, a.y + ((b.y - a.y) * q) / 60]);
    pts = pts.filter(([x, y]) => !inside(a, x, y) && !inside(b, x, y)); if (pts.length < 2) pts = [[a.x, a.y], [b.x, b.y]]; const mid = pts[Math.floor(pts.length / 2)]; let [lx, ly] = mid;
    // Labels go inside the ring, where nothing covers them
    if (i >= 0 && j >= 0 && e.label) { const c = lx / rx, s = ly / R, w = e.label.length * 6.8; ly = s * (R - 10 - 30 * Math.abs(s)); lx = c * (rx - 12) - (Math.abs(c) < 0.15 ? 0 : (Math.sign(c) * w) / 2); }
    return { ...e, d: P(pts), lx, ly };
  });
  const x0 = Math.min(...all.map((n) => n.x - n.w / 2), ...es.map((e) => e.lx - (e.label?.length ?? 0) * 3.4)) - 12, x1 = Math.max(...all.map((n) => n.x + n.w / 2), ...es.map((e) => e.lx + (e.label?.length ?? 0) * 3.4)) + 12, y0 = Math.min(...all.map((n) => n.y - n.h / 2)) - 12, y1 = Math.max(...all.map((n) => n.y + n.h / 2)) + 12;
  return { ns: all, es, W: x1 - x0, H: y1 - y0, x0, y0 };
}
function Diagram({ p }: any) {
  const [hide, setHide] = useState(!!p.hide), [seen, setSeen] = useState<Set<string>>(new Set()), id = useId().replace(/:/g, ""), box = useRef<HTMLDivElement>(null), room = useW(box);
  const g: any = useMemo(() => (p.layout === "cycle" ? cycle(p.nodes, p.edges ?? []) : flow(p.nodes, p.edges ?? [], p.direction, room)), [p, room]);
  const covered = (k: string) => hide && !seen.has(k), show = (k: string) => hide && setSeen(new Set(seen).add(k)), left = g.ns.filter((n: N) => covered(n.id)).length;
  return <div className="dia"><div className="tools"><button type="button" className="chip" aria-pressed={hide} onClick={() => { setHide(!hide); setSeen(new Set()); }}>{hide ? <Eye size={14} /> : <EyeOff size={14} />}{hide ? "Show labels" : "Hide labels"}</button>{hide && <span className="dim">{left ? `Say each one, then click to check. ${left} left` : "All checked"}</span>}</div>
    <div className="dia-box" ref={box}><svg viewBox={`${g.x0 ?? 0} ${g.y0 ?? 0} ${g.W} ${g.H}`} style={{ width: g.W, minWidth: Math.min(g.W, Math.max(290, g.W * 0.7)) }} role="img" aria-label={`Diagram: ${p.nodes.map((n: any) => n.label).join(", ")}`}>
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
  const [hv, setHv] = useState<{ s: number; i: number } | null>(null), [tab, setTab] = useState(false), box = useRef<HTMLDivElement>(null), pat = useId(), W = useW(box), H = W < 420 ? 280 : 320, L = 58, R = 14, T = 20, B = 52, bar = p.kind === "bar", ser: any[] = p.series;
  const cats: string[] = bar ? [...new Set(ser.flatMap((s) => s.points.map((q: any) => String(q.x))) as string[])] : [], ys = ser.flatMap((s) => s.points.flatMap((q: any) => [q.y + (q.error ?? 0), q.y - (q.error ?? 0)])), xs = bar ? [] : ser.flatMap((s) => s.points.map((q: any) => +q.x));
  // Bars always start at zero. Lines and points zoom in when every value is far from it, as with exam scores
  const min = Math.min(...ys), near = !bar && min > 0 && min > Math.max(...ys) * 0.6 && Math.max(...ys) > min, lo = near ? min : Math.min(0, min), hi = Math.max(0, ...ys) || 1, y1 = hi + (hi - lo) * 0.1, y0 = near || lo < 0 ? lo - (hi - lo) * (near ? 0.15 : 0.06) : 0, few = [...new Set(xs)].sort((a, b) => a - b), X0 = Math.min(...xs), X1 = Math.max(...xs), padX = (X1 - X0 || 1) * 0.04;
  const sy = (v: number) => H - B - ((v - y0) / (y1 - y0)) * (H - T - B), sx = (v: number) => L + ((v - X0 + padX) / (X1 - X0 + 2 * padX || 1)) * (W - L - R), band = (W - L - R) / Math.max(1, cats.length), bw = Math.min(46, (band * 0.72) / ser.length);
  const px = (s: number, q: any) => (bar ? L + band * (cats.indexOf(String(q.x)) + 0.5) + (s - (ser.length - 1) / 2) * (bw + 2) : sx(+q.x)), h = hv && ser[hv.s].points[hv.i];
  return <div className="plot fig" ref={box}><div className="legend">{ser.length > 1 && ser.map((s, i) => <span key={i}><Key n={i + 1} kind={p.kind} />{s.label}</span>)}<span className="grow" /><button type="button" className="chip" aria-pressed={tab} onClick={() => setTab(!tab)}><Table2 size={14} />Table</button></div>
    {tab ? <div className="table-wrap"><table className="data"><thead><tr><th>{p.x_label}</th>{ser.map((s, i) => <th key={i}>{ser.length > 1 ? s.label : p.y_label}</th>)}</tr></thead><tbody>{(bar ? cats : [...new Set(xs)].sort((a, b) => a - b)).map((c) => <tr key={c}><td>{c}</td>{ser.map((s, i) => { const q = s.points.find((z: any) => String(z.x) === String(c) || +z.x === +c); return <td key={i} className="num">{q ? `${nf(q.y)}${q.error ? ` ± ${nf(q.error)}` : ""}${q.mark ? ` ${q.mark}` : ""}` : "–"}</td>; })}</tr>)}</tbody></table></div> :
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${p.y_label} against ${p.x_label}`} onPointerLeave={() => setHv(null)}>
        {bar && ser.map((_, i) => i > 0 && <Pattern key={i} id={`${pat}${i}`} n={i + 1} />)}
        {ticks([y0, y1]).map((t) => <g key={t}><line x1={L} x2={W - R} y1={sy(t)} y2={sy(t)} className="grid" /><text x={L - 8} y={sy(t) + 4} textAnchor="end">{nf(t)}</text></g>)}
        {bar ? cats.map((c, i) => wrap(c, Math.max(9, Math.floor(band / 6.6))).slice(0, 2).map((l, k) => <text key={`${i}${k}`} x={L + band * (i + 0.5)} y={H - B + 16 + k * 13} textAnchor="middle">{l}</text>)) : (few.length <= 6 && few.every(Number.isInteger) && few.every((x, i) => !i || x - few[i - 1] === few[1] - few[0]) ? few : ticks([X0, X1], W < 420 ? 4 : 6)).map((t) => <text key={t} x={sx(t)} y={H - B + 18} textAnchor="middle">{nf(t)}</text>)}
        <line x1={L} x2={W - R} y1={sy(near ? y0 : 0)} y2={sy(near ? y0 : 0)} className="axis" /><text x={(L + W - R) / 2} y={H - 4} textAnchor="middle" className="lab">{p.x_label}</text><text transform={`translate(13 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" className="lab">{p.y_label}</text>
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

// ---------- 3D structures ----------
export const STRUCTURES: Record<string, { name: string; pdb: string; cat: string; look: string; color?: string }> = {
  hemoglobin: { name: "Deoxyhemoglobin", pdb: "2HHB", cat: "3B", look: "Four chains, each holding one heme. Oxygen at one heme shifts the others." }, myoglobin: { name: "Myoglobin", pdb: "1MBO", cat: "1A", look: "One chain and one heme, so no cooperativity.", color: "rainbow" },
  insulin: { name: "Insulin", pdb: "4INS", cat: "3A", look: "Two short chains joined by disulfide bonds, shown here as two molecules." }, antibody: { name: "IgG antibody", pdb: "1IGT", cat: "3B", look: "Two heavy and two light chains. The tips of the Y bind antigen." },
  chymotrypsin: { name: "Chymotrypsin", pdb: "4CHA", cat: "1A", look: "A serine protease made mostly of β strands.", color: "secondary" }, lysozyme: { name: "Lysozyme", pdb: "1LYZ", cat: "1A", look: "Helices and sheets in one small enzyme.", color: "secondary" },
  beta2_receptor: { name: "β2-adrenergic receptor", pdb: "2RH1", cat: "2A", look: "Seven helices cross the membrane, the mark of a GPCR. A fused lysozyme used to grow the crystal sits at one end.", color: "rainbow" }, potassium_channel: { name: "Potassium channel", pdb: "1BL8", cat: "2A", look: "Four chains form one pore. Potassium ions sit in the filter." },
  aquaporin: { name: "Aquaporin-1", pdb: "1J4N", cat: "2A", look: "Helices surround a channel that passes water but not ions.", color: "rainbow" }, collagen: { name: "Collagen-like peptide", pdb: "1CAG", cat: "1A", look: "Three chains wind together. Glycine fits at every third position." },
  dna: { name: "B-DNA", pdb: "1BNA", cat: "1B", look: "Two antiparallel strands. Compare the wide major groove with the narrow minor groove." }, nucleosome: { name: "Nucleosome", pdb: "1AOI", cat: "1B", look: "DNA wraps around eight histones." }, hiv_protease: { name: "HIV protease", pdb: "1HVR", cat: "2B", look: "Two matching chains hold an inhibitor between them." },
};
function Structure({ p }: any) {
  const box = useRef<HTMLDivElement>(null), v = useRef<any>(null), info = STRUCTURES[p.structure], [color, setColor] = useState(p.color ?? info?.color ?? "chain"), [st, setSt] = useState("loading"), [spin, setSpin] = useState(false);
  useEffect(() => { let live = true, ro: ResizeObserver | null = null; (async () => { try { const [m, r] = await Promise.all([import("3dmol/build/3Dmol.es6-min.js") as any, fetch(`/structures/${p.structure}.pdb`)]); if (!r.ok) throw 0; const pdb = await r.text(); if (!live || !box.current) return; const lib = m.createViewer ? m : m.default; v.current = lib.createViewer(box.current, { backgroundAlpha: 0, antialias: true }); v.current.addModel(pdb, "pdb"); v.current.zoomTo(); setSt("ok"); ro = new ResizeObserver(() => v.current?.resize()); ro.observe(box.current); } catch { live && setSt("bad"); } })(); return () => { live = false; ro?.disconnect(); v.current?.spin(false); v.current?.removeAllModels?.(); v.current = null; }; }, [p.structure]);
  useEffect(() => { const w = v.current; if (st !== "ok" || !w) return; const pal = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#8a7be0", "#5aa845", "#b0683a", "#4aa7b5", "#a9a9b3"], ch = [...new Set(w.getModel().selectedAtoms({}).map((a: any) => a.chain))] as string[];
    const f = color === "chain" ? { colorfunc: (a: any) => pal[ch.indexOf(a.chain) % pal.length] } : color === "secondary" ? { colorfunc: (a: any) => (a.ss === "h" ? "#e76624" : a.ss === "s" ? "#338ced" : "#a9a9b3") } : { color: "spectrum" };
    w.setStyle({}, { cartoon: { ...f, arrows: true } }); w.setStyle({ hetflag: true }, { stick: { radius: 0.22, colorscheme: "default" } }); w.setStyle({ hetflag: true, elem: ["K", "ZN", "MN"] }, { sphere: { radius: 1.1 } }); w.setStyle({ resn: ["SO4", "BNG", "12P", "CLR", "GLC", "ACY", "PO4", "MN"] }, {}); w.setStyle({ resn: "HYP" }, { cartoon: f }); if (p.structure === "dna" || p.structure === "collagen") w.addStyle({}, { stick: { radius: 0.12, ...f } }); w.addStyle({ resn: "CYS", atom: ["CB", "SG"] }, ["insulin", "lysozyme"].includes(p.structure) ? { stick: { radius: 0.25, color: "#d8b400" } } : {}); w.render(); }, [st, color]);
  useEffect(() => { v.current?.spin(spin ? "y" : false, 0.6); }, [spin, st]);
  if (!info) return <p className="err">Unknown structure.</p>;
  return <div className="mol"><div className="mol-box" ref={box}>{st === "loading" && <Loading />}{st === "bad" && <p className="dim">This structure could not be drawn on this computer.</p>}</div>
    <div className="tools"><Seg label="Color" value={color} set={setColor} opts={[["chain", "By chain"], ["secondary", "Helix and sheet"], ["rainbow", "Start to end"]]} /><button type="button" className="chip" aria-pressed={spin} onClick={() => setSpin(!spin)}>Spin</button><button type="button" className="chip" onClick={() => { v.current?.zoomTo(); v.current?.render(); }}>Reset view</button></div>
    {color === "secondary" && <div className="legend"><span><i className="c2" />Helix</span><span><i className="c1" />Sheet</span><span><i style={{ background: "#a9a9b3" }} />Loop</span></div>}<p className="cap">{p.focus || info.look} Drag to turn, scroll to zoom. <span>Structure: PDB {info.pdb}.</span></p></div>;
}
export const BLOCKS: Record<string, { title: string; cat: string; C: any; hidden?: boolean }> = { diagram: { title: "Diagram", cat: "", C: Diagram, hidden: true }, figure: { title: "Figure", cat: "", C: Figure, hidden: true }, steps: { title: "Worked problem", cat: "", C: Steps, hidden: true }, compare: { title: "Comparison", cat: "", C: Compare, hidden: true }, structure: { title: "3D structure", cat: "", C: Structure, hidden: true } };
