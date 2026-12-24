// Checks AI-written visuals before they reach the student, so the tutor gets a clear error to fix
export const STRUCTURES: Record<string, string> = {
  hemoglobin: "Deoxyhemoglobin, four subunits with heme", myoglobin: "Myoglobin, one subunit with heme", insulin: "Insulin, two chains joined by disulfides", antibody: "IgG antibody, heavy and light chains",
  chymotrypsin: "Chymotrypsin, a serine protease", lysozyme: "Lysozyme, helices and sheets with disulfides", beta2_receptor: "β2-adrenergic receptor, a GPCR with seven helices", potassium_channel: "KcsA potassium channel, four subunits",
  aquaporin: "Aquaporin-1 water channel", collagen: "Collagen triple helix", dna: "B-form DNA double helix", nucleosome: "Nucleosome, DNA around histones", hiv_protease: "HIV protease with a bound inhibitor",
};
const str = (v: any, n = 400) => typeof v === "string" && v.trim().length > 0 && v.length <= n;
const bad = (m: string): never => { throw new Error(m); };
export function checkSpec(model: string, p: any) {
  if (model === "diagram") {
    if (!Array.isArray(p.nodes) || p.nodes.length < 2 || p.nodes.length > 24) bad("Give 2 to 24 nodes.");
    const ids = new Set<string>(); for (const n of p.nodes) { if (!str(n.id, 60) || !str(n.label, 80)) bad("Each node needs an id and a label of at most 80 characters. Put detail in note."); if (ids.has(n.id)) bad(`Node id "${n.id}" is used twice.`); ids.add(n.id); }
    for (const e of p.edges ?? []) for (const k of ["from", "to"]) if (!ids.has(e[k])) bad(`Edge uses "${e[k]}", which is not a node id.`);
    if (p.layout === "cycle" && p.nodes.length > 12) bad("A cycle can have at most 12 nodes.");
  } else if (model === "figure") {
    if (!Array.isArray(p.series) || !p.series.length || p.series.length > 5) bad("Give 1 to 5 series.");
    for (const s of p.series) { if (!Array.isArray(s.points) || !s.points.length || s.points.length > 60) bad("Each series needs 1 to 60 points."); for (const q of s.points) { if (typeof q.y !== "number" || !isFinite(q.y)) bad("Every point needs a numeric y."); if (p.kind !== "bar" && !isFinite(Number(q.x))) bad(`x must be a number for ${p.kind} figures. Use kind "bar" for named groups.`); } }
    // A student cannot read error bars or stars without knowing what they stand for
    const all = p.series.flatMap((s: any) => s.points), cap = String(p.caption ?? ""), said = (v: any) => typeof v === "string" && v.trim().length > 0;
    if (all.some((q: any) => q.error > 0) && !said(p.error_bars) && !/standard (error|deviation)|confidence interval|\bS\.?(E\.?M?|D)\b|\bCI\b|\brange\b/i.test(cap)) bad("Say what the error bars show in error_bars, e.g. standard error, standard deviation or 95% confidence intervals.");
    const mark = all.map((q: any) => q.mark).find((m: any) => said(m) && !said(p.mark_means) && !cap.includes(m.trim())); if (mark) bad(`Say what "${mark}" means in mark_means, and which comparison it refers to.`);
  } else if (model === "steps") {
    if (!str(p.problem, 2000)) bad("Give the problem."); if (!Array.isArray(p.steps) || p.steps.length < 2 || p.steps.length > 12) bad("Give 2 to 12 steps.");
    for (const s of p.steps) if (!str(s.title, 120) || !str(s.body, 1500)) bad("Each step needs a title and a body.");
  } else if (model === "compare") {
    if (!Array.isArray(p.columns) || p.columns.length < 2 || p.columns.length > 5) bad("Give 2 to 5 columns."); if (!Array.isArray(p.rows) || !p.rows.length || p.rows.length > 14) bad("Give 1 to 14 rows.");
    for (const r of p.rows) if (!Array.isArray(r.cells) || r.cells.length !== p.columns.length) bad(`Row "${r.label}" needs ${p.columns.length} cells, one per column.`);
  } else if (model === "structure") { if (!p.ref && !STRUCTURES[p.structure]) bad(`Choose one of: ${Object.keys(STRUCTURES).join(", ")}.`); }
  return p;
}
