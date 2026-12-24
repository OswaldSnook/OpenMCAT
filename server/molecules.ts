// Real 3D structures of any molecule or protein: computed shapes from PubChem, measured ones from the Protein Data Bank.
// Only the name, formula string or ID being looked up is sent. What comes back is kept, so it opens offline the next time.
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { DATA, ROOT } from "./db.ts";

export type Shape = { ref: string; kind: "molecule" | "protein"; name: string; detail: string; formula?: string; source: string; url: string; format: "sdf" | "cif" | "pdb"; part?: "backbone" };
export type Choice = { ref: string; name: string; detail: string };
export type Ask = { name?: string; smiles?: string; pdb_id?: string; ref?: string; kind?: string };
const DIR = join(DATA, "structures"), REF = /^(cid-\d{1,10}|lig-[A-Z0-9]{1,5}|pdb-[0-9][A-Z0-9]{3}|app-[a-z0-9_]{1,40})$/, PUG = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound", MB = 1048576;
const fail = (m: string, status = 400) => { throw Object.assign(new Error(m), { status }); };
const line = (s: any, n = 160) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);

// Every entry was checked against its title in the Protein Data Bank. Names not listed here go to its search, and the student or tutor picks.
const APP: [string, string, string][] = [["hemoglobin", "Deoxyhemoglobin", "hemoglobin|haemoglobin|hb"], ["myoglobin", "Myoglobin", ""], ["insulin", "Insulin", ""], ["antibody", "IgG antibody", "antibody|igg|immunoglobulin|immunoglobulin g"], ["chymotrypsin", "Chymotrypsin", ""], ["lysozyme", "Lysozyme", ""], ["beta2_receptor", "β2-adrenergic receptor", "beta 2 adrenergic receptor|beta2 receptor|gpcr"], ["potassium_channel", "Potassium channel", "kcsa"], ["aquaporin", "Aquaporin-1", "aquaporin"], ["collagen", "Collagen-like peptide", "collagen"], ["dna", "B-DNA", "dna|double helix"], ["nucleosome", "Nucleosome", "histone|histones"], ["hiv_protease", "HIV protease", ""]];
const KNOWN = `1HHO Oxyhemoglobin;2ZXE Sodium-potassium pump|na k atpase|na+/k+-atpase|sodium potassium atpase;5ARA ATP synthase;4V9D Bacterial ribosome|ribosome|70s ribosome;4UG0 Human ribosome|80s ribosome|eukaryotic ribosome;1TUP p53 on DNA|p53;1ACJ Acetylcholinesterase|ache;6CM4 Dopamine D2 receptor|d2 receptor|dopamine receptor;4M48 Dopamine transporter|dat;5I6X Serotonin transporter|sert;6X3X GABA-A receptor|gaba receptor;2BG9 Nicotinic acetylcholine receptor|nicotinic receptor|acetylcholine receptor;4PE5 NMDA receptor;5C1M Mu opioid receptor|opioid receptor;1F88 Rhodopsin;6J8J Voltage-gated sodium channel|sodium channel;2R9R Voltage-gated potassium channel;1SU4 Calcium pump (SERCA)|serca|calcium pump|calcium atpase;4PYP GLUT1 glucose transporter|glut1|glucose transporter;5UAK CFTR;6PXV Insulin receptor;3NJP EGF receptor|egfr;1HKG Hexokinase;4PFK Phosphofructokinase|pfk|pfk1;1A49 Pyruvate kinase;1W85 Pyruvate dehydrogenase|pdh;1CTS Citrate synthase;1I10 Lactate dehydrogenase|ldh;1HRC Cytochrome c;1OCC Cytochrome c oxidase|complex iv;5XTD Complex I|nadh dehydrogenase;1BGY Cytochrome bc1 complex|complex iii;1TIM Triosephosphate isomerase|triose phosphate isomerase;1I6H RNA polymerase II|rna polymerase;1TAU DNA polymerase|taq polymerase;3HVT Reverse transcriptase;4TNA Transfer RNA|trna;1EFA Lac repressor;4OO8 CRISPR Cas9|cas9|crispr;1FNT Proteasome;1ATN Actin;1B7T Myosin;3KIN Kinesin;1TUB Tubulin|microtubule;3TNU Keratin;1CA2 Carbonic anhydrase;5PEP Pepsin;2PTN Trypsin;3CPA Carboxypeptidase A|carboxypeptidase;1SMD Amylase|salivary amylase;1PPB Thrombin;3GHG Fibrinogen;1AO6 Albumin|serum albumin;1EMA Green fluorescent protein|gfp;1HSA MHC class I|mhc i|mhc 1;1DLH MHC class II|mhc ii|mhc 2;2CKB T cell receptor|tcr;1ERE Estrogen receptor;1M2Z Glucocorticoid receptor;5F19 COX-2|cyclooxygenase 2|cyclooxygenase;1HWK HMG-CoA reductase;6GPB Glycogen phosphorylase;1CJU Adenylyl cyclase|adenylate cyclase;3SN6 G protein with its receptor|g protein;1ATP Protein kinase A|pka;3CLN Calmodulin;5P21 Ras;1C3W Bacteriorhodopsin;2ZW3 Gap junction|connexin;1SFC SNARE complex|snare;3WU2 Photosystem II;6VXX Coronavirus spike|spike protein;2BEG Amyloid beta fibril|amyloid|amyloid beta;1FHA Ferritin;8CAT Catalase;2SOD Superoxide dismutase|sod;3HHR Growth hormone with its receptor|growth hormone;1AX8 Leptin;1GCN Glucagon;1U6B Self-splicing ribozyme|ribozyme`
  .split(";").map((x) => { const [head, ...also] = x.split("|"); return { id: head!.slice(0, 4), name: head!.slice(5), also }; });
const LIG: [string, string, string][] = [["HEM", "Heme", "heme b|haem"], ["CNC", "Vitamin B12", "cyanocobalamin|cobalamin|b12"], ["CLA", "Chlorophyll a", "chlorophyll"], ["PC1", "Phosphatidylcholine", "phospholipid|lecithin"], ["TGL", "Triglyceride (tristearin)", "triglyceride|triacylglycerol|tristearin|triacylglyceride"], ["16C", "Ceramide", ""], ["U10", "Ubiquinone (coenzyme Q10)", "ubiquinone|coenzyme q|coenzyme q10|coq10|coq"]];
// Names for a whole group, or for a long chain, show one typical member and say so
const TYPICAL: Record<string, [string, string]> = { vitamind: ["cholecalciferol", "Vitamin D3"], prostaglandin: ["prostaglandin E2", "Prostaglandin E2"], bileacid: ["cholic acid", "Cholic acid, a bile acid"], bilesalt: ["cholic acid", "Cholic acid, a bile acid"], cellulose: ["cellotetraose", "Cellulose (four glucose units)"], starch: ["maltotetraose", "Starch (four glucose units)"], amylose: ["maltotetraose", "Amylose (four glucose units)"], glycogen: ["glycogen", "Glycogen (four glucose units)"] };
// Metals held by covalent bonds are part of the molecule, so a shape without them is the wrong molecule
const metals = (f = "") => (f.match(/[A-Z][a-z]?/g) ?? []).filter((e) => /^(Sc|Ti|V|Cr|Mn|Fe|Co|Ni|Cu|Zn|Y|Zr|Nb|Mo|Tc|Ru|Rh|Pd|Ag|Cd|Hf|Ta|W|Re|Os|Ir|Pt|Au|Hg|Gd|Sn|Pb)$/.test(e)).sort().join();
export const plain = (s: string) => s.toLowerCase().replace(/α/g, "alpha").replace(/β/g, "beta").replace(/γ/g, "gamma").replace(/μ/g, "mu").replace(/^the /, "").replace(/ (protein|enzyme|molecule)$/, "").replace(/[^a-z0-9]/g, "");
const BY_NAME = new Map<string, string>([...KNOWN.flatMap((k) => [k.name, ...k.also].map((n) => [plain(n), `pdb-${k.id}`] as [string, string])), ...APP.flatMap(([key, name, also]) => [key, name, ...also.split("|")].filter(Boolean).map((n) => [plain(n), `app-${key}`] as [string, string]))]);
LIG.forEach(([id, name, also]) => [name, ...also.split("|")].filter(Boolean).forEach((n) => BY_NAME.set(plain(n), `lig-${id}`)));
const NAMES = new Map(KNOWN.map((k) => [`pdb-${k.id}`, k.name]));

// PubChem asks for at most 5 requests a second
const pause = () => Number(process.env.OPENMCAT_WAIT ?? 1200); let next = 0; const turn = async () => { const t = Math.max(Date.now(), next); next = t + Math.min(220, pause()); if (t > Date.now()) await Bun.sleep(t - Date.now()); };
async function get(url: string, who: string, init: RequestInit = {}, most = 12 * MB): Promise<string | null> {
  let r!: Response; const off = () => fail(`Could not reach ${who}. Check your internet connection and try again.`, 502);
  for (let go = 0; go < 3; go++) {
    if (who === PC) await turn();
    try { r = await fetch(url, { ...init, signal: AbortSignal.timeout(45000) }); } catch { return off(); }
    if (![429, 503].includes(r.status) || go === 2) break; await Bun.sleep(pause() * (go + 1));
  }
  if ([204, 400, 404, 501].includes(r.status)) return null; // No such thing there
  if (!r.ok) return fail(`${who} is busy right now. Try again in a minute.`, 502);
  const bits: Uint8Array[] = []; let n = 0;
  try { for await (const b of r.body as any) { n += b.length; if (n > most) fail("This structure is too large to show here. Try one part of it.", 413); bits.push(b); } } catch (e: any) { if (e.status) throw e; off(); }
  return Buffer.concat(bits).toString("utf8");
}
const PC = "PubChem", PDB = "the Protein Data Bank", form = (k: string, v: string): RequestInit => ({ method: "POST", body: new URLSearchParams({ [k]: v }) }), post = (b: any): RequestInit => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
const json = (s: string | null) => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

// The first molecule in an SDF file, if it really has atoms with positions
export function firstMol(sdf: string | null) {
  const s = sdf?.split("$$$$")[0]?.replace(/\r/g, ""), rows = s?.split("\n") ?? [], n = Number(rows[3]?.slice(0, 3)); if (!s || !/V2000/.test(rows[3] ?? "") || !s.includes("\nM  END") || !(n > 0)) return null;
  const at = rows.slice(4, 4 + n).map((r) => [r.slice(0, 10), r.slice(10, 20), r.slice(20, 30)].map(Number)); if (at.length < n || at.flat().some((v) => !isFinite(v)) || (n > 1 && at.every((a) => a.every((v) => !v)))) return null;
  return { cid: Number(rows[0]), text: s.slice(0, s.indexOf("M  END") + 6) + "\n" };
}
const JUNK = new Set("HOH DOD WAT GOL EDO SO4 ACT ACY PEG PG4 PGE 1PE P6G 12P DMS MPD BNG BOG LMT TRS MES EPE FMT IPA IOD".split(" ")), /* what the viewer needs to draw protein ribbons, and RNA and DNA with their bases */ SPINE = new Set("N CA C O P OP2 O5' C5' C4' C3' O3' N1 N3".split(" "));
const COLS = "group_PDB id type_symbol label_atom_id label_alt_id label_comp_id label_asym_id label_seq_id pdbx_PDB_ins_code Cartn_x Cartn_y Cartn_z auth_seq_id auth_comp_id auth_asym_id auth_atom_id".split(" ");
// Keeps one copy of each atom and leaves out water and crystal-growing chemicals. Very large structures keep their backbone, so they still turn smoothly.
export function slim(cif: string, most = 45000): { text: string; part?: "backbone" } {
  const all = cif.split("\n"); let i = all.findIndex((l) => l.startsWith("_atom_site.")); if (i < 0) fail("This structure has no atoms to show.");
  const cols: string[] = []; while (all[i]?.startsWith("_atom_site.")) cols.push(all[i++]!.trim().slice(11));
  const at = (k: string) => cols.indexOf(k), [cG, cE, cN, cA, cR, cC, cS, cM] = ["group_PDB", "type_symbol", "label_atom_id", "label_alt_id", "label_comp_id", "auth_asym_id", "auth_seq_id", "pdbx_PDB_model_num"].map(at) as number[], pick = COLS.map(at); if (pick.some((x) => x < 0)) fail("This structure could not be read.");
  let rows: string[][] = [], model: string | undefined; const alt = new Map<string, string>();
  for (; i < all.length; i++) {
    const l = all[i]!; if (l[0] !== "A" && l[0] !== "H") break; const f = l.trim().split(/\s+/); if (f.length !== cols.length) continue;
    model ??= f[cM!]; if (f[cM!] !== model || JUNK.has(f[cR!]!) || f[cE!] === "H" || f[cE!] === "D") continue;
    if (f[cA!] !== "." && f[cA!] !== "?") { const k = `${f[cC!]}/${f[cS!]}`, a = alt.get(k) ?? f[cA!]!; alt.set(k, a); if (a !== f[cA!]) continue; f[cA!] = "."; }
    rows.push(f);
  }
  if (!rows.length) fail("This structure has no atoms to show.");
  const big = rows.length > most; if (big) rows = rows.filter((f) => f[cG!] === "HETATM" || SPINE.has(f[cN!]!.replace(/"/g, "")));
  if (rows.length > most * 4) fail("This structure is too large to show here. Try one part of it.", 413);
  return { text: ["data_s", "loop_", ...COLS.map((c) => `_atom_site.${c}`), ...rows.map((f) => pick.map((c) => f[c]).join(" ")), "#", ""].join("\n"), ...(big && { part: "backbone" as const }) };
}

const file = (ref: string, ext: string) => join(DIR, `${ref}.${ext}`);
async function keep(s: Shape, text: string) {
  mkdirSync(DIR, { recursive: true }); await Bun.write(file(s.ref, s.format), text); await Bun.write(file(s.ref, "json"), JSON.stringify(s));
  const old = readdirSync(DIR).filter((f) => f.endsWith(".json")).map((f) => [f.slice(0, -5), statSync(join(DIR, f)).mtimeMs] as const).sort((a, b) => b[1] - a[1]).slice(300); // They can always be fetched again
  for (const [r] of old) for (const e of ["json", "sdf", "cif"]) rmSync(file(r, e), { force: true });
  return s;
}
async function kept(ref: string): Promise<Shape | null> { const s = existsSync(file(ref, "json")) ? json(await Bun.file(file(ref, "json")).text()) : null; return s?.ref === ref && existsSync(file(ref, s.format)) ? s : null; }

type Found = Shape | { none: true; heavy: number } | null;
async function molecule(q: RequestInit, by: "name" | "smiles" | "cid", asked = ""): Promise<Found> {
  const shape = (how: string, body: RequestInit) => get(`${PUG}/${how}/SDF?record_type=3d`, PC, body).then(firstMol), facts = async (how: string, body: RequestInit) => json(await get(`${PUG}/${how}/property/Title,MolecularFormula,IUPACName,InChIKey,HeavyAtomCount/JSON`, PC, body))?.PropertyTable?.Properties?.[0];
  let mol = await shape(by, q), info = await (mol ? facts("cid", form("cid", String(mol.cid))) : facts(by, q)); if (!info?.CID) return null;
  if (!mol) { // Many drugs are sold as salts. The drug itself has a shape even when its salt does not.
    const up = json(await get(`${PUG}/cid/cids/JSON?cids_type=parent`, PC, form("cid", String(info.CID))))?.IdentifierList?.CID?.[0];
    if (up && up !== info.CID && (mol = await shape("cid", form("cid", String(up))))) { const own = await facts("cid", form("cid", String(mol.cid))); if (own && metals(own.MolecularFormula) === metals(info.MolecularFormula)) info = own; else mol = null; }
  }
  const title = line(info.Title, 100), name = (title && !(asked && title.includes(";")) ? title : line(asked, 100)) || line(info.IUPACName, 100) || `Compound ${info.CID}`, formula = line(info.MolecularFormula, 60);
  if (mol) return keep({ ref: `cid-${mol.cid}`, kind: "molecule", name, formula, detail: "A computed shape. Single bonds turn freely, so the real molecule moves between many shapes like this one.", source: `PubChem ${mol.cid}`, url: `https://pubchem.ncbi.nlm.nih.gov/compound/${mol.cid}`, format: "sdf" }, mol.text);
  // Too big or too flexible for PubChem's 3D set, such as Taxol. The Protein Data Bank has many of these.
  const id = /^[A-Z]{14}-[A-Z]{10}-[A-Z]$/.test(info.InChIKey ?? "") && json(await get("https://search.rcsb.org/rcsbsearch/v2/query", PDB, post({ query: { type: "terminal", service: "text_chem", parameters: { attribute: "rcsb_chem_comp_descriptor.InChIKey", operator: "exact_match", value: info.InChIKey } }, return_type: "mol_definition" })))?.result_set?.[0]?.identifier;
  return (id && REF.test(`lig-${id}`) && (await ligand(id, name, formula))) || { none: true, heavy: metals(info.MolecularFormula) ? 0 : Number(info.HeavyAtomCount) || 0 };
}
async function ligand(id: string, name = id, formula?: string): Promise<Shape | null> {
  const mol = firstMol(await get(`https://files.rcsb.org/ligands/download/${id}_ideal.sdf`, PDB)) ?? firstMol(await get(`https://files.rcsb.org/ligands/download/${id}_model.sdf`, PDB));
  return mol && keep({ ref: `lig-${id}`, kind: "molecule", name, ...(formula && { formula }), detail: "One of the shapes this molecule can take.", source: `PDB ligand ${id}`, url: `https://www.rcsb.org/ligand/${id}`, format: "sdf" }, mol.text);
}
const HOW: Record<string, string> = { "X-ray": "X-ray crystallography", EM: "cryo-electron microscopy", NMR: "NMR", Neutron: "neutron diffraction", "Integrative": "several methods together" };
async function entries(ids: string[]): Promise<any[]> {
  const q = "query($i:[String!]!){entries(entry_ids:$i){rcsb_id struct{title} rcsb_entry_info{experimental_method resolution_combined} polymer_entities{rcsb_entity_source_organism{ncbi_scientific_name}}}}";
  return (json(await get("https://data.rcsb.org/graphql", PDB, post({ query: q, variables: { i: ids } })))?.data?.entries ?? []).filter(Boolean);
}
const about = (e: any) => { const m = e.rcsb_entry_info ?? {}, res = m.resolution_combined?.[0], who = [...new Set((e.polymer_entities ?? []).flatMap((p: any) => (p.rcsb_entity_source_organism ?? []).map((o: any) => o.ncbi_scientific_name)).filter(Boolean))].slice(0, 2).join(", "); return { how: `Measured by ${HOW[m.experimental_method] ?? line(m.experimental_method, 40) ?? "experiment"}${res ? ` at ${+res.toFixed(1)} Å` : ""}`, who: line(who, 80) }; };
async function protein(id: string): Promise<Shape | null> {
  const [e, whole] = await Promise.all([entries([id]), get(`https://files.rcsb.org/download/${id}-assembly1.cif`, PDB, {}, 60 * MB)]); if (!e[0]) return null; // assembly1 is the working form, e.g. all four chains of a channel
  const cif = whole ?? (await get(`https://files.rcsb.org/download/${id}.cif`, PDB, {}, 60 * MB)); if (!cif) return null;
  const { text, part } = slim(cif), a = about(e[0]);
  return keep({ ref: `pdb-${id}`, kind: "protein", name: NAMES.get(`pdb-${id}`) ?? line(e[0].struct?.title, 140), detail: `${a.how}${a.who ? `, from ${a.who}` : ""}.${part ? " It is very large, so side chains are left out." : ""}`, source: `PDB ${id}`, url: `https://www.rcsb.org/structure/${id}`, format: "cif", ...(part && { part }) }, text);
}
async function search(q: string): Promise<Choice[]> {
  const run = async (parameters: any, service: string) => (json(await get("https://search.rcsb.org/rcsbsearch/v2/query", PDB, post({ query: { type: "terminal", service, parameters }, return_type: "entry", request_options: { paginate: { start: 0, rows: 6 } } })))?.result_set ?? []).map((x: any) => String(x.identifier));
  let ids = await run({ attribute: "rcsb_polymer_entity.pdbx_description", operator: "contains_phrase", value: q }, "text"); if (!ids.length) ids = await run({ value: q }, "full_text");
  ids = ids.filter((x: string) => REF.test(`pdb-${x}`)); if (!ids.length) return [];
  const by = new Map((await entries(ids)).map((e) => [e.rcsb_id, e])); return ids.filter((x: string) => by.has(x)).map((x: string) => { const e = by.get(x), a = about(e); return { ref: `pdb-${x}`, name: line(e.struct?.title, 140), detail: [`PDB ${x}`, a.who, a.how.replace("Measured by ", "")].filter(Boolean).join(" · ") }; });
}
async function load(ref: string): Promise<Found> {
  const [t, id] = [ref.slice(0, 3), ref.slice(4)];
  if (t === "app") { const a = APP.find((x) => x[0] === id); return a ? { ref, kind: "protein", name: a[1], detail: "", source: "", url: "", format: "pdb" } : null; }
  return (await kept(ref)) ?? (t === "cid" ? molecule(form("cid", id), "cid") : t === "lig" ? ligand(id, LIG.find((l) => l[0] === id)?.[1]) : protein(id));
}
async function look(a: Ask): Promise<{ shape: Shape } | { choices: Choice[] }> {
  const yes = (s: Found) => (s && "ref" in s ? { shape: s } : null), name = line(a.name, 200);
  if (a.ref) return (REF.test(a.ref) && yes(await load(a.ref))) || fail("That structure was not found.", 404);
  const id = line(a.pdb_id, 20).toUpperCase().replace(/^PDB[\s:-]*/, "");
  if (id) return (REF.test(`pdb-${id}`) && yes(await load(`pdb-${id}`))) || fail(`The Protein Data Bank has no entry ${id}.`, 404);
  if (a.smiles) {
    const s = String(a.smiles).trim(); if (s.length > 1000 || !/^[A-Za-z0-9@+\-[\]()=#$:/\\.%*]+$/.test(s)) fail("That is not a molecule this can read.");
    return yes(await molecule(form("smiles", s), "smiles")) ?? fail("There is no known 3D shape for this molecule. Salts, single ions and made-up molecules do not have one.", 404);
  }
  if (!name) fail("Name a molecule or protein."); const known = BY_NAME.get(plain(name));
  if (known && (a.kind !== "molecule" || known.startsWith("lig-"))) return yes(await load(known)) ?? fail("That structure was not found.", 404);
  if (a.kind !== "protein") { if (/^(?=.*[A-Za-z])[1-9][A-Za-z0-9]{3}$/.test(name) && /\d.*[A-Za-z]/.test(name)) { const p = yes(await load(`pdb-${name.toUpperCase()}`)); if (p) return p; } 
    const as = Object.hasOwn(TYPICAL, plain(name)) ? TYPICAL[plain(name)] : undefined, f = await molecule(form("name", as?.[0] ?? name), "name", name), m = yes(f); if (m) return as ? { shape: { ...m.shape, name: as[1] } } : m;
    // A small one PubChem knows is not a protein, so its search would only bring up strangers
    if (f && "none" in f && f.heavy < 60) fail(`“${name.slice(0, 80)}” has no 3D shape on record. Salts, single ions and most metal compounds do not have one, because they are not single molecules.`, 404);
  }
  if (a.kind !== "molecule") { const choices = await search(name); if (choices.length) return { choices }; }
  return fail(`No 3D structure was found for “${name.slice(0, 80)}”. Check the spelling or try its generic name. Salts and single ions do not have one.`, 404);
}
// Two views of the same thing share one lookup
const busy = new Map<string, Promise<any>>();
export function find(a: Ask) { const k = JSON.stringify([a.ref, a.pdb_id, a.smiles, a.name, a.kind]); let p = busy.get(k); if (!p) { p = look(a).finally(() => busy.delete(k)); busy.set(k, p); } return p as ReturnType<typeof look>; }
export async function withData(a: Ask) {
  const r = await find(a); if (!("shape" in r)) return r; const { shape } = r;
  return { shape, data: await Bun.file(shape.format === "pdb" ? join(ROOT, "web/dist/structures", `${shape.ref.slice(4)}.pdb`) : file(shape.ref, shape.format)).text() };
}
