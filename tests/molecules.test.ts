// Looking up real 3D structures, with PubChem and the Protein Data Bank played by a stand-in so nothing here needs the internet
import { afterAll, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.OPENMCAT_DATA ??= mkdtempSync(join(tmpdir(), "omc-")); process.env.OPENMCAT_NO_SEED = "1"; process.env.OPENMCAT_WAIT = "1";
const { DATA } = await import("../server/db.ts"), { find, withData, slim, firstMol, plain } = await import("../server/molecules.ts"), { handleMcp } = await import("../server/tools.ts");
const real = globalThis.fetch, DIR = join(DATA, "structures"); let calls: string[] = [], reply: (url: string, body: string) => Response | Promise<Response>;
const no = () => new Response("", { status: 404 }), J = (x: any) => Response.json(x);
const mol = (cid: number, zero = false) => [cid, "  x", "", "  2  1  0     0  0  0  0  0  0999 V2000", ...[["C", 0.5], ["O", 1.7]].map(([e, x]) => `${(zero ? 0 : (x as number)).toFixed(4).padStart(10)}${"0.0000".padStart(10)}${(zero ? 0 : 0.3).toFixed(4).padStart(10)} ${e}   0  0`), "  1  2  1  0", "M  END", "> <X>", "secret", "", "$$$$", ""].join("\n");
const cols = "group_PDB id type_symbol label_atom_id label_alt_id label_comp_id label_asym_id label_entity_id label_seq_id pdbx_PDB_ins_code Cartn_x Cartn_y Cartn_z occupancy auth_seq_id auth_comp_id auth_asym_id auth_atom_id pdbx_PDB_model_num".split(" ");
const atom = (o: any) => { const f: any = { group_PDB: "ATOM", id: 1, type_symbol: "C", label_atom_id: "CA", label_alt_id: ".", label_comp_id: "ALA", label_asym_id: "A", label_entity_id: 1, label_seq_id: 1, pdbx_PDB_ins_code: "?", Cartn_x: 1, Cartn_y: 2, Cartn_z: 3, occupancy: 1, auth_seq_id: 1, auth_comp_id: "ALA", auth_asym_id: "A", auth_atom_id: "CA", pdbx_PDB_model_num: 1, ...o }; return cols.map((c) => f[c]).join(" "); };
const cif = (rows: string[]) => ["data_X", "loop_", ...cols.map((c) => `_atom_site.${c}`), ...rows, "#", "loop_", "_other.x", "ATOM junk"].join("\n");
beforeEach(() => { rmSync(DIR, { recursive: true, force: true }); calls = []; reply = no; globalThis.fetch = (async (u: any, i: any) => { calls.push(String(u)); return reply(String(u), String(i?.body ?? "")); }) as any; });
afterAll(() => { globalThis.fetch = real; });
const facts = (x: any) => J({ PropertyTable: { Properties: [{ CID: 10836, Title: "Methamphetamine", MolecularFormula: "C10H15N", InChIKey: "MYWUZJCMWCOHBA-VIFPVBQESA-N", HeavyAtomCount: 11, ...x }] } });

test("a drug by its brand name: the 3D shape is found, trimmed and kept for offline", async () => {
  reply = (u, b) => (u.includes("record_type=3d") && b === "name=Desoxyn" ? new Response(mol(10836) + mol(1206)) : u.includes("/cid/property/") ? facts({}) : no());
  const r: any = await withData({ name: "Desoxyn" }); expect(r.shape).toMatchObject({ ref: "cid-10836", kind: "molecule", name: "Methamphetamine", formula: "C10H15N", format: "sdf" }); expect(r.data).not.toContain("secret"); expect(firstMol(r.data)?.cid).toBe(10836);
  reply = () => { throw new Error("offline"); }; calls = []; expect(((await withData({ ref: "cid-10836" })) as any).data).toBe(r.data); expect(calls).toEqual([]);
  await expect(find({ name: "caffeine" })).rejects.toThrow("Check your internet connection");
});
test("salts fall back to the drug, big ones to the Protein Data Bank, and plain salts say why not", async () => {
  reply = (u, b) => (u.includes("record_type=3d") ? (b === "cid=10836" ? new Response(mol(10836)) : no()) : u.includes("cids_type=parent") ? J({ IdentifierList: { CID: [10836] } }) : u.includes("/property/") ? (b === "cid=10836" ? facts({}) : facts({ CID: 66124, Title: "Salt" })) : no());
  expect(((await find({ name: "desoxyn hydrochloride" })) as any).shape).toMatchObject({ ref: "cid-10836", name: "Methamphetamine" });
  reply = (u) => (u.includes("/property/") ? facts({ CID: 1, Title: "Paclitaxel", HeavyAtomCount: 62 }) : u.includes("search.rcsb") ? J({ result_set: [{ identifier: "TA1" }] }) : u.endsWith("TA1_ideal.sdf") ? new Response(mol(0, true)) : u.endsWith("TA1_model.sdf") ? new Response(mol(0)) : no());
  expect(((await find({ name: "taxol" })) as any).shape).toMatchObject({ ref: "lig-TA1", name: "Paclitaxel" }); // the first file has no positions, so the second is used
  reply = (u) => (u.includes("/property/") ? facts({ CID: 5234, Title: "Sodium Chloride", HeavyAtomCount: 2 }) : no()); calls = [];
  await expect(find({ name: "table salt" })).rejects.toThrow("not single molecules"); expect(calls.some((c) => c.includes("graphql"))).toBe(false);
});
test("proteins: known names go straight to a checked entry, others give a list, and the tutor can pick", async () => {
  expect(plain("The Na⁺/K⁺-ATPase protein")).toBe("nakatpase"); expect(((await find({ name: "Haemoglobin" })) as any).shape.ref).toBe("app-hemoglobin"); expect(calls).toEqual([]);
  const entry = (id: string) => ({ rcsb_id: id, struct: { title: `Title\n of ${id}` }, rcsb_entry_info: { experimental_method: "EM", resolution_combined: [2.95] }, polymer_entities: [{ rcsb_entity_source_organism: [{ ncbi_scientific_name: "Homo sapiens" }] }, { rcsb_entity_source_organism: null }] });
  reply = (u, b) => (u.includes("graphql") ? J({ data: { entries: JSON.parse(b).variables.i.map(entry) } }) : u.includes("search.rcsb") ? J({ result_set: [{ identifier: "6TPK" }, { identifier: "../../etc" }] }) : u.includes("-assembly1.cif") ? no() : u.endsWith(".cif") ? new Response(cif([atom({}), atom({ label_comp_id: "HOH" })])) : no());
  const ask = async (a: any) => { const r = await handleMcp({ id: 1, method: "tools/call", params: { name: "show_structure", arguments: { title: "T", ...a } } }, null); return r.result.isError ? r.result.content[0].text : JSON.parse(r.result.content[0].text); };
  const list = await ask({ structure: "oxytocin receptor", kind: "protein" }); expect(list).toMatchObject({ shown_to_student: false, choose_one: [{ pdb_id: "6TPK", title: "Title of 6TPK" }] });
  expect(await ask({ structure: "oxytocin receptor", pdb_id: "6tpk" })).toMatchObject({ shown_to_student: true, showing: "Title of 6TPK", about: "Measured by cryo-electron microscopy at 3 Å, from Homo sapiens." });
  expect(((await withData({ name: "sodium potassium pump" })) as any).shape).toMatchObject({ ref: "pdb-2ZXE", name: "Sodium-potassium pump" });
  expect(await ask({ structure: "hemoglobin" })).toHaveProperty("visual_id"); reply = no; expect(await ask({ structure: "nonsense" })).toContain("No 3D structure was found"); expect(await ask({ structure: "x", pdb_id: "../a" })).toContain("has no entry");
});
test("protein files: one copy of each atom, no water, and only the backbone when huge", () => {
  const t = slim(cif([atom({}), atom({ label_alt_id: "B", auth_seq_id: 2, id: 2 }), atom({ label_alt_id: "C", auth_seq_id: 2, id: 3 }), atom({ label_comp_id: "HOH", group_PDB: "HETATM", id: 4 }), atom({ type_symbol: "H", id: 5 }), atom({ pdbx_PDB_model_num: 2, id: 6 }), atom({ label_atom_id: `"O5'"`, id: 7 })])).text.split("\n").filter((l) => /^ATOM|^HETATM/.test(l));
  expect(t.map((l) => l.split(" ")[1])).toEqual(["1", "2", "7"]); const big = slim(cif([atom({}), atom({ label_atom_id: "CB", id: 2 }), atom({ label_atom_id: `"O5'"`, id: 3 })]), 2); expect(big.part).toBe("backbone"); for (const n of ["CA", "O", "P", "OP2", `"O5'"`, "N1"]) expect(slim(cif([atom({ label_atom_id: n }), atom({}), atom({})]), 2).text).toContain(` ${n} . `); /* without OP2 the viewer leaves out all RNA */ expect(big.text).not.toContain(" CB ");
  for (const s of ["", "data_x", cif([])]) expect(() => slim(s)).toThrow("no atoms"); for (const s of [null, "", "a\nb\nc\nd", mol(1, true), mol(1).slice(0, 90)]) expect(firstMol(s)).toBeNull();
});
test("busy services are retried, odd input is refused, and nothing is written outside the folder", async () => {
  let n = 0; reply = (u) => (u.includes("record_type=3d") ? (n++ ? new Response(mol(10836)) : new Response("", { status: 503 })) : facts({})); expect(((await find({ name: "speed" })) as any).shape.ref).toBe("cid-10836");
  reply = () => new Response("", { status: 503 }); await expect(find({ name: "busy" })).rejects.toThrow("busy right now"); reply = () => new Response("<html>", { status: 200 }); await expect(find({ name: "garbage" })).rejects.toThrow("No 3D structure");
  calls = []; for (const a of [{}, { name: "  " }, { ref: "../../openmcat.db" }, { ref: "cid-1/../x" }, { ref: "app-nope" }, { smiles: "C\nC" }, { smiles: "<script>" }, { smiles: "C".repeat(1001) }, { pdb_id: "12345" }]) await expect(find(a as any)).rejects.toThrow(); expect(calls).toEqual([]);
  const before = existsSync(DIR) ? readdirSync(DIR) : []; expect(before.every((f) => /^cid-10836\.(sdf|json)$/.test(f))).toBe(true);
  reply = () => new Response(mol(10836)); calls = []; await Promise.allSettled([find({ name: "same" }), find({ name: "same" })]); expect(calls.filter((c) => c.includes("record_type")).length).toBe(1); // asked twice at once, looked up once
});
test("a molecule is never shown without its metal, and group names show a typical member and say so", async () => {
  const parent = (whole: string, bare: string) => (u: string, b: string) => (u.includes("record_type=3d") ? (b === "cid=7612" ? new Response(mol(7612)) : no()) : u.includes("cids_type=parent") ? J({ IdentifierList: { CID: [7612] } }) : u.includes("/property/") ? facts(b === "cid=7612" ? { CID: 7612, Title: "Bare", MolecularFormula: bare } : { CID: 7611, Title: "Whole", MolecularFormula: whole, HeavyAtomCount: 90 }) : no());
  reply = parent("C10H10Fe", "C5H6"); calls = []; await expect(find({ name: "ferrocene" })).rejects.toThrow("most metal compounds"); expect(calls.some((c) => c.includes("graphql"))).toBe(false);
  reply = parent("C34H36MgN6O6S2", "C17H19N3O3S"); expect(((await find({ name: "nexium" })) as any).shape.name).toBe("Bare"); reply = parent("C7H5NaO2", "C7H6O2"); expect(((await find({ name: "sodium benzoate" })) as any).shape.name).toBe("Bare");
  const sent: string[] = []; reply = (u, b) => { sent.push(b); return u.includes("record_type=3d") ? new Response(mol(5)) : facts({ CID: 5, Title: "Cellotetraose" }); };
  expect(((await find({ name: "Cellulose" })) as any).shape.name).toBe("Cellulose (four glucose units)"); expect(sent[0]).toBe("name=cellotetraose"); expect(((await find({ name: "vitamin D" })) as any).shape.name).toBe("Vitamin D3");
  reply = (u) => (u.endsWith("TGL_ideal.sdf") ? new Response(mol(0)) : no()); expect(((await find({ name: "triglyceride" })) as any).shape).toMatchObject({ ref: "lig-TGL", name: "Triglyceride (tristearin)" });
  reply = no; for (const n of ["!!!", "constructor", "__proto__"]) await expect(find({ name: n })).rejects.toThrow("No 3D structure");
});
