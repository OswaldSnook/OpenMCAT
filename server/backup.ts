// Daily copies of everything a student made. The library is left out: it ships with the app.
import { Database } from "bun:sqlite";
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DATA, db, getMeta, isoDay, setMeta } from "./db.ts";

const DIR = join(DATA, "backups"), NAME = /^OpenMCAT (\d{4}-\d\d-\d\d|before (?:update|restore) \d+)\.db\.zst$/; // compressed: a big Anki collection is tens of megabytes
const tables = (d: Database, schema = "main") => (d.query(`SELECT name FROM ${schema}.sqlite_master WHERE type='table'`).all() as any[]).map((r) => r.name as string).filter((n) => !/^(sections|sqlite_)/.test(n));
const columns = (schema: string, t: string) => (db.query(`PRAGMA ${schema}.table_info("${t}")`).all() as any[]).map((c) => c.name as string);
const sound = (d: Database) => (d.query("PRAGMA quick_check(1)").get() as any)?.quick_check === "ok";

export function listBackups() {
  if (!existsSync(DIR)) return [];
  return readdirSync(DIR).filter((f) => NAME.test(f)).map((name) => { const s = statSync(join(DIR, name)); return { name, at: s.mtimeMs, size: s.size, kind: name.includes("before update") ? "Before an update" : name.includes("before restore") ? "Before a restore" : "Daily" }; }).sort((a, b) => b.at - a.at);
}
export function backup(label = isoDay()) {
  if (!sound(db)) throw new Error("The study data did not pass its check, so the older backups were left alone."); // never replace a good copy with a bad one
  mkdirSync(DIR, { recursive: true, mode: 0o700 });
  const to = join(DIR, `OpenMCAT ${label}.db.zst`), tmp = `${to}.tmp`; rmSync(tmp, { force: true });
  db.query("ATTACH ? AS copy").run(tmp);
  try { db.transaction(() => { for (const t of tables(db)) db.run(`CREATE TABLE copy."${t}" AS SELECT * FROM main."${t}"`); })(); } finally { db.run("DETACH copy"); }
  writeFileSync(tmp, new Uint8Array(Bun.zstdCompressSync(readFileSync(tmp))), { mode: 0o600 }); chmodSync(tmp, 0o600); renameSync(tmp, to); prune(); // the file exists already, so its mode has to be set
  return listBackups()[0];
}
// Ten days, then one a month for half a year; three safety copies
function prune() {
  const all = listBackups(), daily = all.filter((b) => b.kind === "Daily").sort((a, b) => (a.name < b.name ? 1 : -1)), keep = new Set(daily.slice(0, 10).map((b) => b.name)), months = new Set<string>();
  for (const b of daily.slice(10)) { const m = b.name.slice(9, 16); if (!months.has(m) && months.size < 6) { months.add(m); keep.add(b.name); } }
  for (const b of all.filter((b) => b.kind !== "Daily").slice(0, 3)) keep.add(b.name);
  for (const b of all) if (!keep.has(b.name)) rmSync(join(DIR, b.name), { force: true });
}
export function restore(name: string, safety = true) {
  if (!listBackups().some((b) => b.name === name)) throw new Error("That backup is no longer there.");
  const path = join(DIR, "restoring.tmp");
  try {
    writeFileSync(path, new Uint8Array(Bun.zstdDecompressSync(readFileSync(join(DIR, name)))), { mode: 0o600 });
    const src = new Database(path, { readonly: true }); try { if (!sound(src)) throw 0; } finally { src.close(); }
  } catch { rmSync(path, { force: true }); throw new Error("That backup is damaged. Choose another one."); }
  if (safety) backup(`before restore ${Date.now()}`);
  const book = ["workbook_written", "workbook_ids"].map((k) => [k, getMeta(k)] as const); // the spreadsheet on disk has not gone back in time
  // Neither has Anki: what it was already sent must not go there a second time
  for (const t of ["sent", "linked", "twice"]) db.run(`DROP TABLE IF EXISTS temp.${t}`);
  db.run("CREATE TEMP TABLE sent AS SELECT c.guid,r.ts FROM reviews r JOIN cards c ON c.id=r.card_id WHERE r.synced=1 AND c.anki_id IS NOT NULL"); db.run("CREATE INDEX temp.sent_i ON sent(guid,ts)");
  db.run("CREATE TEMP TABLE linked AS SELECT guid,anki_id,coalesce(anki_ts,0) ts FROM cards WHERE anki_id IS NOT NULL"); db.run("CREATE INDEX temp.linked_i ON linked(guid)");
  db.query("ATTACH ? AS copy").run(path);
  try {
    const from = new Set(tables(db, "copy"));
    db.transaction(() => {
      db.run("PRAGMA defer_foreign_keys=ON");
      for (const t of tables(db)) if (from.has(t)) db.run(`DELETE FROM main."${t}"`);
      for (const t of tables(db)) if (from.has(t)) { const c = new Set(columns("copy", t)), both = columns("main", t).filter((x) => c.has(x)).map((x) => `"${x}"`).join(","); db.run(`INSERT INTO main."${t}"(${both}) SELECT ${both} FROM copy."${t}"`); }
      db.run("CREATE TEMP TABLE twice AS SELECT r.id,r.card_id FROM main.reviews r JOIN main.cards c ON c.id=r.card_id JOIN temp.sent s ON s.guid=c.guid AND s.ts=r.ts WHERE r.synced=0");
      db.run("UPDATE main.reviews SET synced=1 WHERE id IN (SELECT id FROM temp.twice)");
      db.run("UPDATE main.cards SET anki_id=(SELECT anki_id FROM temp.linked l WHERE l.guid=cards.guid),anki_ts=0 WHERE anki_id IS NULL AND guid IN (SELECT guid FROM temp.linked)");
      db.run("UPDATE main.cards SET anki_ts=max(coalesce(anki_ts,0),coalesce((SELECT ts FROM temp.linked l WHERE l.guid=cards.guid),0)) WHERE id IN (SELECT card_id FROM temp.twice)");
    })();
  } finally { db.run("DETACH copy"); for (const t of ["sent", "linked", "twice"]) db.run(`DROP TABLE IF EXISTS temp.${t}`); rmSync(path, { force: true }); }
  for (const [k, v] of book) if (v != null) setMeta(k, v);
}
let last = "";
export function dailyBackup() {
  const day = isoDay(); if (day === last || existsSync(join(DIR, `OpenMCAT ${day}.db.zst`))) return;
  try { backup(day); last = day; } catch (e: any) { console.error("backup", e.message); }
}
