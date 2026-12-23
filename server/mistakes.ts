import type * as Excel from "exceljs";
// The spreadsheet library is large, so it loads the first time a sheet is read or written
const workbook = async (): Promise<Excel.Workbook> => new (await import("exceljs")).default.Workbook();
import { existsSync, renameSync, statSync, watch } from "node:fs";
import { basename, dirname, join } from "node:path";
import { DATA, db, ftsQuery, getMeta, isoDay, now, setMeta, uid } from "./db.ts";
import { CATEGORIES, SECTIONS, categoryById, sectionOf } from "../content/outline.ts";
import { plain } from "../web/src/plain.ts";

export const REASONS = ["Content gap", "Misread question", "Reasoning error", "Calculation", "Ran out of time", "Second-guessed", "Guess"];
export const STATUSES = ["Open", "Reviewing", "Fixed"];
export type Mistake = { id: string; date: string; category: string | null; source: string; question: string; my_answer: string; correct_answer: string; reason: string; why: string; fix: string; status: string; question_id: number | null; updated: number };
const FIELDS = ["date", "category", "source", "question", "my_answer", "correct_answer", "reason", "why", "fix", "status"] as const;
const today = () => isoDay();

export const listMistakes = () => db.query("SELECT * FROM mistakes ORDER BY date DESC, updated DESC").all() as Mistake[];

function clean(m: Partial<Mistake>): Partial<Mistake> {
  const o: any = {};
  for (const k of FIELDS) if (m[k] !== undefined) o[k] = String(m[k] ?? "").slice(0, 8000);
  if (o.category !== undefined) o.category = matchCategory(o.category);
  if (o.status !== undefined) o.status = STATUSES.find((s) => s.toLowerCase() === o.status.toLowerCase()) ?? "Open";
  if (o.date !== undefined && !/^\d{4}-\d\d-\d\d$/.test(o.date)) { const d = new Date(o.date); o.date = isNaN(+d) ? today() : isoDay(d); }
  return o;
}
export function matchCategory(s: string): string | null {
  const id = s.trim().toUpperCase().match(/^(10A|[1-9][A-E]|CARS)\b/)?.[1];
  if (id && categoryById[id]) return id;
  const t = s.trim().toLowerCase(); if (t.length < 3) return null;
  const exact = CATEGORIES.find((c) => c.title.toLowerCase() === t); if (exact) return exact.id;
  // Free-text topics from other trackers: part of one title, else the title of a library section
  const part = CATEGORIES.filter((c) => t.length > 4 && c.title.toLowerCase().includes(t)); if (part.length === 1) return part[0].id;
  return (db.query("SELECT category FROM sections WHERE title=? COLLATE NOCASE LIMIT 1").get(t) as any)?.category ?? null;
}

function insert(m: Partial<Mistake>) {
  const r = { id: m.id || uid(), date: today(), category: null, source: "", question: "", my_answer: "", correct_answer: "", reason: "", why: "", fix: "", status: "Open", ...clean(m), question_id: m.question_id ?? null, updated: now() } as Mistake;
  db.query("INSERT INTO mistakes(id,date,category,source,question,my_answer,correct_answer,reason,why,fix,status,question_id,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .run(r.id, r.date, r.category, r.source, r.question, r.my_answer, r.correct_answer, r.reason, r.why, r.fix, r.status, r.question_id, r.updated);
  return r;
}
function patch(id: string, m: Partial<Mistake>) {
  const o = clean(m), ks = Object.keys(o);
  if (ks.length) db.query(`UPDATE mistakes SET ${ks.map((k) => `${k}=?`).join(",")}, updated=? WHERE id=?`).run(...(Object.values(o) as any[]), now(), id);
  return db.query("SELECT * FROM mistakes WHERE id=?").get(id) as Mistake;
}
export const logMistake = (m: Partial<Mistake>) => { const r = insert(m); scheduleWrite(); return r; };
export const updateMistake = (id: string, m: Partial<Mistake>) => { const r = patch(id, m); scheduleWrite(); return r; };
export const deleteMistake = (id: string) => { db.query("DELETE FROM mistakes WHERE id=?").run(id); scheduleWrite(); };

// ---------- workbook ----------
const COLS: [string, string, number][] = [["date", "Date", 12], ["section", "Section", 13], ["category", "Topic", 34], ["source", "Source", 22], ["question", "Question", 52], ["my_answer", "My answer", 26], ["correct_answer", "Correct answer", 26], ["reason", "Reason", 18], ["why", "Why I missed it", 40], ["fix", "What to do next time", 40], ["status", "Status", 12], ["id", "ID (keep)", 20]];
// A spreadsheet cannot draw formulas, so these go in as readable text. Coming back unchanged, they leave the original alone.
const READABLE = ["question", "my_answer", "correct_answer"] as const;
const readable = (m: Mistake) => ({ ...m, ...Object.fromEntries(READABLE.map((k) => [k, plain(m[k] ?? "")])) });
const unchanged = (r: Partial<Mistake>, cur: Mistake) => { const o = { ...r }; for (const k of READABLE) if (o[k] !== undefined && o[k] === plain(cur[k] ?? "").trim()) delete o[k]; return o; };
export const bookPath = () => getMeta("workbook") || join(DATA, "OpenMCAT Mistakes.xlsx");
const catLabel = (c: string | null) => (c && categoryById[c] ? (c === "CARS" ? "CARS" : `${c} ${categoryById[c].title}`) : "");

export async function buildWorkbook() {
  const wb = await workbook();
  const ws = wb.addWorksheet("Mistakes", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = COLS.map(([key, header, width]) => ({ key, header, width }));
  const rows = listMistakes();
  for (const m of rows) ws.addRow({ ...readable(m), section: SECTIONS.find((s) => s.id === sectionOf(m.category))?.short ?? "", category: catLabel(m.category) });
  ws.getRow(1).font = { bold: true };
  ws.autoFilter = { from: "A1", to: "L1" };
  ws.eachRow((r, i) => { if (i > 1) r.alignment = { wrapText: true, vertical: "top" }; });
  const lists = wb.addWorksheet("Lists", { state: "hidden" });
  CATEGORIES.forEach((c, i) => (lists.getCell(i + 1, 1).value = catLabel(c.id)));
  const last = Math.max(rows.length + 200, 500);
  for (let i = 2; i <= last; i++) {
    ws.getCell(i, 3).dataValidation = { type: "list", allowBlank: true, formulae: [`Lists!$A$1:$A$${CATEGORIES.length}`] };
    ws.getCell(i, 8).dataValidation = { type: "list", allowBlank: true, formulae: [`"${REASONS.join(",")}"`], showErrorMessage: false };
    ws.getCell(i, 11).dataValidation = { type: "list", allowBlank: true, formulae: [`"${STATUSES.join(",")}"`] };
  }
  const sum = wb.addWorksheet("Summary");
  sum.columns = [{ header: "Topic", width: 40 }, { header: "Total", width: 10 }, { header: "Still open", width: 12 }];
  sum.getRow(1).font = { bold: true };
  CATEGORIES.forEach((c, i) => {
    const label = catLabel(c.id), n = rows.filter((r) => r.category === c.id);
    sum.addRow([label, { formula: `COUNTIF(Mistakes!$C:$C,A${i + 2})`, result: n.length }, { formula: `B${i + 2}-COUNTIFS(Mistakes!$C:$C,A${i + 2},Mistakes!$K:$K,"Fixed")`, result: n.filter((r) => r.status !== "Fixed").length }]);
  });
  return wb;
}

// A cell that starts like a formula would run when the file is opened in Excel. The import takes the mark off again.
const FORMULA = /^[=@\t\r]|^[+-][^\d\s.]*\(/;
export async function mistakesCsv() {
  const wb = await buildWorkbook();
  wb.getWorksheet("Mistakes")!.eachRow((r) => r.eachCell((c) => { if (typeof c.value === "string" && FORMULA.test(c.value)) c.value = `'${c.value}`; }));
  return "\ufeff" + (await wb.csv.writeBuffer({ sheetName: "Mistakes" }));
}

let timer: Timer | null = null, lastWrite = 0, chain: Promise<unknown> = Promise.resolve();
export const bookState: { error: string | null; synced: number } = { error: null, synced: 0 };
export function scheduleWrite() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { timer = null; chain = chain.then(syncBook).catch(() => {}); }, 800);
}
// Read edits made in Excel first, then write, so neither side loses work
async function syncBook() {
  const p = bookPath();
  try {
    if (existsSync(join(dirname(p), `~$${basename(p)}`))) { bookState.error = "The workbook is open in Excel. Close it to sync."; retry(); return; }
    if (existsSync(p) && statSync(p).mtimeMs > lastWrite + 1) await pull(p);
    const tmp = join(dirname(p), `.${basename(p)}.tmp`);
    await (await buildWorkbook()).xlsx.writeFile(tmp);
    renameSync(tmp, p);
    lastWrite = statSync(p).mtimeMs;
    setMeta("workbook_written", String(lastWrite));
    setMeta("workbook_ids", JSON.stringify(listMistakes().map((m) => m.id)));
    bookState.error = null; bookState.synced = now();
  } catch (e: any) { bookState.error = `Could not sync the workbook: ${e.message}`; }
}
let retryTimer: Timer | null = null;
const retry = () => { retryTimer ??= setTimeout(() => { retryTimer = null; scheduleWrite(); }, 15000); };

async function pull(p: string) {
  const rows = await readSheet(await Bun.file(p).arrayBuffer(), p, undefined, true);
  const known = new Set(JSON.parse(getMeta("workbook_ids", "[]")!) as string[]);
  const since = Number(getMeta("workbook_written", "0"));
  const seen = new Set<string>();
  db.transaction(() => {
    for (const r of rows) {
      const cur = r.id ? (db.query("SELECT * FROM mistakes WHERE id=?").get(r.id) as Mistake | null) : null;
      if (r.id) seen.add(r.id);
      if (cur) {
        if (cur.updated > since) continue; // changed in the app since the last write: the app wins
        const c = clean(unchanged(r, cur));
        if (Object.entries(c).some(([k, v]) => (cur as any)[k] !== v && !((cur as any)[k] == null && !v))) patch(cur.id, c);
      } else if ((r.question || r.why) && !(r.id && known.has(r.id))) seen.add(insert(r).id);
    }
    // A row removed in Excel is removed here, but only if the sheet still looks intact
    if (rows.length && seen.size >= known.size / 2) for (const id of known) if (!seen.has(id)) db.query("DELETE FROM mistakes WHERE id=? AND updated<=?").run(id, since);
  })();
}

let watching: ReturnType<typeof watch> | null = null;
export function watchBook() {
  lastWrite = Number(getMeta("workbook_written", "0"));
  watching?.close();
  try {
    watching = watch(dirname(bookPath()), (_, f) => {
      if (f === basename(bookPath()) && existsSync(bookPath()) && statSync(bookPath()).mtimeMs > lastWrite + 1) scheduleWrite();
    });
  } catch {}
  scheduleWrite();
}
export const flushBook = async () => { if (timer) { clearTimeout(timer); timer = null; } await (chain = chain.then(syncBook)); };

// ---------- import ----------
type Field = keyof Mistake | "qid" | "result";
const ALIASES: [Field, RegExp][] = [
  ["id", /^id \(keep\)$|^id$/i], ["qid", /^(q(uestion)?[\s_]*(id|#|no\.?|num\w*)|qid|uw\w*[\s_]*(q\w*[\s_]*)?(id|#))$|^#$/i], ["result", /^(result|outcome|correct\?|right\??|right\/wrong|got it right\??|correct\/incorrect)$/i],
  ["date", /date|when/i], ["my_answer", /(my|your|chosen|selected|wrong).*(answer|choice)|picked|(answer|choice).*(i chose|i put|chose|selected)|^i (chose|put)/i], ["correct_answer", /(correct|right).*(answer|choice)?|^answer$/i],
  ["reason", /reason|(error|mistake|miss)\s*(type|category)|type of/i], ["why", /why|explanation|notes?$|^notes?|analysis|what went wrong/i], ["fix", /next time|takeaway|lesson|\bfix|action|strategy|to ?do|learned/i], ["status", /status|reviewed/i],
  ["category", /topic|category|content|subject|concept|chapter/i], ["source", /source|exam|test|material|passage|resource|q-?bank/i], ["question", /^(?!.*type).*(question|stem|problem|^q$)/i]];
// What a student can match columns to when the names are not clear
export const IMPORT_FIELDS: [Field, string][] = [["question", "Question"], ["qid", "Question ID"], ["category", "Topic"], ["source", "Source"], ["my_answer", "My answer"], ["correct_answer", "Correct answer"], ["reason", "Reason"], ["why", "Why I missed it"], ["fix", "What to do next time"], ["date", "Date"], ["status", "Status"], ["result", "Right or wrong"]];
const cellText = (v: any): string => v == null ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === "object" ? (v.richText ? v.richText.map((x: any) => x.text).join("") : v.result != null ? cellText(v.result) : v.text != null ? cellText(v.text) : "") : String(v);
export class NeedsColumns extends Error { constructor(public columns: string[], public sample: string[][], public guess: Record<string, string>) { super("Choose which column is which."); } }

const UNREADABLE = "\u0000", MAY_CLEAR = new Set(["source", "my_answer", "correct_answer", "reason", "why", "fix"]);
// own: our workbook, where an emptied cell means the student removed that text
export async function readSheet(buf: ArrayBuffer, name: string, chosen?: Record<string, string>, own = false): Promise<Partial<Mistake>[]> {
  let grid: string[][] = [];
  if (/\.xlsx$/i.test(name)) {
    const wb = await workbook();
    await wb.xlsx.load(buf as any);
    const ws = wb.getWorksheet("Mistakes") ?? wb.worksheets.find((w) => w.state === "visible") ?? wb.worksheets[0];
    ws?.eachRow((r) => grid.push(Array.from({ length: ws.columnCount }, (_, i) => { const v = r.getCell(i + 1).value, t = cellText(v).trim(); return !t && own && v != null && v !== "" ? UNREADABLE : t; })));
  } else grid = parseCsv(new TextDecoder().decode(buf));
  if (!grid.length) throw new Error("That sheet is empty.");
  for (const r of grid) r.forEach((v, i) => { if (v[0] === "'" && FORMULA.test(v.slice(1))) r[i] = v.slice(1); });
  const score = (row: string[]) => ALIASES.filter(([, re]) => row.some((h) => h.length < 60 && re.test(h))).length;
  let [n, at] = grid.slice(0, 10).map((r, i) => [score(r), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1])[0];
  const auto = (head: string[]) => { const used = new Set<string>(); return head.map((h) => { const k = h ? ALIASES.find(([k, re]) => !used.has(k) && re.test(h))?.[0] ?? null : null; if (k) used.add(k); return k; }); };
  let map: (Field | null)[];
  if (chosen) { at = grid.findIndex((r) => Object.values(chosen).filter(Boolean).every((c) => r.includes(c))); if (at < 0) throw new Error("Those columns are no longer in the sheet. Import it again to choose new ones."); map = grid[at].map((h) => (Object.entries(chosen).find(([, c]) => c === h && h)?.[0] as Field) ?? null); }
  else {
    if (n < 2) at = 0; map = auto(grid[at]);
    if (n < 2 || !map.some((k) => k === "question" || k === "qid" || k === "category" || k === "why")) throw new NeedsColumns(grid[at].filter(Boolean), grid.slice(at + 1, at + 4), Object.fromEntries(map.flatMap((k, i) => (k ? [[k, grid[at][i]]] : []))));
  }
  return grid.slice(at + 1).map((r) => { const o: any = {}; r.forEach((v, i) => map[i] && v !== UNREADABLE && (v || (own && MAY_CLEAR.has(map[i]!))) && (o[map[i]!] = v)); return tidy(o); }).filter((o): o is Partial<Mistake> => !!o && !!(o.question || o.why || o.category));
}
// Trackers list right answers too, keep bare question IDs, and use their own topic names
function tidy(o: any): Partial<Mistake> | null {
  const { result, qid, ...m } = o;
  if (result && /^(correct|right|yes|y|true|✓|✔|✅)$/i.test(result.trim())) return null;
  if (m.id && !/^[a-z0-9]{16}$/.test(m.id)) { if (!qid && !m.question) m.question = `Question ${m.id}`; delete m.id; }
  if (qid) { if (!m.question) m.question = !/^\d{1,8}$/.test(qid) ? qid : `${/uw/i.test(m.source ?? "") ? "UWorld question" : "Question"} ${qid}`; else if (!m.source?.includes(qid)) m.source = [m.source, `question ${qid}`].filter(Boolean).join(", "); }
  else if (/^\d{1,7}$/.test(m.question ?? "")) m.question = `Question ${m.question}`;
  if (m.category && !matchCategory(m.category)) { m.source = [m.source, m.category].filter(Boolean).join(", "); m.category = guessCategory(m.category) ?? ""; }
  return m;
}
// “Enzyme kinetics” or “Electrochemistry”: the topic most library sections with those words in the title belong to
function guessCategory(t: string): string | null {
  const q = ftsQuery(t, "AND"); if (!q) return null;
  const r = db.query("SELECT s.category c,count(*) n FROM sections_fts JOIN sections s ON s.id=sections_fts.rowid WHERE sections_fts MATCH ? AND s.category IS NOT NULL GROUP BY 1 ORDER BY 2 DESC LIMIT 5").all(`title:(${q})`) as any[], all = r.reduce((a, x) => a + x.n, 0);
  return r[0] && r[0].n / all >= 0.6 ? r[0].c : null;
}

export function parseCsv(s: string): string[][] {
  s = s.replace(/^\ufeff/, "");
  const first = s.split("\n", 1)[0], count = (c: string) => first.split(c).length, sep = ["\t", ";", ","].sort((a, b) => count(b) - count(a))[0];
  const out: string[][] = [[]]; let cur = "", q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"' && !cur) q = true;
    else if (c === sep) { out[out.length - 1].push(cur.trim()); cur = ""; }
    else if (c === "\n") { out[out.length - 1].push(cur.trim()); cur = ""; out.push([]); }
    else if (c !== "\r") cur += c;
  }
  out[out.length - 1].push(cur.trim());
  return out.filter((r) => r.some(Boolean));
}

const hash = (s: string) => Bun.hash(s).toString(36);
export async function importMistakes(buf: ArrayBuffer, name: string, chosen?: Record<string, string>, sheet?: string) {
  const rows = await readSheet(buf, name, chosen);
  let added = 0, updated = 0;
  db.transaction(() => {
    for (const r of rows) {
      // A linked sheet only changes a mistake when its own row changed, so edits made here survive a refresh
      const origin = sheet ? `${sheet}#${hash([r.question, r.source, r.date].join("|"))}` : null, h = hash(JSON.stringify(r));
      const same = ((r.id && db.query("SELECT id,origin_hash FROM mistakes WHERE id=?").get(r.id)) || (origin && db.query("SELECT id,origin_hash FROM mistakes WHERE origin=?").get(origin)) || (r.question && db.query("SELECT id,origin_hash FROM mistakes WHERE question=? AND source=? AND my_answer=?").get(r.question, r.source ?? "", r.my_answer ?? ""))) as any;
      if (same?.origin_hash === h) continue;
      const id = same ? (patch(same.id, unchanged(r, db.query("SELECT * FROM mistakes WHERE id=?").get(same.id) as Mistake)), updated++, same.id) : (added++, insert({ ...r, id: undefined }).id);
      if (origin) db.query("UPDATE mistakes SET origin=?,origin_hash=? WHERE id=?").run(origin, h, id);
    }
  })();
  if (added || updated) scheduleWrite();
  return { added, updated, rows: rows.length };
}

// ---------- Google Sheets ----------
type Linked = { key: string; link: string; map?: Record<string, string>; last: number; error?: string };
export const linkedSheets = (): Linked[] => JSON.parse(getMeta("sheets") ?? "[]");
const saveSheets = (l: Linked[]) => setMeta("sheets", JSON.stringify(l));
export const unlinkSheet = (key: string) => saveSheets(linkedSheets().filter((s) => s.key !== key));
export function sheetUrl(link: string): { key: string; url: string } {
  let u: URL; try { u = new URL(/^https?:/i.test(link.trim()) ? link.trim() : `https://${link.trim()}`); } catch { throw new Error("That is not a Google Sheets link."); }
  if (u.hostname !== "docs.google.com") throw new Error(u.hostname === "drive.google.com" ? "That is a Drive link. Open the sheet itself and copy the address from there." : "That is not a Google Sheets link.");
  const gid = link.match(/[#&?]gid=(\d+)/)?.[1], tab = gid ? `&gid=${gid}` : "", pub = u.pathname.match(/^\/spreadsheets(?:\/u\/\d+)?\/d\/e\/([\w-]+)/)?.[1], id = u.pathname.match(/^\/spreadsheets(?:\/u\/\d+)?\/d\/([\w-]{20,})/)?.[1];
  if (pub) return { key: `${pub.slice(-16)}-${gid ?? 0}`, url: `https://docs.google.com/spreadsheets/d/e/${pub}/pub?output=csv&single=true${tab}` };
  if (!id) throw new Error("That is not a Google Sheets link.");
  return { key: `${id.slice(-16)}-${gid ?? 0}`, url: `https://docs.google.com/spreadsheets/d/${id}/export?format=csv${tab}` };
}
export async function importGoogleSheet(link: string, chosen?: Record<string, string>) {
  const { key, url } = sheetUrl(link), r = await fetch(url, { signal: AbortSignal.timeout(20000) }).catch(() => { throw new Error("Could not reach Google. Check your internet connection."); });
  if (r.status === 404) throw new Error("Google cannot find that sheet. Check the link.");
  if (!r.ok || !/csv/.test(r.headers.get("content-type") ?? "")) throw new Error("Google did not share that sheet. In Google Sheets, choose Share, then set General access to “Anyone with the link”.");
  const old = linkedSheets().find((s) => s.key === key), map = chosen ?? old?.map, res = await importMistakes(await r.arrayBuffer(), "sheet.csv", map, key);
  saveSheets([...linkedSheets().filter((s) => s.key !== key), { key, link: link.trim(), map, last: now() }]);
  return res;
}
export async function refreshSheets(maxAge = 0) {
  let added = 0, updated = 0;
  for (const s of linkedSheets()) {
    if (now() - s.last < maxAge) continue;
    try { const r = await importGoogleSheet(s.link, s.map); added += r.added; updated += r.updated; }
    catch (e: any) { saveSheets(linkedSheets().map((x) => (x.key === s.key ? { ...x, last: now(), error: e.message } : x))); }
  }
  return { added, updated };
}
