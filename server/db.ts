import { Database } from "bun:sqlite";
import { chmodSync, existsSync, mkdirSync, readdirSync, renameSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

// The Mac app sets OPENMCAT_ROOT to its Resources folder
export const ROOT = process.env.OPENMCAT_ROOT ? resolve(process.env.OPENMCAT_ROOT) : resolve(import.meta.dir, "..");
// `bun start` and the Mac app share one data folder
export const DATA = process.env.OPENMCAT_DATA ? resolve(process.env.OPENMCAT_DATA) : process.platform === "darwin" ? join(homedir(), "Library/Application Support/OpenMCAT") : join(ROOT, "data");
export const IMAGES = join(DATA, "images");
export const VIDEOS = join(DATA, "videos");
export const EXPORTS = join(DATA, "exports");
for (const d of [DATA, IMAGES, VIDEOS, EXPORTS]) mkdirSync(d, { recursive: true });
try { chmodSync(DATA, 0o700); } catch {} // notes and scores are nobody else's business on a shared computer

// First launch: start from the library shipped with the app, or from an older data folder
const FILE = join(DATA, "openmcat.db");
function starter() {
  if (process.env.OPENMCAT_NO_SEED || existsSync(FILE)) return;
  const from = [join(ROOT, "seed"), join(ROOT, "data")].find((d) => d !== DATA && existsSync(join(d, "openmcat.db")));
  if (from) {
    const old = new Database(join(from, "openmcat.db"), from.endsWith("seed") ? { readonly: true } : { readwrite: true });
    old.query("VACUUM INTO ?").run(join(DATA, "openmcat.db")); old.close();
    for (const f of readdirSync(from)) if (/^(images|videos)$|\.xlsx$/.test(f)) Bun.spawnSync(["cp", "-R", join(from, f), DATA + "/"]);
  }
}

function open() {
  const d = new Database(FILE, { create: true });
  d.run("PRAGMA busy_timeout=5000"); d.run("PRAGMA journal_mode=WAL"); d.run("PRAGMA foreign_keys=ON");
  d.query("SELECT count(*) FROM sqlite_master").get();
  return d;
}
// A damaged file is set aside, never deleted, and the newest backup is put back when the server starts
export let damaged: string | null = null;
starter();
export const db = (() => {
  try { return open(); } catch (e: any) {
    if (!/malformed|not a database|corrupt/i.test(e.message)) throw e;
    damaged = `damaged-${Date.now()}.db`;
    for (const x of ["", "-wal", "-shm"]) if (existsSync(FILE + x)) renameSync(FILE + x, join(DATA, damaged + x));
    starter(); return open();
  }
})();

db.run(`
CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS chats(id TEXT PRIMARY KEY, title TEXT, provider TEXT, model TEXT, effort TEXT, mode TEXT, ext_id TEXT, ext_provider TEXT, created INT, updated INT);
CREATE TABLE IF NOT EXISTS messages(id TEXT PRIMARY KEY, chat_id TEXT REFERENCES chats(id) ON DELETE CASCADE, role TEXT, parts TEXT, created INT);
CREATE INDEX IF NOT EXISTS messages_chat ON messages(chat_id, created);
CREATE TABLE IF NOT EXISTS sections(id INTEGER PRIMARY KEY, source TEXT, book TEXT, chapter TEXT, title TEXT, category TEXT, url TEXT, body TEXT, ord INT, UNIQUE(source, book, title, chapter));
CREATE INDEX IF NOT EXISTS sections_cat ON sections(category);
CREATE VIRTUAL TABLE IF NOT EXISTS sections_fts USING fts5(title, body, content='sections', content_rowid='id', tokenize='porter unicode61');
CREATE TRIGGER IF NOT EXISTS sections_ai AFTER INSERT ON sections BEGIN INSERT INTO sections_fts(rowid,title,body) VALUES(new.id,new.title,new.body); END;
CREATE TRIGGER IF NOT EXISTS sections_ad AFTER DELETE ON sections BEGIN INSERT INTO sections_fts(sections_fts,rowid,title,body) VALUES('delete',old.id,old.title,old.body); END;
CREATE TRIGGER IF NOT EXISTS sections_au AFTER UPDATE ON sections BEGIN INSERT INTO sections_fts(sections_fts,rowid,title,body) VALUES('delete',old.id,old.title,old.body); INSERT INTO sections_fts(rowid,title,body) VALUES(new.id,new.title,new.body); END;
CREATE TABLE IF NOT EXISTS decks(name TEXT PRIMARY KEY, active INT DEFAULT 1, source TEXT);
CREATE TABLE IF NOT EXISTS cards(id INTEGER PRIMARY KEY, guid TEXT UNIQUE, deck TEXT, front TEXT, back TEXT, type TEXT DEFAULT 'basic', tags TEXT DEFAULT '', category TEXT, source TEXT, due INT DEFAULT 0, state INT DEFAULT 0, fsrs TEXT, suspended INT DEFAULT 0, created INT);
CREATE INDEX IF NOT EXISTS cards_deck ON cards(deck, state, due);
CREATE TABLE IF NOT EXISTS reviews(id INTEGER PRIMARY KEY, card_id INT REFERENCES cards(id) ON DELETE CASCADE, rating INT, was_new INT, ts INT);
CREATE TABLE IF NOT EXISTS passages(id TEXT PRIMARY KEY, title TEXT, body TEXT, credit TEXT);
CREATE TABLE IF NOT EXISTS questions(id INTEGER PRIMARY KEY, key TEXT UNIQUE, source TEXT, category TEXT, passage_id TEXT, stem TEXT, choices TEXT, answer INT, explanation TEXT, section_id INT);
CREATE INDEX IF NOT EXISTS questions_cat ON questions(category);
CREATE TABLE IF NOT EXISTS quizzes(id TEXT PRIMARY KEY, title TEXT, question_ids TEXT, chat_id TEXT, created INT, finished INT);
CREATE TABLE IF NOT EXISTS attempts(id INTEGER PRIMARY KEY, question_id INT, quiz_id TEXT, choice INT, correct INT, ms INT, ts INT);
CREATE TABLE IF NOT EXISTS mistakes(id TEXT PRIMARY KEY, date TEXT, category TEXT, source TEXT, question TEXT, my_answer TEXT, correct_answer TEXT, reason TEXT, why TEXT, fix TEXT, status TEXT DEFAULT 'Open', question_id INT, updated INT);
CREATE TABLE IF NOT EXISTS notes(id TEXT PRIMARY KEY, title TEXT, body TEXT, category TEXT, tags TEXT DEFAULT '', images TEXT DEFAULT '[]', status TEXT DEFAULT 'ready', created INT, updated INT);
CREATE TABLE IF NOT EXISTS visuals(id TEXT PRIMARY KEY, title TEXT, kind TEXT, spec TEXT, status TEXT, file TEXT, error TEXT, chat_id TEXT, created INT);
CREATE TABLE IF NOT EXISTS plan(day TEXT PRIMARY KEY, phase TEXT, items TEXT);
CREATE TABLE IF NOT EXISTS plan_done(day TEXT, key TEXT, PRIMARY KEY(day,key));
CREATE TABLE IF NOT EXISTS confidence(category TEXT PRIMARY KEY, level INT, ts INT);
CREATE TABLE IF NOT EXISTS scores(id TEXT PRIMARY KEY, date TEXT, name TEXT, cp INT, cars INT, bb INT, ps INT);
CREATE TABLE IF NOT EXISTS focus(id INTEGER PRIMARY KEY, minutes INT, ts INT);
`);
const column = (table: string, name: string, type: string) => { if (!(db.query(`PRAGMA table_info(${table})`).all() as any[]).some((c) => c.name === name)) db.run(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`); };
column("chats", "pinned", "INT DEFAULT 0"); column("chats", "category", "TEXT");
column("messages", "meta", "TEXT");
column("passages", "figure", "TEXT");
column("questions", "skill", "INT"); column("questions", "off", "INT DEFAULT 0"); // 1 withdrawn by OpenMCAT, 2 removed by the student
column("quizzes", "mode", "TEXT DEFAULT 'practice'"); column("quizzes", "minutes", "INT"); column("quizzes", "state", "TEXT");
column("attempts", "unsure", "INT DEFAULT 0");
// Where a card lives in Anki, the newest review both sides know, and whether its text changed here
column("cards", "anki_id", "INT"); column("cards", "anki_ts", "INT"); column("cards", "dirty", "INT DEFAULT 0"); column("reviews", "synced", "INT DEFAULT 0");
db.run("CREATE INDEX IF NOT EXISTS sections_list ON sections(source, book, ord, title, chapter, category)");
for (const [name, on] of [["cards_anki", "cards(anki_id)"], ["cards_study", "cards(deck, state, suspended, due)"], ["reviews_ts", "reviews(ts, was_new)"], ["reviews_card", "reviews(card_id, rating)"], ["attempts_quiz", "attempts(quiz_id, question_id, correct)"], ["attempts_question", "attempts(question_id)"], ["attempts_ts", "attempts(ts)"], ["mistakes_question", "mistakes(question_id)"], ["quizzes_chat", "quizzes(chat_id)"]]) db.run(`CREATE INDEX IF NOT EXISTS ${name} ON ${on}`);
// Anki cards a sync should leave alone: gone=1 deleted here, gone=0 nothing to show, such as sound only
db.run("CREATE TABLE IF NOT EXISTS anki_skip(id INTEGER PRIMARY KEY, gone INT)");
// Which row of a linked Google Sheet a mistake came from
column("mistakes", "origin", "TEXT"); column("mistakes", "origin_hash", "TEXT");

export const now = () => Date.now();
export const uid = () => crypto.randomUUID().replace(/-/g, "").slice(0, 16);
export const getMeta = (k: string, d: string | null = null): string | null =>
  (db.query("SELECT value FROM meta WHERE key=?").get(k) as any)?.value ?? d;
export const setMeta = (k: string, v: string) =>
  db.query("INSERT INTO meta VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(k, v);

export const isoDay = (t: number | Date = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const dayStart = (t = Date.now()) => {
  const d = new Date(t);
  d.setHours(4, 0, 0, 0); // study days roll over at 4am, like Anki
  if (d.getTime() > t) d.setDate(d.getDate() - 1);
  return d.getTime();
};

// Turn free text into a safe FTS query
export function ftsQuery(q: string, op: "AND" | "OR" = "OR") {
  const words = q.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.filter((w) => w.length > 1 && !STOP.has(w)) ?? [];
  return words.slice(0, 12).map((w) => `"${w}"`).join(` ${op} `);
}
const STOP = new Set("the a an of and or in on to is are was were be for with how what why does do i me my it this that as by at from about explain".split(" "));
