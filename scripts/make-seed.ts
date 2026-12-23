// Builds the starter library that ships inside the Mac app. Only bundled study material goes in, never anything a student made.
import { Database } from "bun:sqlite";
import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
const root = resolve(import.meta.dir, ".."), [, , from = join(root, "data"), out = join(root, "dist/seed")] = process.argv;
if (!existsSync(join(from, "openmcat.db"))) { console.error(`No library in ${from}. Run: bun run setup`); process.exit(1); }
rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, "videos"), { recursive: true });
const src = new Database(join(from, "openmcat.db"), { readwrite: true }); src.query("VACUUM INTO ?").run(join(out, "openmcat.db")); src.close();
const db = new Database(join(out, "openmcat.db")), tables = (db.query("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sections_fts%' AND name NOT LIKE 'sqlite_%'").all() as any[]).map((r) => r.name);
db.run("PRAGMA foreign_keys=OFF");
const keep: Record<string, string> = { sections: "source IN ('openstax','wikipedia')", questions: "source LIKE 'OpenStax%' OR source='OpenMCAT'", cards: "source LIKE 'OpenStax%' OR source='OpenMCAT'", decks: "source IN ('openstax','openmcat')", passages: "1", meta: "key IN ('seed')" };
for (const t of tables) db.run(`DELETE FROM ${t} WHERE NOT (${keep[t] ?? "0"})`);
db.run("UPDATE cards SET due=0, state=0, fsrs=NULL, suspended=0"); db.run("PRAGMA journal_mode=DELETE"); db.run("VACUUM"); db.close();
// Bring the copy up to the current built-in cards and questions
const p = Bun.spawnSync([process.execPath, "-e", `import { seed } from ${JSON.stringify(join(root, "server/seed.ts"))}; import { db } from ${JSON.stringify(join(root, "server/db.ts"))}; seed(); db.run("PRAGMA wal_checkpoint(TRUNCATE)"); db.run("PRAGMA journal_mode=DELETE"); db.close(); process.exit(0)`], { env: { ...process.env, OPENMCAT_DATA: out, OPENMCAT_NO_SEED: "1" }, stderr: "inherit" });
if (p.exitCode) process.exit(1);
for (const f of existsSync(join(from, "videos")) ? readdirSync(join(from, "videos")) : []) if (f.startsWith("builtin-")) copyFileSync(join(from, "videos", f), join(out, "videos", f));
chmodSync(out, 0o755); // everyone who uses this Mac starts from the same copy
for (const d of ["images", "exports", "render", "agent", "backups"]) rmSync(join(out, d), { recursive: true, force: true });
const c = new Database(join(out, "openmcat.db"), { readonly: true }), n = (t: string) => (c.query(`SELECT count(*) n FROM ${t}`).get() as any).n;
console.log(`Starter library: ${n("sections")} sections, ${n("questions")} questions, ${n("passages")} passages, ${n("cards")} cards`);
for (const t of ["chats", "messages", "reviews", "attempts", "mistakes", "notes", "scores", "plan"]) if (tables.includes(t) && n(t)) { console.error(`${t} is not empty`); process.exit(1); }
