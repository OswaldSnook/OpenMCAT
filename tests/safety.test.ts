// Things a student must never lose, and things nobody else may reach
import { afterAll, beforeEach, expect, test } from "bun:test";
import { chmodSync, existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
process.env.OPENMCAT_NO_SEED = "1"; process.env.OPENMCAT_DATA ??= mkdtempSync(join(tmpdir(), "omc-safety-"));
import { reset } from "./reset.ts";
const S = "../server/", { DATA, db, setMeta, getMeta, isoDay } = await import(S + "db.ts"), N = await import(S + "notes.ts"), C = await import(S + "cards.ts"), A = await import(S + "anki.ts"), V = await import(S + "visuals.ts"), P = await import(S + "practice.ts"), M = await import(S + "mistakes.ts"), B = await import(S + "backup.ts"), chat = await import(S + "chat.ts"), seeds = await import(S + "seed.ts"), { providers } = await import(S + "providers/index.ts"), { CORRECTED, WITHDRAWN } = await import("../content/corrections.ts");
beforeEach(reset);
const real = { ...providers }; afterAll(() => { Object.assign(providers, real); });
// A stand-in tutor: no AI is called
const tutor = (o: any) => { providers.claude = { id: "claude", name: "Claude", status: async () => ({ signedIn: true, installed: true }), models: async () => [], once: async () => ({}), run: async () => {}, ...o }; setMeta("provider", "claude"); };
const until = async (f: () => any) => { for (let i = 0; i < 400; i++) { if (f()) return; await Bun.sleep(5); } throw new Error("Waited too long"); };
const parts = (id: string) => chat.getChat(id).messages.at(-1).parts;
const say = (o: any) => chat.sendMessage({ text: "hi", provider: "claude", ...o }, () => "u").chat;
const textbook = (key: string, choices: string[], answer: number) => (db.query("INSERT INTO questions(key,source,category,stem,choices,answer,explanation) VALUES(?,'OpenStax College Physics','4A','Q',?,?,'') RETURNING id").get(key, JSON.stringify(choices), answer) as any).id as number;
const READ = { title: "AI title", category: "1A", body: "AI text", unclear: [], cards: [] };

test("a note deleted while it is being read stays deleted", async () => {
  let done: any; tutor({ once: () => new Promise((r) => (done = r)) });
  const n = N.saveNote({ title: "n" }), t = N.transcribe(n.id); await until(() => done); N.deleteNote(n.id); done(READ); await t;
  expect(N.listNotes()).toEqual([]); expect(() => N.saveNote({ id: n.id, body: "x" })).toThrow("deleted");
});
test("text typed before the handwriting is read is kept", async () => {
  let done: any; tutor({ once: () => new Promise((r) => (done = r)) });
  const n = N.saveNote({ title: "New photo note" }), t = N.transcribe(n.id); await until(() => done); N.saveNote({ id: n.id, body: "my words" }); done(READ); await t;
  expect(N.getNote(n.id)).toMatchObject({ title: "AI title", body: "my words\n\n---\n\nAI text", status: "ready" });
});
test("app updates and Anki imports keep cards the student reworded", () => {
  seeds.seed(false); const c = db.query("SELECT id FROM cards WHERE deck='High-yield' LIMIT 1").get() as any, other = db.query("SELECT id,back FROM cards WHERE deck='High-yield' LIMIT 1 OFFSET 1").get() as any;
  db.query("UPDATE cards SET back='mine',dirty=1 WHERE id=?").run(c.id); db.query("UPDATE cards SET back='old' WHERE id=?").run(other.id); setMeta("seed", "1"); seeds.seed(false);
  const back = (id: number) => (db.query("SELECT back FROM cards WHERE id=?").get(id) as any).back; expect(back(c.id)).toBe("mine"); expect(back(other.id)).toBe(other.back);
});
test("re-importing an Anki deck keeps edits made here", async () => {
  C.addCards("Z", [{ front: "f1", back: "b1" }, { front: "f2", back: "b2" }], "t"); const buf = new Uint8Array(await Bun.file(A.exportApkg("Z").path).arrayBuffer());
  db.run("UPDATE cards SET back='mine',dirty=1 WHERE front='f1'"); db.run("UPDATE cards SET back='old' WHERE front='f2'"); A.importApkg(buf);
  expect(db.query("SELECT back FROM cards WHERE deck='Z' ORDER BY front").all()).toEqual([{ back: "mine" }, { back: "b2" }]);
});
test("an odd picture name does not stop an Anki import", () => { expect(A.ankiToMd('<img src="100%.png">', (f: string) => `/images/${f}`)).toContain("100%.png"); });

test("a rating can be taken back", () => {
  const [id] = C.addCards("U", [{ front: "f", back: "b" }], "t"), row = () => db.query("SELECT due,state,fsrs FROM cards WHERE id=?").get(id), was = row();
  C.review(id, 1); const once = row(); C.review(id, 4); expect(C.undo("U").card.id).toBe(id); expect(row()).toEqual(once); C.undo(); expect(row()).toEqual(was); expect(C.counts("U").reviewed).toBe(0); expect(() => C.undo()).toThrow("no rating");
});
test("a rating already sent to Anki is not taken back", () => { const [id] = C.addCards("U", [{ front: "f", back: "b" }], "t"); C.review(id, 3); db.run("UPDATE reviews SET synced=1"); expect(() => C.undo()).toThrow("no rating"); });
test("decks with _ or % in the name stay apart", () => { C.addCards("a_b::x", [{ front: "1", back: "" }], "t"); C.addCards("aXb::x", [{ front: "2", back: "" }], "t"); expect(C.counts("a_b").fresh).toBe(1); });

test("a chat goes on after the AI forgot the session, with the conversation handed over", async () => {
  const calls: any[] = []; tutor({ run: async (o: any) => { calls.push(o); if (o.extId === "s1") throw new Error("No conversation found with session ID: s1"); o.on({ type: "text", text: `answer ${calls.length}` }); o.onExt(calls.length === 1 ? "s1" : "s2"); } });
  const id = say({ text: "what is Km?" }); await until(() => !chat.isRunning(id)); say({ chatId: id, text: "and Vmax?" }); await until(() => !chat.isRunning(id));
  expect(parts(id)).toEqual([{ type: "text", text: "answer 3" }]); expect(calls[1].text).toBe("and Vmax?"); expect(calls[2]).toMatchObject({ extId: null }); expect(calls[2].text).toContain("what is Km?"); expect(calls[2].text).toContain("answer 1"); expect(chat.getChat(id).ext_id).toBe("s2");
});
test("other errors are shown and not retried", async () => {
  let n = 0; tutor({ run: async (o: any) => { n++; o.onExt("s1"); if (n > 1) throw new Error("You have hit your limit"); o.on({ type: "text", text: "a" }); } });
  const id = say({}); await until(() => !chat.isRunning(id)); say({ chatId: id }); await until(() => !chat.isRunning(id)); expect(n).toBe(2); expect(parts(id)).toEqual([{ type: "error", text: "You have hit your limit" }]);
});
test("quitting mid-answer keeps the half that was written", async () => {
  let on: any; tutor({ run: (o: any) => new Promise<void>((ok) => { on = o.on; o.signal.addEventListener("abort", () => ok()); }) });
  const id = say({}); await until(() => on); on({ type: "text", text: "half" }); chat.stopAll();
  const saved = JSON.parse((db.query("SELECT parts FROM messages WHERE role='assistant'").get() as any).parts); expect(saved[0]).toEqual({ type: "text", text: "half" }); expect(saved[1].text).toContain("closed"); await until(() => !chat.isRunning(id));
});
test("an answer cut off by a crash says so", () => {
  db.run("INSERT INTO chats(id,created,updated) VALUES('c',1,1)"); const add = (id: string, parts: any, meta: string | null, t: number) => db.query("INSERT INTO messages(id,chat_id,role,parts,created,meta) VALUES(?,'c','assistant',?,?,?)").run(id, JSON.stringify(parts), t, meta);
  add("a", [{ type: "text", text: "done" }], "{}", 1); add("b", [{ type: "tool", id: "t", name: "x", status: "running" }], null, 2); chat.recoverChats(); chat.recoverChats();
  expect(chat.getChat("c").messages.map((m: any) => m.parts.length)).toEqual([1, 2]); expect(parts("c")[0].status).toBe("failed");
});

test("a backup brings everything back, and going back is itself undoable", () => {
  const [id] = C.addCards("B", [{ front: "f", back: "b" }], "t"); C.review(id, 3); N.saveNote({ title: "keep" }); setMeta("exam_date", "2027-05-01"); const b = B.backup("2026-01-01"); expect(statSync(join(DATA, "backups", b.name)).mode & 0o777).toBe(0o600);
  db.run("DELETE FROM cards"); db.run("DELETE FROM notes"); setMeta("exam_date", ""); N.saveNote({ title: "later" }); B.restore(b.name);
  expect(db.query("SELECT count(*) n FROM reviews").get()).toEqual({ n: 1 }); expect(N.listNotes().map((n: any) => n.title)).toEqual(["keep"]); expect(getMeta("exam_date")).toBe("2027-05-01"); expect(db.query("PRAGMA foreign_key_check").all()).toEqual([]);
  B.restore(B.listBackups().find((x: any) => x.kind === "Before a restore").name, false); expect(N.listNotes().map((n: any) => n.title)).toEqual(["later"]);
});
test("backups: old ones are thinned out, damaged or unknown ones refused", () => {
  for (let i = 1; i <= 28; i++) B.backup(`2025-02-${String(i).padStart(2, "0")}`); const daily = B.listBackups().filter((b: any) => b.kind === "Daily" && b.name.includes("2025-02")); expect(daily.length).toBeLessThanOrEqual(11); expect(daily.some((b: any) => b.name.includes("02-28"))).toBe(true);
  N.saveNote({ title: "safe" }); writeFileSync(join(DATA, "backups/OpenMCAT 2025-02-28.db.zst"), "not a database"); expect(() => B.restore("OpenMCAT 2025-02-28.db.zst")).toThrow("damaged"); expect(() => B.restore("../openmcat.db")).toThrow("no longer"); expect(N.listNotes().length).toBe(1);
});

test("corrected answer keys regrade old answers and keep what the student wrote", () => {
  const key = "osx-m42151-fs-id2713007", id = textbook(key, ["30 J", "29 J", "28 J", "27 J"], 2), q = (c: number) => { const z = P.createQuiz("q", [id]); return P.answer(z, id, c); };
  q(1); const wrote = q(1).mistake; M.updateMistake(wrote, { why: "I was sure" }); q(2); q(0); expect(M.listMistakes().length).toBe(3); setMeta("seed", "2"); seeds.seed(false);
  expect(db.query("SELECT choice,correct FROM attempts ORDER BY id").all()).toEqual([{ choice: 1, correct: 1 }, { choice: 1, correct: 1 }, { choice: 2, correct: 0 }, { choice: 0, correct: 0 }]);
  expect(M.listMistakes().map((m: any) => [m.my_answer, m.correct_answer, m.status]).sort()).toEqual([["29 J", "29 J", "Fixed"], ["30 J", "29 J", "Open"]]);
});
test("withdrawn questions leave open quizzes, practice and the redo queue", () => {
  const bad = textbook(WITHDRAWN[0], ["a", "b", "c"], 0), good = textbook("fine", ["a", "b", "c"], 0), z = P.createQuiz("q", [bad, good]); const old = P.createQuiz("old", [bad]); P.answer(old, bad, 1); db.run("UPDATE attempts SET ts=1"); setMeta("seed", "2"); seeds.seed(false);
  expect(P.getQuiz(z).questions.map((q: any) => q.id)).toEqual([good]); expect(P.redoQueue().due).toEqual([]); expect(P.pickQuestions({ category: "4A", count: 999 })).not.toContain(bad);
});
test("every correction points at a real answer", () => { for (const [k, c] of Object.entries(CORRECTED) as any) { expect(WITHDRAWN).not.toContain(k); expect([0, 1, 2, 3]).toContain(c.answer); } expect(new Set(WITHDRAWN).size).toBe(WITHDRAWN.length); });
test("a question the student removes stays away", () => { const id = textbook("x", ["a", "b"], 0), z = P.createQuiz("q", [id]); P.answer(z, id, 1); P.dropQuestion(id); expect(M.listMistakes()).toEqual([]); expect(P.mastery().find((m: any) => m.id === "4A").answered).toBe(0); expect(P.pickQuestions({ category: "4A", count: 5 })).toEqual([]); });
test("answers must belong to the quiz", () => { const a = textbook("a", ["a", "b"], 0), b = textbook("b", ["a", "b"], 0), z = P.createQuiz("q", [a]); expect(() => P.answer(z, b, 0)).toThrow("not in this quiz"); });

test("CSV export cannot run formulas, and reads back the same", async () => {
  for (const q of ['=HYPERLINK("http://x")', "@SUM(1)", "-cmd(1)", "-3.5 J", "'quoted'"]) M.logMistake({ question: q, category: "4A" }); const csv = await M.mistakesCsv();
  expect(csv).toContain("'=HYPERLINK"); expect(csv).toContain("'-cmd("); expect(csv).not.toContain("'-3.5");
  expect((await M.readSheet(new TextEncoder().encode(csv).buffer, "x.csv")).map((r: any) => r.question).sort()).toEqual(['=HYPERLINK("http://x")', "@SUM(1)", "-cmd(1)", "-3.5 J", "'quoted'"].sort());
});
test("days are written the same way whatever the Mac's language", () => { expect(isoDay(new Date(2026, 0, 5, 12))).toBe("2026-01-05"); });
test("scene check sees every module on an import line", () => { for (const x of ["import manim, os", "import numpy, subprocess", "import numpy as np, socket", "x = 1; import os"]) expect(V.checkCode(`${x}\nclass A(Scene): pass`)).toContain("Not allowed"); expect(V.checkCode("import numpy as np, math\nclass A(Scene): pass")).toBeNull(); });

test("the server answers only this app", async () => {
  const dir = mkdtempSync(join(tmpdir(), "omc-server-")), port = 21000 + Math.floor(Math.random() * 20000), key = "k".repeat(40), root = resolve(import.meta.dir, "..");
  const p = Bun.spawn([process.execPath, join(root, "server/index.ts")], { env: { ...process.env, PORT: String(port), OPENMCAT_DATA: dir, OPENMCAT_KEY: key, OPENMCAT_APP: "1", OPENMCAT_NO_SEED: "1" }, stdin: "pipe", stdout: "ignore", stderr: "ignore" });
  try {
    const u = `http://127.0.0.1:${port}`, k = { "x-openmcat-key": key }, get = (path: string, headers: any = {}, o: any = {}) => fetch(u + path, { headers, redirect: "manual", ...o }), code = async (...a: Parameters<typeof get>) => (await get(...a)).status;
    for (let i = 0; i < 400; i++) { try { if ((await code("/api/state", k)) === 200) break; } catch {} await Bun.sleep(25); }
    for (const path of ["/", "/api/state", "/api/events", "/images/x.jpg", "/?key=wrong"]) expect([path, await code(path)]).toEqual([path, 403]);
    const first = await get(`/?key=${key}`), cookie = first.headers.get("set-cookie")!; expect(first.status).toBe(302); expect(first.headers.get("location")).toBe("/"); expect(cookie).toContain("HttpOnly"); expect(cookie).toContain("SameSite=Strict"); expect(await code("/api/state", { cookie: cookie.split(";")[0] })).toBe(200);
    for (const h of [{ origin: "https://evil.example" }, { origin: "http://localhost:5173" }, { "sec-fetch-site": "cross-site" }, { "sec-fetch-site": "same-site" }, { host: "evil.example" }]) expect([h, await code("/api/state", { ...k, ...h })]).toEqual([h, 403]);
    expect(await code("/%E0%A4%A", k)).toBe(400); expect(await code(`/mcp/${"a".repeat(40)}/x`, k, { method: "POST", body: "{}" })).toBe(403);
    const nul = await get("/api/settings", { ...k, "content-type": "application/json" }, { method: "POST", body: "null" }); expect(nul.status).toBe(400); expect(await nul.json()).toEqual({ error: "Bad request" });
    const date = async (exam_date: string) => (await get("/api/settings", { ...k, "content-type": "application/json" }, { method: "POST", body: JSON.stringify({ exam_date, target_score: "515" }) })).status, saved = async () => ((await (await get("/api/state", k)).json()) as any).settings;
    for (const d of ["soon", "20270-04-10", "0027-04-10", "2027-13-45", "9999-12-31"]) expect([d, await date(d)]).toEqual([d, 400]); expect((await saved()).target_score).toBeNull();
    const next = `${new Date().getFullYear() + 1}-04-10`; expect(await date(next)).toBe(200); expect((await saved()).exam_date).toBe(next); expect(await date("")).toBe(200);
    const r = await get("/api/state", k); expect(r.headers.get("x-content-type-options")).toBe("nosniff"); expect(r.headers.get("cache-control")).toBe("no-store"); expect(existsSync(join(dir, "openmcat.db"))).toBe(true);
  } finally { p.kill(); await p.exited; }
}, 30000);
test("a damaged data file is set aside and the last backup comes back", async () => {
  const dir = mkdtempSync(join(tmpdir(), "omc-broken-")), run = (code: string) => { const p = Bun.spawnSync([process.execPath, "-e", code], { cwd: resolve(import.meta.dir, ".."), env: { ...process.env, OPENMCAT_DATA: dir, OPENMCAT_NO_SEED: "1" } }); return p.stdout.toString() + p.stderr.toString(); };
  run(`const N = await import("./server/notes.ts"), B = await import("./server/backup.ts"); N.saveNote({ title: "mine" }); B.backup()`);
  writeFileSync(join(dir, "openmcat.db"), "garbage ".repeat(2000)); for (const x of ["-wal", "-shm"]) if (existsSync(join(dir, `openmcat.db${x}`))) writeFileSync(join(dir, `openmcat.db${x}`), "");
  const out = run(`const D = await import("./server/db.ts"), B = await import("./server/backup.ts"), N = await import("./server/notes.ts"); console.log(!!D.damaged, (await import("node:fs")).existsSync(D.DATA + "/" + D.damaged)); B.restore(B.listBackups()[0].name, false); console.log(N.listNotes()[0].title)`);
  expect(out).toBe("true true\nmine\n");
}, 30000);

test("the tutor can use its tools while it answers, only in its own chat, and not afterwards", async () => {
  const dir = mkdtempSync(join(tmpdir(), "omc-tools-")), port = 21000 + Math.floor(Math.random() * 20000), root = resolve(import.meta.dir, ".."), fake = join(dir, "claude"), note = join(dir, "url");
  // Stands in for the claude program: calls a tool over the address it was given
  writeFileSync(fake, `#!/usr/bin/env bun
if (process.argv[2] === "auth") { console.log(JSON.stringify({ loggedIn: true, authMethod: "claude.ai", subscriptionType: "pro" })); process.exit(); }
const url = process.argv.join(" ").match(/http:\\/\\/127[^"\\\\ ]+/)[0]; await Bun.write(${JSON.stringify(note)}, url); await Bun.stdin.text();
const r = await fetch(url, { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "save_note", arguments: { title: "from the tutor", body: "x" } } }) }).then((r) => r.json());
const p = (o) => console.log(JSON.stringify(o)); p({ type: "system", subtype: "init", session_id: "s1" }); p({ type: "stream_event", event: { type: "content_block_start", content_block: { type: "text" } } }); p({ type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text: r.result.isError ? "refused" : "saved" } } }); p({ type: "result", result: "ok" });
`); chmodSync(fake, 0o755);
  const p = Bun.spawn([process.execPath, join(root, "server/index.ts")], { env: { ...process.env, PORT: String(port), OPENMCAT_DATA: dir, OPENMCAT_KEY: "secret-key", OPENMCAT_APP: "1", OPENMCAT_NO_SEED: "1", OPENMCAT_CLAUDE: fake }, stdin: "pipe", stdout: "ignore", stderr: "ignore" });
  try {
    const api = (path: string, body?: any) => fetch(`http://127.0.0.1:${port}/api${path}`, { method: body ? "POST" : "GET", headers: { "x-openmcat-key": "secret-key", "content-type": "application/json" }, body: body && JSON.stringify(body) }).then((r) => r.json()) as Promise<any>;
    for (let i = 0; i < 400; i++) { try { await api("/state"); break; } catch {} await Bun.sleep(25); }
    const { chat: id } = await api("/chats", { text: "save this", provider: "claude" }); let c: any; for (let i = 0; i < 400; i++) { c = await api(`/chats/${id}`); if (!c.running) break; await Bun.sleep(25); }
    expect(c.messages[1].parts.filter((x: any) => x.type === "text")).toEqual([{ type: "text", text: "saved" }]); expect((await api("/notes")).map((n: any) => n.title)).toEqual(["from the tutor"]);
    const url = readFileSync(note, "utf8"), call = (u: string) => fetch(u, { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "save_note", arguments: { title: "late", body: "x" } } }) });
    expect(((await (await call(url)).json()) as any).result.isError).toBe(true); expect((await call(url.replace(id, "otherchat"))).status).toBe(403); expect((await api("/notes")).length).toBe(1);
  } finally { p.kill(); await p.exited; }
}, 30000);

test("what the tutor sends is checked before it is used", async () => {
  const { TOOLS, fit, handleMcp } = await import("../server/tools.ts"), P = await import("../server/practice.ts"), of = (n: string) => TOOLS.find((t) => t.name === n)!.inputSchema;
  const q = { category: "1A", stem: "S", choices: ["a", "b", "c", "d"], answer: 0, explanation: "e" }, n = () => (db.query("SELECT (SELECT count(*) FROM questions)+(SELECT count(*) FROM passages)+(SELECT count(*) FROM quizzes) n").get() as any).n;
  const call = async (name: string, a: any) => (await handleMcp({ id: 1, method: "tools/call", params: { name, arguments: a } }, null, true)).result, was = n();
  // One bad question: a clear reason, and nothing left behind
  for (const [bad, why] of [[{ ...q, answer: 9 }, "0-based"], [{ ...q, stem: null }, 'Missing "questions.1.stem"'], [{ ...q, choices: "a, b" }, "must be a list"], [{ ...q, choices: ["a", {}, "c", "d"] }, "must be text"], [{ ...q, category: "Cooking" }, "must be one of"]] as any[]) {
    const r = await call("create_quiz", { title: "t", passage: { title: "p", body: "b", credit: "c" }, questions: [q, bad] }); expect(r.isError).toBe(true); expect(r.content[0].text).toContain(why); expect(n()).toBe(was);
  }
  expect((await call("create_quiz", { title: "t", passage: { title: "p", body: "b", credit: "c", figure: { kind: "bar", x_label: "x", y_label: "y", source: "s", series: [{ label: "a", points: "none" }] } }, questions: [q] })).isError).toBe(true); expect(n()).toBe(was);
  // Small slips are understood, and optional parts that do not fit are dropped
  expect(fit(of("create_flashcards"), { deck: 7, cards: JSON.stringify([{ front: 1, back: "b", category: "Cooking" }]) })).toEqual({ deck: "7", cards: [{ front: "1", back: "b" }] });
  expect(fit(of("log_mistake"), { category: "1a", question: "Q", reason: "calculation" })).toEqual({ category: "1A", question: "Q", reason: "Calculation" });
  expect(fit(of("show_interactive"), { title: "t", model: "titration", params: { pka: 4 } }).params).toEqual({ pka: 4 });
  for (const a of [null, [], "x", 5]) expect((await call("draw_diagram", a)).isError).toBe(true);
  expect(() => P.addQuestions([{ stem: "s", choices: ["1", "2", "3", "4", "5", "6"], answer: 0 }], "x")).toThrow("2 to 5");
});
test("going back to a backup forgets ratings made after it", async () => {
  const C = await import("../server/cards.ts"), [id] = C.addCards("Forget", [{ front: "f", back: "b" }], "t"); C.review(id, 3); C.forgetRatings(); expect(() => C.undo()).toThrow("no rating");
});
