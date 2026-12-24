// 3D structures: the ones that ship with the app, and any molecule or protein looked up by name
import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { Seg } from "./kit";
import { Btn, Loading } from "./ui";

export const STRUCTURES: Record<string, { name: string; pdb: string; cat: string; look: string; color?: string }> = {
  hemoglobin: { name: "Deoxyhemoglobin", pdb: "2HHB", cat: "3B", look: "Four chains, each holding one heme. Oxygen at one heme shifts the others." }, myoglobin: { name: "Myoglobin", pdb: "1MBO", cat: "1A", look: "One chain and one heme, so no cooperativity.", color: "rainbow" },
  insulin: { name: "Insulin", pdb: "4INS", cat: "3A", look: "Two short chains joined by disulfide bonds, shown here as two molecules." }, antibody: { name: "IgG antibody", pdb: "1IGT", cat: "3B", look: "Two heavy and two light chains. The tips of the Y bind antigen." },
  chymotrypsin: { name: "Chymotrypsin", pdb: "4CHA", cat: "1A", look: "A serine protease made mostly of β strands.", color: "secondary" }, lysozyme: { name: "Lysozyme", pdb: "1LYZ", cat: "1A", look: "Helices and sheets in one small enzyme.", color: "secondary" },
  beta2_receptor: { name: "β2-adrenergic receptor", pdb: "2RH1", cat: "2A", look: "Seven helices cross the membrane, the mark of a GPCR. A fused lysozyme used to grow the crystal sits at one end.", color: "rainbow" }, potassium_channel: { name: "Potassium channel", pdb: "1BL8", cat: "2A", look: "Four chains form one pore. Potassium ions sit in the filter." },
  aquaporin: { name: "Aquaporin-1", pdb: "1J4N", cat: "2A", look: "Helices surround a channel that passes water but not ions.", color: "rainbow" }, collagen: { name: "Collagen-like peptide", pdb: "1CAG", cat: "1A", look: "Three chains wind together. Glycine fits at every third position." },
  dna: { name: "B-DNA", pdb: "1BNA", cat: "1B", look: "Two antiparallel strands. Compare the wide major groove with the narrow minor groove." }, nucleosome: { name: "Nucleosome", pdb: "1AOI", cat: "1B", look: "DNA wraps around eight histones." }, hiv_protease: { name: "HIV protease", pdb: "1HVR", cat: "2B", look: "Two matching chains hold an inhibitor between them." },
};
type Shape = { ref: string; kind: "molecule" | "protein"; name: string; detail: string; formula?: string; source: string; url: string; format: string; part?: string };
type Got = { shape: Shape; data: string } | { choices: { ref: string; name: string; detail: string }[] };
const ELEMENTS: Record<string, [string, string]> = { C: ["Carbon", "#8c8c8c"], H: ["Hydrogen", "#d9d9d9"], N: ["Nitrogen", "#4f7bea"], O: ["Oxygen", "#e5483d"], S: ["Sulfur", "#d9b400"], P: ["Phosphorus", "#f08a24"], F: ["Fluorine", "#58c26a"], CL: ["Chlorine", "#2f9e57"], BR: ["Bromine", "#a5522d"], I: ["Iodine", "#8a4fd0"], FE: ["Iron", "#d2602b"], MG: ["Magnesium", "#2fa39a"], CO: ["Cobalt", "#e07fa0"], PT: ["Platinum", "#b9c0cc"], ZN: ["Zinc", "#7d80b0"] };
const tint = (e: string) => ELEMENTS[e.toUpperCase()]?.[1] ?? "#b48ad6", PAL = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#8a7be0", "#5aa845", "#b0683a", "#4aa7b5", "#a9a9b3"], IONS = ["K", "ZN", "MN", "MG", "CA", "NA", "FE", "CU", "CL", "NI", "CO"];
function paint(w: any, shape: Shape, look: { color: string; style: string; h: boolean }) {
  if (shape.kind === "molecule") {
    const c = { colorfunc: (a: any) => tint(a.elem) }, all = w.getModel().selectedAtoms({}), lone = all.length === 1;
    w.setStyle({}, look.style === "space" || lone ? { sphere: { scale: 1, ...c } } : look.style === "stick" ? { stick: { radius: 0.13, ...c } } : { stick: { radius: 0.12, ...c }, sphere: { scale: 0.27, ...c } });
    if (!look.h && all.some((a: any) => a.elem !== "H")) w.setStyle({ elem: "H" }, {}); return w.render();
  }
  const key = shape.ref.startsWith("app-") ? shape.ref.slice(4) : "", ch = [...new Set(w.getModel().selectedAtoms({}).map((a: any) => a.chain))] as string[], at = new Map(ch.map((c, i) => [c, PAL[i % PAL.length]]));
  const f = look.color === "chain" ? { colorfunc: (a: any) => at.get(a.chain) } : look.color === "secondary" ? { colorfunc: (a: any) => (a.ss === "h" ? "#e76624" : a.ss === "s" ? "#338ced" : "#a9a9b3") } : { color: "spectrum" };
  w.setStyle({}, { cartoon: { ...f, arrows: true } }); w.setStyle({ hetflag: true }, { stick: { radius: 0.22, colorscheme: "default" } }); w.setStyle({ hetflag: true, elem: key ? ["K", "ZN", "MN"] : IONS, ...(!key && { resn: IONS }) }, { sphere: { radius: 1.1 } }); w.setStyle({ resn: ["SO4", "BNG", "12P", "ACY", ...(key ? ["CLR", "GLC", "PO4", "MN"] : [])] }, {}); w.setStyle({ resn: ["HYP", "MSE"] }, { cartoon: f });
  if (key === "dna" || key === "collagen") w.addStyle({}, { stick: { radius: 0.12, ...f } }); if (key === "insulin" || key === "lysozyme") w.addStyle({ resn: "CYS", atom: ["CB", "SG"] }, { stick: { radius: 0.25, color: "#d8b400" } });
  w.render();
}
// The library only fits the height, so a wide molecule in a narrow box ran off both sides
function fit(w: any, box: HTMLElement | null, small?: boolean) { if (!w || !box?.clientHeight) return; w.resize(); w.zoomTo(); w.zoom(Math.min(1, box.clientWidth / box.clientHeight) * (small ? 0.85 : 0.95)); w.render(); }
// Opens on the broad side, so DNA shows its helix and not its end
function face(w: any) {
  const at = w.getModel().selectedAtoms({}), dim = (k: "x" | "y" | "z") => { const m = at.reduce((s: number, a: any) => s + a[k], 0) / at.length; return at.reduce((s: number, a: any) => s + (a[k] - m) ** 2, 0); }, [x, y, z] = [dim("x"), dim("y"), dim("z")];
  w.setView([0, 0, 0, 0, 0, 0, 0, 1]); if (x < y && x < z) w.rotate(90, "y"); else if (y < z) w.rotate(90, "x");
}
export function Structure({ p }: any) {
  const box = useRef<HTMLDivElement>(null), v = useRef<any>(null), [ref, setRef] = useState<string | null>(null), [kind, setKind] = useState<string | undefined>(p.kind), [again, setAgain] = useState(0), [got, setGot] = useState<Got | null>(null), [st, setSt] = useState("loading"), [err, setErr] = useState("");
  const [color, setColor] = useState<string | null>(null), [style, setStyle] = useState("ball"), [h, setH] = useState(true), [spin, setSpin] = useState(false), id = ref ?? p.ref ?? (STRUCTURES[p.structure] ? `app-${p.structure}` : null), q = JSON.stringify(id ? { ref: id } : { name: p.name, smiles: p.smiles, pdb_id: p.pdb_id, kind });
  useEffect(() => { setRef(null); setKind(p.kind); }, [p.ref, p.structure, p.name, p.smiles, p.pdb_id, p.kind]);
  useEffect(() => { let live = true; setGot(null); setErr(""); setSt("loading"); setColor(null); setSpin(false); api(`/structure?${new URLSearchParams(Object.entries(JSON.parse(q)).filter(([, x]) => x) as any)}`).then((r: Got) => live && setGot(r)).catch((e: any) => { if (live) { setErr(e.message); setSt("bad"); } }); return () => { live = false; }; }, [q, again]);
  const shape = got && "shape" in got ? got.shape : null, info = shape?.ref.startsWith("app-") ? STRUCTURES[shape.ref.slice(4)] : null, small = shape?.kind === "molecule", tone = color ?? p.color ?? info?.color ?? "chain";
  useEffect(() => {
    if (!got || !("shape" in got)) return; let live = true, ro: ResizeObserver | null = null;
    (async () => { try { const m: any = await import("3dmol/build/3Dmol.es6-min.js" as any); if (!live || !box.current) return; const lib = m.createViewer ? m : m.default, w = (v.current = lib.createViewer(box.current, { backgroundAlpha: 0, antialias: true })); w.addModel(got.data, got.shape.format, { keepH: true }); if (!w.getModel().selectedAtoms({}).length) throw 0; face(w); setSt("ok"); ro = new ResizeObserver(() => fit(v.current, box.current, got.shape.kind === "molecule")); ro.observe(box.current); } catch { if (live) { setErr("This structure could not be drawn on this computer."); setSt("bad"); } } })();
    return () => { live = false; ro?.disconnect(); v.current?.spin(false); v.current?.removeAllModels?.(); v.current = null; box.current?.querySelectorAll("canvas").forEach((c) => c.remove()); };
  }, [got]);
  useEffect(() => { if (st === "ok" && v.current && shape) paint(v.current, shape, { color: tone, style, h }); }, [st, tone, style, h]);
  useEffect(() => { v.current?.spin(spin ? "y" : false, 0.6); }, [spin, st]);
  if (got && "choices" in got) return <div className="mol"><p>Which one do you mean?</p><ul className="which">{got.choices.map((c) => <li key={c.ref}><button type="button" onClick={() => setRef(c.ref)}><span>{c.name}</span><em>{c.detail}</em></button></li>)}</ul></div>;
  const seen = small && st === "ok" && v.current ? ([...new Set(v.current.getModel().selectedAtoms({}).map((a: any) => a.elem))] as string[]).filter((e) => h || e !== "H") : [];
  return <div className="mol">{st === "bad" ? <div className="mol-box"><div className="mol-no"><p className="dim">{err}</p><Btn onClick={() => setAgain(again + 1)}>Try again</Btn></div></div> : <div className="mol-box" key={shape?.ref ?? "wait"} ref={box}>{st === "loading" && <Loading />}</div>}
    {shape && st === "ok" && <><div className="tools">{small ? <><Seg label="Style" value={style} set={setStyle} opts={[["ball", "Ball and stick"], ["space", "Space-filling"], ["stick", "Sticks"]]} /><button type="button" className="chip" aria-pressed={h} onClick={() => setH(!h)}>Hydrogens</button></> : <Seg label="Color" value={tone} set={setColor} opts={[["chain", "By chain"], ["secondary", "Helix and sheet"], ["rainbow", "Start to end"]]} />}<button type="button" className="chip" aria-pressed={spin} onClick={() => setSpin(!spin)}>Spin</button><button type="button" className="chip" onClick={() => { setSpin(false); face(v.current); fit(v.current, box.current, small); }}>Reset view</button></div>
      {small ? <div className="legend">{seen.map((e) => <span key={e}><i style={{ background: tint(e) }} />{ELEMENTS[e.toUpperCase()]?.[0] ?? e}</span>)}</div> : tone === "secondary" && <div className="legend"><span><i className="c2" />Helix</span><span><i className="c1" />Sheet</span><span><i style={{ background: "#a9a9b3" }} />Loop</span></div>}
      <p className="cap">{!info && <><b>{shape.name}</b>{shape.formula && <> ({shape.formula.split(/(\d+)/).map((x, i) => (i % 2 ? <sub key={i}>{x}</sub> : x))})</>}. </>}{p.focus || info?.look} {!info && shape.detail} Drag to turn, scroll to zoom. {info ? <span>Structure: PDB {info.pdb}.</span> : <a href={shape.url} target="_blank" rel="noreferrer noopener">{shape.source}</a>}</p>
      {small && p.name && !id && <button type="button" className="chip" onClick={() => setKind("protein")}>Search proteins instead</button>}</>}</div>;
}
