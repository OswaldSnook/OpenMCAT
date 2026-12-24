import { useMemo, useState, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import { useEffect } from "react";
import { Plot, nf, type Curve } from "./plot";
import { compile } from "./expr";
import { Say, Seg, Sliders, num, useVals, type Def } from "./kit";
import { MORE } from "./models2";
import { BLOCKS } from "./blocks";

function Enzyme({ p }: any) {
  const defs: Def[] = [{ k: "vmax", label: "Vmax", min: 20, max: 200, v: 100, unit: "µM/s" }, { k: "km", label: "Km", min: 0.5, max: 10, v: 2, unit: "mM" }, { k: "inhibitor_ratio", label: "[I]/Ki", min: 0, max: 5, v: 2 }];
  const [v, set] = useVals(defs, p), [inh, setInh] = useState(["competitive", "uncompetitive", "noncompetitive"].includes(p.inhibitor) ? p.inhibitor : "none"), [lb, setLb] = useState(p.view === "lineweaver");
  const a = 1 + v.inhibitor_ratio, km = inh === "competitive" ? v.km * a : inh === "uncompetitive" ? v.km / a : v.km, vm = inh === "none" || inh === "competitive" ? v.vmax : v.vmax / a, on = inh !== "none";
  const mm = (V: number, K: number) => (s: number) => (V * s) / (K + s), rec = (V: number, K: number) => (s: number) => (K / V) * s + 1 / V;
  const mk = lb ? rec : mm, curves: Curve[] = [{ f: mk(v.vmax, v.km), label: "No inhibitor", color: 1 }, ...(on ? [{ f: mk(vm, km), label: "With inhibitor", color: 2 }] : [])];
  const xm = -1.3 / Math.min(v.km, km);
  return <><div className="row wrap"><Seg value={inh} set={setInh} opts={[["none", "None"], ["competitive", "Competitive"], ["uncompetitive", "Uncompetitive"], ["noncompetitive", "Noncompetitive"]]} /><Seg value={lb ? "l" : "m"} set={(x) => setLb(x === "l")} opts={[["m", "Rate curve"], ["l", "Lineweaver–Burk"]]} /></div>
    {lb ? <Plot x={[Math.max(xm, -6), 2]} y={[0, Math.max(rec(v.vmax, v.km)(2), rec(vm, km)(2)) * 1.05]} xl="1/[S] (1/mM)" yl="1/v (s/µM)" curves={curves} lines={[{ x: 0 }]} />
      : <Plot x={[0, 30]} y={[0, 210]} xl="[S] (mM)" yl="Rate v (µM/s)" curves={curves} marks={[{ x: v.km, y: v.vmax / 2, label: "Km", color: 1, at: on && km < v.km ? "r" : "l" }, ...(on ? [{ x: km, y: vm / 2, label: "Km, apparent", color: 2 }] : [])]} lines={[{ y: v.vmax, label: "Vmax" }]} />}
    <Sliders defs={on ? defs : defs.slice(0, 2)} v={v} set={set} />
    <Say>{{ none: "At [S] = Km the enzyme runs at half of Vmax.", competitive: `Km appears ${nf(a)}× higher. Vmax is unchanged, because enough substrate outcompetes the inhibitor.`, uncompetitive: `Km and Vmax both fall ${nf(a)}×. The inhibitor binds only the enzyme–substrate complex, so the Lineweaver–Burk lines are parallel.`, noncompetitive: `Vmax falls ${nf(a)}×. Km is unchanged, because the inhibitor binds free enzyme and complex equally.` }[inh as "none"]}</Say></>;
}

function Titration({ p }: any) {
  const defs: Def[] = [{ k: "pka", label: "pKa", min: 2, max: 10, step: 0.05, v: 4.76 }, { k: "conc", label: "Concentration", min: 0.01, max: 1, step: 0.01, v: 0.1, unit: "M" }];
  const [v, set] = useVals(defs, p), [strong, setS] = useState(!!p.strong), C = v.conc;
  const ph = useMemo(() => (x: number) => { let lo = 0, hi = 14; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, h = 10 ** -m, ka = strong ? 1e6 : 10 ** -v.pka, V = 25 + x, q = (C * x) / V + h - 1e-14 / h - (((C * 25) / V) * ka) / (ka + h); q > 0 ? (lo = m) : (hi = m); } return (lo + hi) / 2; }, [v.pka, C, strong]);
  return <><Seg value={strong ? "s" : "w"} set={(x) => setS(x === "s")} opts={[["w", "Weak acid"], ["s", "Strong acid"]]} />
    <Plot x={[0, 50]} y={[0, 14]} xl="Strong base added (mL)" yl="pH" curves={[{ f: ph }]} marks={[...(strong ? [] : [{ x: 12.5, y: ph(12.5), label: "Half-equivalence: pH = pKa", at: "b" as const }]), { x: 25, y: ph(25), label: `Equivalence: pH ${ph(25).toFixed(1)}`, color: 3 }]} />
    <Sliders defs={strong ? defs.slice(1) : defs} v={v} set={set} />
    <Say>{strong ? "A strong acid has no buffer region, and equivalence is at pH 7." : "The curve is flattest around half-equivalence, within about 1 pH unit of the pKa. That is the buffer region."}</Say></>;
}

function Oxygen({ p }: any) {
  const defs: Def[] = [{ k: "ph", label: "Blood pH", min: 7, max: 7.8, step: 0.02, v: 7.4 }, { k: "pco2", label: "PCO₂", min: 20, max: 80, step: 1, v: 40, unit: "mmHg" }, { k: "temp", label: "Temperature", min: 32, max: 42, step: 0.5, v: 37, unit: "°C" }, { k: "bpg", label: "2,3-BPG", min: 1, max: 10, step: 0.5, v: 5, unit: "mM" }];
  const [v, set] = useVals(defs, p), p50 = 26.6 * 10 ** (0.48 * (7.4 - v.ph) + 0.024 * (v.temp - 37) + 0.06 * Math.log10(v.pco2 / 40)) * (1 + 0.03 * (v.bpg - 5)), f = (P: number) => (x: number) => (100 * x ** 2.7) / (P ** 2.7 + x ** 2.7), moved = Math.abs(p50 - 26.6) > 0.3;
  return <><Plot x={[0, 110]} y={[0, 105]} xl="PO₂ (mmHg)" yl="Hemoglobin saturation (%)" curves={[{ f: f(26.6), label: "Normal", color: 1, dash: moved ? 2 : 1 }, ...(moved ? [{ f: f(p50), label: "Your settings", color: 2, dash: 1 }] : [])]} marks={[{ x: p50, y: 50, label: `P50 = ${p50.toFixed(0)}`, color: moved ? 2 : 1 }]} lines={[{ x: 40, label: "Resting tissue" }, { x: 100, label: "" }]} />
    <Sliders defs={defs} v={v} set={set} /><Say>{!moved ? "Raise CO₂, temperature or 2,3-BPG, or lower pH, to shift the curve." : p50 > 26.6 ? `Right shift: affinity is lower. Tissue at 40 mmHg receives about ${(f(26.6)(40) - f(p50)(40)).toFixed(0)} percentage points more O₂.` : `Left shift: affinity is higher, so tissues receive less O₂.`} <small>Simplified model.</small></Say></>;
}

const AP: [number, number][] = [[0, -70], [0.9, -70], [1.4, -55], [1.75, 5], [2, 30], [2.35, 5], [2.9, -60], [3.4, -82], [4.3, -75], [5.2, -70], [6, -70]];
const ap = (t: number) => { let i = AP.findIndex((q) => q[0] > t); if (i < 1) i = i === 0 ? 1 : AP.length - 1; const m = (j: number) => { const a = AP[Math.max(0, j - 1)], b = AP[Math.min(AP.length - 1, j + 1)]; const s1 = j ? (AP[j][1] - a[1]) / (AP[j][0] - a[0]) : 0, s2 = j < AP.length - 1 ? (b[1] - AP[j][1]) / (b[0] - AP[j][0]) : 0; return s1 * s2 <= 0 ? 0 : (2 * s1 * s2) / (s1 + s2); }; const [x0, y0] = AP[i - 1], [x1, y1] = AP[i], h = x1 - x0, u = (t - x0) / h; return y0 * (1 + 2 * u) * (1 - u) ** 2 + h * m(i - 1) * u * (1 - u) ** 2 + y1 * u * u * (3 - 2 * u) + h * m(i) * u * u * (u - 1); };
function ActionPotential() {
  const [t, setT] = useState(0), [run, setRun] = useState(false);
  useEffect(() => { if (!run) return; let id = 0, last = performance.now(); const f = (n: number) => { setT((x) => { const y = x + (n - last) / 1400; if (y >= 6) { setRun(false); return 6; } return y; }); last = n; id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); }, [run]);
  const ph = t < 0.9 ? ["Rest", "closed", "closed", "K⁺ leak channels and the Na⁺/K⁺ pump hold the membrane near −70 mV."] : t < 1.4 ? ["Threshold", "starting to open", "closed", "A stimulus brings the membrane to about −55 mV."] : t < 2 ? ["Depolarization", "open", "closed", "Na⁺ rushes in, which opens still more Na⁺ channels."] : t < 2.9 ? ["Repolarization", "inactivated", "open", "Na⁺ channels inactivate and K⁺ leaves. No new impulse can start: the absolute refractory period."] : t < 4.3 ? ["Hyperpolarization", "closed, resetting", "closing slowly", "A stronger stimulus than usual is needed: the relative refractory period."] : ["Return to rest", "closed", "closed", "The membrane settles back to −70 mV."];
  return <><Plot x={[0, 6]} y={[-100, 50]} xl="Time (ms)" yl="Membrane potential (mV)" curves={[{ f: ap, label: "Membrane potential" }]} marks={[{ x: t, y: ap(t), label: `${ap(t).toFixed(0)} mV` }]} lines={[{ y: -55, label: "Threshold" }]} />
    <div className="row"><button type="button" className="btn" onClick={() => { if (t >= 6) setT(0); setRun(!run); }}>{run ? <Pause size={15} /> : <Play size={15} />}{run ? "Pause" : "Play"}</button><input type="range" aria-label="Time" min={0} max={6} step={0.02} value={t} onChange={(e) => { setRun(false); setT(+e.target.value); }} style={{ flex: 1 }} /></div>
    <dl className="facts"><div><dt>Phase</dt><dd>{ph[0]}</dd></div><div><dt>Na⁺ channels</dt><dd>{ph[1]}</dd></div><div><dt>K⁺ channels</dt><dd>{ph[2]}</dd></div></dl><Say>{ph[3]}</Say></>;
}

function Nernst({ p }: any) {
  const defs: Def[] = [{ k: "out_mM", label: "Outside", min: 0.1, max: 200, step: 0.1, v: 4, unit: "mM" }, { k: "in_mM", label: "Inside", min: 0.1, max: 200, step: 0.1, v: 140, unit: "mM" }];
  const [v, set] = useVals(defs, p), [z, setZ] = useState(num(p.z, 1) || 1), T = num(p.temp, 37, 0, 50) + 273.15, E = (o: number, i: number, q = z) => ((8.314 * T) / (q * 96485)) * Math.log(o / i) * 1000, e = E(v.out_mM, v.in_mM);
  return <><Seg value={String(z)} set={(x) => setZ(+x)} opts={[["1", "+1 (Na⁺, K⁺)"], ["2", "+2 (Ca²⁺)"], ["-1", "−1 (Cl⁻)"]]} />
    <Plot x={[0.1, 200]} y={[-160, 160]} xl="Outside concentration (mM)" yl="Equilibrium potential (mV)" curves={[{ f: (x) => E(x, v.in_mM) }]} marks={[{ x: v.out_mM, y: e, label: `${e.toFixed(0)} mV` }]} />
    <Sliders defs={defs} v={v} set={set} /><Say>{Math.abs(e) < 1 ? "Equal concentrations give no driving force, so the potential is 0." : `The inside must be ${e < 0 ? "negative" : "positive"} to balance this gradient. Typical values: K⁺ about −90 mV, Na⁺ about +60 mV.`}</Say></>;
}

function Lens({ p }: any) {
  const defs: Def[] = [{ k: "f", label: "Focal length", min: 4, max: 20, step: 0.5, v: 10, unit: "cm" }, { k: "do", label: "Object distance", min: 2, max: 45, step: 0.5, v: 25, unit: "cm" }];
  const [v, set] = useVals(defs, { ...p, f: p.f != null ? Math.abs(p.f) : undefined }), [type, setType] = useState(["converging", "diverging", "concave", "convex"].includes(p.type) ? p.type : "converging");
  const mirror = type === "concave" || type === "convex", f = type === "converging" || type === "concave" ? v.f : -v.f, d = v.do, inf = Math.abs(d - f) < 0.01, di = inf ? Infinity : 1 / (1 / f - 1 / d), m = -di / d, H = 6;
  const W = 620, h = 290, cx = mirror ? 400 : 310, k = 6.2, cy = h / 2, X = (u: number) => cx + u * k, Y = (u: number) => cy - u * 9, side = mirror ? -1 : 1, ix = side * di, iy = H * m, id = `cl-${type}`;
  const ray = (yl: number) => { // passes through object tip, meets the lens at height yl, then heads to or from the image
    const far = 70, s = inf ? -H / d : (iy - yl) / di, ex = side * far, ey = yl + s * far; return <g key={yl}><line x1={X(-d)} y1={Y(H)} x2={X(0)} y2={Y(yl)} className="ray" /><line x1={X(0)} y1={Y(yl)} x2={X(ex)} y2={Y(ey)} className="ray" />{di < 0 && <line x1={X(0)} y1={Y(yl)} x2={X(ix)} y2={Y(iy)} className="ray dash" />}</g>; };
  const through = inf || Math.abs(iy) > 40 ? null : iy;
  return <><Seg value={type} set={setType} opts={[["converging", "Converging lens"], ["diverging", "Diverging lens"], ["concave", "Concave mirror"], ["convex", "Convex mirror"]]} />
    <svg className="diagram" viewBox={`0 0 ${W} ${h}`} role="img" aria-label="Ray diagram"><clipPath id={id}><rect width={W} height={h} /></clipPath><g clipPath={`url(#${id})`}><line x1={0} x2={W} y1={cy} y2={cy} className="axis" />
      {mirror ? <path d={type === "concave" ? `M${cx - 16} 20 Q${cx + 16} ${cy} ${cx - 16} ${h - 20}` : `M${cx + 16} 20 Q${cx - 16} ${cy} ${cx + 16} ${h - 20}`} className="glass-line" /> : <path d={type === "converging" ? `M${cx} 20 Q${cx + 18} ${cy} ${cx} ${h - 20} Q${cx - 18} ${cy} ${cx} 20` : `M${cx - 12} 20 Q${cx} ${cy} ${cx - 12} ${h - 20} L${cx + 12} ${h - 20} Q${cx} ${cy} ${cx + 12} 20 Z`} className="glass" />}
      {(mirror ? [side * f] : [f, -f]).map((x) => <g key={x}><circle cx={X(x)} cy={cy} r={4} className="f3" /><text x={X(x)} y={cy + 18} textAnchor="middle">F</text></g>)}
      {[H, 0, ...(through == null ? [] : [through])].map(ray)}
      <line x1={X(-d)} x2={X(-d)} y1={cy} y2={Y(H)} className="arrow k1" /><path d={`M${X(-d) - 6} ${Y(H) + 9}L${X(-d)} ${Y(H) - 2}L${X(-d) + 6} ${Y(H) + 9}Z`} className="f1" /><text x={X(-d)} y={cy + 18} textAnchor="middle">Object</text>
      {!inf && Math.abs(iy) < 60 && <><line x1={X(ix)} x2={X(ix)} y1={cy} y2={Y(iy)} className={`arrow k2 ${di < 0 ? "dash" : ""}`} /><path d={`M${X(ix) - 6} ${Y(iy) + (iy > 0 ? 9 : -9)}L${X(ix)} ${Y(iy) - (iy > 0 ? 2 : -2)}L${X(ix) + 6} ${Y(iy) + (iy > 0 ? 9 : -9)}Z`} className="f2" /><text x={X(ix)} y={iy > 0 ? Y(iy) - 10 : Math.max(Y(iy) + 18, [f, -f].some((q) => Math.abs(X(ix) - X(q)) < 36) ? cy + 38 : 0)} textAnchor="middle">Image</text></>}</g></svg>
    <Sliders defs={defs} v={v} set={set} /><dl className="facts"><div><dt>Image distance</dt><dd>{inf ? "infinite" : `${nf(di)} cm`}</dd></div><div><dt>Magnification</dt><dd>{inf ? "–" : `${nf(m)}×`}</dd></div><div><dt>Image</dt><dd>{inf ? "none: rays leave parallel" : `${di > 0 ? "real, inverted" : "virtual, upright"}, ${Math.abs(Math.abs(m) - 1) < 0.02 ? "same size" : Math.abs(m) > 1 ? "larger" : "smaller"}`}</dd></div></dl></>;
}

function Energy({ p }: any) {
  const defs: Def[] = [{ k: "ea", label: "Activation energy", min: 20, max: 120, step: 1, v: 80, unit: "kJ/mol" }, { k: "dg", label: "ΔG", min: -80, max: 60, step: 1, v: -30, unit: "kJ/mol" }];
  const [v, set] = useVals(defs, p), [steps, setS] = useState(num(p.steps, 1) >= 2 ? "2" : "1"), [cat, setCat] = useState(!!p.catalyst), ea = Math.max(v.ea, v.dg + 8);
  const mk = (E: number) => (x: number) => { const pts: [number, number][] = steps === "2" ? [[0.1, 0], [0.33, E], [0.52, Math.max(E * 0.55, v.dg + 4)], [0.7, Math.max(E * 0.78, v.dg + 10, Math.max(E * 0.55, v.dg + 4) + 6)], [0.92, v.dg]] : [[0.12, 0], [0.5, E], [0.88, v.dg]]; if (x <= pts[0][0]) return 0; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const u = (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]); return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * (1 - Math.cos(Math.PI * u)) / 2; } return v.dg; };
  const low = Math.max(ea * 0.55, v.dg + 5);
  return <><div className="row wrap"><Seg value={steps} set={setS} opts={[["1", "One step"], ["2", "Two steps"]]} /><Seg value={cat ? "y" : "n"} set={(x) => setCat(x === "y")} opts={[["n", "No catalyst"], ["y", "Add catalyst"]]} /></div>
    <Plot x={[0, 1]} y={[-90, 130]} xl="Reaction progress (0 = reactants, 1 = products)" yl="Free energy (kJ/mol)" curves={[{ f: mk(ea), label: "Uncatalyzed", color: 1 }, ...(cat ? [{ f: mk(low), label: "Catalyzed", color: 3 }] : [])]} marks={[{ x: steps === "2" ? 0.33 : 0.5, y: ea, label: "Transition state", at: "r" }]} lines={[{ y: 0 }, { y: v.dg, label: "Products" }]} />
    <Sliders defs={defs} v={v} set={set} /><Say>{v.dg < 0 ? "Exergonic: spontaneous, though a high barrier can still make it slow." : "Endergonic: not spontaneous unless coupled to something else."} {cat && "The catalyst lowers the barrier. ΔG is the same."} {steps === "2" && "The dip is an intermediate. The step with the highest transition state limits the rate."}</Say></>;
}

function Poiseuille({ p }: any) {
  const defs: Def[] = [{ k: "radius", label: "Radius", min: 0.25, max: 2, step: 0.05, v: 1, unit: "× normal" }, { k: "length", label: "Length", min: 0.5, max: 2, step: 0.05, v: 1, unit: "× normal" }, { k: "viscosity", label: "Viscosity", min: 0.5, max: 2, step: 0.05, v: 1, unit: "× normal" }, { k: "dp", label: "Pressure difference", min: 0.5, max: 2, step: 0.05, v: 1, unit: "× normal" }];
  const [v, set] = useVals(defs, p), g = v.dp / (v.length * v.viscosity), q = g * v.radius ** 4;
  return <><Plot x={[0.25, 2]} y={[0, 16]} xl="Radius (× normal)" yl="Flow (× normal)" curves={[{ f: (r) => g * r ** 4 }]} marks={[{ x: v.radius, y: Math.min(q, 16), label: `${nf(q)}× flow`, at: "l" }]} /><Sliders defs={defs} v={v} set={set} /><Say>Flow follows radius to the fourth power. Halving the radius cuts flow to 1/16; halving the pressure difference only halves it.</Say></>;
}
function HalfLife({ p }: any) {
  const defs: Def[] = [{ k: "half_life", label: "Half-life", min: 1, max: 20, step: 0.5, v: 8, unit: "h" }, { k: "t", label: "Time passed", min: 0, max: 40, step: 0.5, v: 16, unit: "h" }], n0 = num(p.n0, 100, 1);
  const [v, set] = useVals(defs, p), f = (t: number) => n0 * 0.5 ** (t / v.half_life);
  return <><Plot x={[0, 40]} y={[0, n0 * 1.05]} xl="Time (h)" yl="Amount remaining" curves={[{ f }]} marks={[{ x: v.t, y: f(v.t), label: nf(f(v.t)) }]} lines={[1, 2, 3].filter((k) => k * v.half_life <= 40).map((k) => ({ x: k * v.half_life, label: `${k} t½` }))} /><Sliders defs={defs} v={v} set={set} /><Say>{nf(v.t / v.half_life)} half-lives have passed, so {nf((f(v.t) / n0) * 100)}% remains.</Say></>;
}
function Hardy({ p }: any) {
  const defs: Def[] = [{ k: "q", label: "Recessive allele frequency q", min: 0, max: 1, step: 0.01, v: 0.3 }], [v, set] = useVals(defs, p), q = v.q;
  return <><Plot x={[0, 1]} y={[0, 1]} xl="q" yl="Genotype frequency" curves={[{ f: (x) => (1 - x) ** 2, label: "AA (p²)", color: 1 }, { f: (x) => 2 * x * (1 - x), label: "Aa (2pq)", color: 2 }, { f: (x) => x * x, label: "aa (q²)", color: 3 }]} lines={[{ x: q }]} /><Sliders defs={defs} v={v} set={set} />
    <dl className="facts"><div><dt>AA</dt><dd>{((1 - q) ** 2 * 100).toFixed(0)}%</dd></div><div><dt>Aa (carriers)</dt><dd>{(2 * q * (1 - q) * 100).toFixed(0)}%</dd></div><div><dt>aa (affected)</dt><dd>{(q * q * 100).toFixed(0)}%</dd></div></dl></>;
}
function Projectile({ p }: any) {
  const defs: Def[] = [{ k: "speed", label: "Launch speed", min: 5, max: 40, step: 0.5, v: 20, unit: "m/s" }, { k: "angle", label: "Angle", min: 0, max: 90, step: 1, v: 45, unit: "°" }, { k: "height", label: "Launch height", min: 0, max: 50, step: 1, v: 0, unit: "m" }];
  const [v, set] = useVals(defs, p), th = (v.angle * Math.PI) / 180, vx = v.speed * Math.cos(th), vy = v.speed * Math.sin(th), T = (vy + Math.sqrt(vy * vy + 2 * 9.8 * v.height)) / 9.8, R = vx * T, top = v.height + (vy * vy) / 19.6, X = Math.max(10, Math.ceil((R * 1.1) / 10) * 10), up = vx < 0.01;
  return <><Plot x={[0, X]} y={[0, Math.max(5, Math.ceil((top * 1.2) / 5) * 5)]} xl="Distance (m)" yl="Height (m)" curves={up ? [] : [{ f: (x) => (x > R + 0.01 ? NaN : v.height + (vy * x) / vx - 4.9 * (x / vx) ** 2) }]} marks={[{ x: (vx * vy) / 9.8, y: top, label: `Peak ${nf(top)} m`, at: "t" }]} /><Sliders defs={defs} v={v} set={set} /><dl className="facts"><div><dt>Horizontal velocity</dt><dd>{nf(vx)} m/s, constant</dd></div><div><dt>Time in air</dt><dd>{nf(T)} s</dd></div><div><dt>Range</dt><dd>{nf(R)} m</dd></div></dl></>;
}
function Custom({ p }: any) {
  const defs: Def[] = (Array.isArray(p.sliders) ? p.sliders : []).slice(0, 5).map((s: any) => { const min = num(s.min, 0), max = Math.max(min + 1e-6, num(s.max, 10)); return { k: String(s.name), label: String(s.label ?? s.name), min, max, v: num(s.value, (min + max) / 2, min, max) }; });
  const [v, set] = useVals(defs, {});
  const cs = useMemo(() => { try { return { ok: (p.curves ?? []).slice(0, 5).map((c: any, i: number) => ({ g: compile(String(c.expr)), label: c.label && String(c.label), color: i + 1 })) }; } catch (e: any) { return { bad: e.message }; } }, [p]);
  if (!cs.ok?.length) return <p className="err">This plot could not be drawn. {cs.bad}</p>;
  const x: [number, number] = [num(p.x_min, 0), num(p.x_max, 10)]; if (x[1] <= x[0]) x[1] = x[0] + 1;
  const safe = (g: any) => (q: number) => { try { return g({ ...v, x: q }); } catch { return NaN; } };
  let lo = Infinity, hi = -Infinity; for (const c of cs.ok) for (let i = 0; i <= 60; i++) { const y = safe(c.g)(x[0] + ((x[1] - x[0]) * i) / 60); if (isFinite(y)) { lo = Math.min(lo, y); hi = Math.max(hi, y); } }
  if (!isFinite(lo)) { lo = 0; hi = 1; }
  const y: [number, number] = [num(p.y_min, Math.min(0, lo)), num(p.y_max, hi + (hi - lo) * 0.08)]; if (y[1] <= y[0]) y[1] = y[0] + 1;
  return <><Plot x={x} y={y} xl={String(p.x_label ?? "x")} yl={String(p.y_label ?? "y")} curves={cs.ok.map((c: any) => ({ f: safe(c.g), label: c.label, color: c.color }))} />{defs.length > 0 && <Sliders defs={defs} v={v} set={set} />}</>;
}

export const MODELS: Record<string, { title: string; cat: string; C: (x: { p: any }) => any }> = {
  enzyme_kinetics: { title: "Enzyme kinetics and inhibitors", cat: "1A", C: Enzyme }, hardy_weinberg: { title: "Hardy–Weinberg frequencies", cat: "1C", C: Hardy }, action_potential: { title: "Action potential", cat: "3A", C: ActionPotential }, nernst: { title: "Nernst potential", cat: "3A", C: Nernst },
  oxygen_dissociation: { title: "Oxygen–hemoglobin curve", cat: "3B", C: Oxygen }, projectile: { title: "Projectile motion", cat: "4A", C: Projectile }, poiseuille: { title: "Vessel radius and flow", cat: "4B", C: Poiseuille }, lens: { title: "Lenses and mirrors", cat: "4D", C: Lens },
  half_life: { title: "Radioactive decay", cat: "4E", C: HalfLife }, titration: { title: "Acid–base titration", cat: "5A", C: Titration }, energy_diagram: { title: "Reaction energy diagram", cat: "5E", C: Energy }, plot: { title: "Custom plot", cat: "", C: Custom }, ...MORE, ...BLOCKS,
};
export function Model({ name, params }: { name: string; params: any }) { const M = MODELS[name]; return M ? <div className="model"><M.C p={params ?? {}} /></div> : <p className="err">Unknown model.</p>; }
