import { createHmac, timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import { basename, join, normalize } from "node:path";
import { DATA, IMAGES, ROOT, VIDEOS, damaged, db, dayStart, getMeta, isoDay, now, setMeta, uid } from "./db.ts";
import { CATEGORIES, SECTIONS } from "../content/outline.ts";
import { AMINO_ACIDS, EQUATIONS } from "../content/originals.ts";
import { seed } from "./seed.ts";
import * as backups from "./backup.ts";
import { subscribe, emit } from "./bus.ts";
import * as lib from "./library.ts";
import * as cards from "./cards.ts";
import * as practice from "./practice.ts";
import * as mistakes from "./mistakes.ts";
import * as notes from "./notes.ts";
import * as anki from "./anki.ts";
import * as sync from "./sync.ts";
import * as visuals from "./visuals.ts";
import * as chat from "./chat.ts";
import { sampleChat } from "./sample.ts";
import { MODELS, handleMcp } from "./tools.ts";
import { providers } from "./providers/index.ts";
import { codexUsage, stopCodex } from "./providers/codex.ts";
import { withData } from "./molecules.ts";
import * as plan from "./plan.ts";
import { PERCENTILE_SOURCE, sectionPercentile, totalPercentile } from "../content/percentiles.ts";
import { startPhone, stopPhone } from "./phone.ts";
import { install, openAnki, setupStatus, stopSetup } from "./setup.ts";

const PORT = Number(process.env.PORT ?? 4600), DIST = join(ROOT, "web/dist"), MCP_TOKEN = uid() + uid();
const HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`, ...(process.env.OPENMCAT_APP ? [] : ["localhost:5173"])]);
// The Mac app picks a new key at every launch, so other accounts on a shared Mac cannot read this port. Programs we start never see it.
const KEY = process.env.OPENMCAT_KEY ?? ""; delete process.env.OPENMCAT_KEY;
const same = (a: string, b: string) => Buffer.byteLength(a) === Buffer.byteLength(b) && timingSafeEqual(new TextEncoder().encode(a), new TextEncoder().encode(b));
const allowed = (req: Request) => !KEY || same(req.headers.get("x-openmcat-key") ?? "", KEY) || (req.headers.get("cookie") ?? "").split(/;\s*/).some((c) => c.startsWith("openmcat=") && same(c.slice(9), KEY));
const mcpToken = (chat: string) => createHmac("sha256", MCP_TOKEN).update(chat).digest("hex").slice(0, 40); // the tutor of one chat cannot reach another
let notice: string | null = null;
if (damaged) {
  const back = backups.listBackups().find((b) => { try { backups.restore(b.name, false); return true; } catch { return false; } });
  notice = `Your study data file was damaged. ${back ? `OpenMCAT went back to the copy from ${new Date(back.at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}.` : "There was no backup to go back to."} The damaged file is kept as ${damaged} in the data folder.`;
}
seed(); visuals.recoverRenders(); chat.recoverChats(); mistakes.watchBook();
setTimeout(backups.dailyBackup, 5000); setInterval(backups.dailyBackup, 36e5);
db.run("UPDATE notes SET status='failed: OpenMCAT closed before this finished.' WHERE status='reading'");
subscribe((e) => { if (e.type === "tool-result") chat.attachResult(e.chat, e.tool, e.result, e.args); });

const SETTINGS = ["exam_date", "target_score", "new_per_day", "provider", "share_openstax", "theme", "look", "onboarded", "study_days", "hours_per_day", "exam_tentative", "start_hidden"];
const file = async (f: File | null | string) => { if (!f || typeof f === "string") throw new Error("Choose a file first."); return f; };
const need = <T>(x: T | null | undefined): T => { if (x == null) throw Object.assign(new Error("Not found"), { status: 404 }); return x; };
const sheet = (body: any, name: string, type: string) => new Response(body, { headers: { "content-type": type, "content-disposition": `attachment; filename="${name.replace(/[^\w .-]/g, "_")}"` } });

function today() {
  const start = dayStart(), days: any[] = [];
  const count = (t: string) => { const q = db.query(`SELECT count(*) n FROM ${t} WHERE ts>=? AND ts<?`); return (s: number, e: number) => (q.get(s, e) as any).n as number; }, r = count("reviews"), a = count("attempts"), mastery = practice.mastery();
  for (let i = 83; i >= 0; i--) { const d = new Date(start); d.setDate(d.getDate() - i); const s = d.getTime(); d.setDate(d.getDate() + 1); const e = d.getTime(); days.push({ day: isoDay(s), cards: r(s, e), questions: a(s, e) }); }
  // Any number of days back, not only the ones on the calendar. Today does not break it before it is over.
  let streak = 0; for (let i = 0; ; i++) { const s = new Date(start); s.setDate(s.getDate() - i); const e = new Date(s); e.setDate(e.getDate() + 1); if (r(+s, +e) + a(+s, +e)) streak++; else if (i) break; }
  const day = isoDay(start), focus = (db.query("SELECT coalesce(sum(minutes),0) n FROM focus WHERE ts>=?").get(start) as any).n;
  const one = (q: string) => (db.query(q).get() as any).n as number;
  const start_ = { asked: one("SELECT count(*) n FROM messages WHERE role='user' AND coalesce(meta,'') NOT LIKE '%sample%'"), cards: one("SELECT count(*) n FROM reviews"), questions: one("SELECT count(*) n FROM attempts"), linked: JSON.parse(getMeta("anki_decks") ?? "[]").length > 0 || mistakes.linkedSheets().length > 0 || one("SELECT count(*) n FROM decks WHERE source LIKE 'anki%'") > 0 };
  return { start: start_, day, left: plan.daysLeft(), plan: plan.getPlan(day, day)[0] ?? null, redo: practice.redoQueue().due.length, focus, cards: cards.counts(), mastery, weak: practice.weakTopics(4, mastery), days, streak, openMistakes: (db.query("SELECT count(*) n FROM mistakes WHERE status!='Fixed'").get() as any).n };
}

const state = () => ({ sections: SECTIONS, categories: CATEGORIES, modes: Object.entries(chat.MODES).map(([id, m]) => ({ id, name: m.name, about: m.about })), settings: Object.fromEntries(SETTINGS.map((k) => [k, getMeta(k)])), reasons: mistakes.REASONS, statuses: mistakes.STATUSES, manim: visuals.manimReady(), library: db.query("SELECT source,count(*) n FROM sections GROUP BY 1").all(), models: Object.keys(MODELS), notice });

// Account checks and plan limits ask other programs and take seconds. The page starts with the last answer and swaps in the new one.
const remember = (k: string, v: any) => { setMeta(`last_${k}`, JSON.stringify(v)); return v; };
const last = (k: string) => { try { return JSON.parse(getMeta(`last_${k}`) ?? "null"); } catch { return null; } };
function boot() {
  const u = last("usage"), p = last("providers"), data: any = { "/state": state(), "/chats": chat.listChats(), "/today": today() };
  if (p) data["/providers"] = p; if (u?.windows?.every((w: any) => w.resets > now())) data["/usage"] = u;
  return `<script type="application/json" id="boot">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}

type Ctx = { req: Request; url: URL; p: string[]; body: () => Promise<any>; form: () => Promise<FormData> };
const routes: [string, RegExp, (c: Ctx) => any][] = [
  ["GET", /^\/state$/, state],
  ["POST", /^\/settings$/, async (c) => { const b = await c.body(), d = b.exam_date, far = now() + 5 * 366 * 864e5; if (d && !(/^\d{4}-\d\d-\d\d$/.test(d) && +new Date(`${d}T12:00`) > 0 && +new Date(`${d}T12:00`) < far)) throw new Error("Choose an exam date in the next five years."); for (const [k, v] of Object.entries(b)) if (SETTINGS.includes(k)) setMeta(k, String(v ?? "")); emit({ type: "state" }); return {}; }],
  ["GET", /^\/today$/, today],
  ["GET", /^\/plan$/, () => plan.getPlan()], ["POST", /^\/plan$/, () => { plan.buildPlan(); emit({ type: "plan" }); return {}; }],
  ["PATCH", /^\/plan$/, async (c) => { const b = await c.body(); plan.setDone(String(b.day), String(b.key), !!b.done); emit({ type: "plan" }); return {}; }],
  ["POST", /^\/confidence$/, async (c) => { const b = await c.body(); if (!CATEGORIES.some((x) => x.id === b.category)) throw new Error("No such topic"); b.level ? db.query("INSERT OR REPLACE INTO confidence VALUES(?,?,?)").run(b.category, Math.max(1, Math.min(3, +b.level)), now()) : db.query("DELETE FROM confidence WHERE category=?").run(b.category); emit({ type: "progress" }); return {}; }],
  ["GET", /^\/scores$/, () => ({ source: PERCENTILE_SOURCE, skills: practice.bySkill(), rows: (db.query("SELECT * FROM scores ORDER BY date").all() as any[]).map((r) => { const total = r.cp + r.cars + r.bb + r.ps; return { ...r, total, pct: totalPercentile(total), pcts: { cp: sectionPercentile("CP", r.cp), cars: sectionPercentile("CARS", r.cars), bb: sectionPercentile("BB", r.bb), ps: sectionPercentile("PS", r.ps) } }; }), target: +(getMeta("target_score") || 0) || null, targetPct: totalPercentile(+(getMeta("target_score") || 0)) })],
  ["POST", /^\/scores$/, async (c) => { const b = await c.body(), v = [b.cp, b.cars, b.bb, b.ps].map(Number); if (v.some((n) => !Number.isInteger(n) || n < 118 || n > 132)) throw new Error("Section scores go from 118 to 132."); if (!/^\d{4}-\d\d-\d\d$/.test(b.date ?? "")) throw new Error("Choose a date."); db.query("INSERT OR REPLACE INTO scores VALUES(?,?,?,?,?,?,?)").run(b.id || uid(), b.date, String(b.name || "Practice exam").slice(0, 80), ...v); emit({ type: "progress" }); return {}; }],
  ["DELETE", /^\/scores\/(\w+)$/, (c) => { db.query("DELETE FROM scores WHERE id=?").run(c.p[0]); emit({ type: "progress" }); return {}; }],
  ["POST", /^\/focus$/, async (c) => { const m = Math.round(+(await c.body()).minutes); if (m > 0 && m <= 240) db.query("INSERT INTO focus(minutes,ts) VALUES(?,?)").run(m, now()); emit({ type: "progress" }); return {}; }],
  ["GET", /^\/usage$/, async () => remember("usage", await codexUsage())],
  ["GET", /^\/providers$/, async () => remember("providers", await Promise.all(Object.values(providers).map(async (p) => { const s = await p.status(); return { ...s, name: p.name, models: s.signedIn ? await p.models().catch(() => []) : [] }; })))],
  ["POST", /^\/providers\/(\w+)\/(login|logout)$/, async (c) => need(providers[c.p[0]])[c.p[1] as "login"]()],
  ["GET", /^\/chats$/, chat.listChats], ["GET", /^\/chats\/(\w+)$/, (c) => need(chat.getChat(c.p[0]))],
  ["POST", /^\/chats$/, async (c) => chat.sendMessage(await c.body(), (id) => `http://127.0.0.1:${PORT}/mcp/${mcpToken(id)}/${id}`)],
  ["POST", /^\/chats\/(\w+)\/stop$/, (c) => { chat.stopChat(c.p[0]); return {}; }],
  ["POST", /^\/chats\/sample$/, sampleChat],
  ["PATCH", /^\/chats\/(\w+)$/, async (c) => { const b = await c.body(); if (b.title) db.query("UPDATE chats SET title=? WHERE id=?").run(String(b.title).slice(0, 120), c.p[0]); if (b.pinned != null) db.query("UPDATE chats SET pinned=? WHERE id=?").run(b.pinned ? 1 : 0, c.p[0]); emit({ type: "chats" }); return {}; }],
  ["DELETE", /^\/chats\/(\w+)$/, (c) => { chat.deleteChat(c.p[0]); return {}; }],
  ["GET", /^\/library$/, () => db.query("SELECT id,source,book,chapter,title,category FROM sections ORDER BY source,book,ord").all()],
  ["GET", /^\/library\/search$/, (c) => lib.searchLibrary(c.url.searchParams.get("q") ?? "", { limit: 40 })],
  ["GET", /^\/library\/(\d+)$/, (c) => need(lib.getSection(+c.p[0]))],
  ["GET", /^\/reference$/, () => ({ equations: EQUATIONS, aminoAcids: AMINO_ACIDS })],
  ["GET", /^\/decks$/, cards.listDecks],
  ["PATCH", /^\/decks$/, async (c) => { const b = await c.body(); db.query("UPDATE decks SET active=? WHERE name=?").run(b.active ? 1 : 0, String(b.name ?? "")); return {}; }],
  ["DELETE", /^\/decks$/, async (c) => { sync.deleteCards({ deck: String((await c.body()).name ?? "") }); return {}; }],
  ["GET", /^\/cards$/, (c) => db.query("SELECT id,deck,front,back,type,category,due,state,suspended FROM cards WHERE deck=? AND (front LIKE ? OR back LIKE ?) ORDER BY id LIMIT 500").all(c.url.searchParams.get("deck") ?? "", ...Array(2).fill(`%${c.url.searchParams.get("q") ?? ""}%`))],
  ["GET", /^\/cards\/next$/, (c) => cards.nextCard(c.url.searchParams.get("deck") || null)],
  ["GET", /^\/cards\/ids$/, (c) => (c.url.searchParams.get("ids") ?? "").split(",").slice(0, 60).map((i) => db.query("SELECT id,deck,front,back,type FROM cards WHERE id=?").get(+i)).filter(Boolean)],
  ["POST", /^\/cards$/, async (c) => { const b = await c.body(); return { added: cards.addCards(b.deck, b.cards, "Me").length }; }],
  ["PATCH", /^\/cards\/(\d+)$/, async (c) => { const b = await c.body(); const cur = need(db.query("SELECT * FROM cards WHERE id=?").get(+c.p[0]) as any); db.query("UPDATE cards SET front=?,back=?,dirty=max(dirty,?),suspended=? WHERE id=?").run(b.front ?? cur.front, b.back ?? cur.back, b.front != null || b.back != null ? 1 : 0, b.suspended == null ? cur.suspended : b.suspended ? 1 : 0, cur.id); return {}; }],
  ["DELETE", /^\/cards\/(\d+)$/, (c) => { sync.deleteCards({ id: +c.p[0] }); return {}; }],
  ["POST", /^\/cards\/(\d+)\/review$/, async (c) => { cards.review(+c.p[0], (await c.body()).rating); return {}; }],
  ["POST", /^\/cards\/undo$/, async (c) => { const r = cards.undo((await c.body()).deck || null); emit({ type: "progress" }); return r; }],
  ["GET", /^\/backups$/, backups.listBackups], ["POST", /^\/backups$/, () => backups.backup()],
  ["POST", /^\/backups\/restore$/, async (c) => { const b = await c.body(); if (chat.isRunning()) throw new Error("Wait for the tutor to finish, or stop it first."); if (sync.syncing()) throw new Error("Wait for the Anki sync to finish."); backups.restore(String(b.name)); cards.forgetRatings(); seed(); chat.recoverChats(); mistakes.scheduleWrite(); return {}; }],
  ["POST", /^\/notice$/, () => { notice = null; return {}; }],
  ["DELETE", /^\/questions\/(\d+)$/, (c) => { practice.dropQuestion(+c.p[0]); emit({ type: "progress" }); return {}; }],
  ["GET", /^\/anki$/, sync.ankiStatus], ["POST", /^\/anki\/sync$/, async () => { const r = await sync.syncAnki(); emit({ type: "progress" }); return r; }],
  ["POST", /^\/anki\/key$/, async (c) => { setMeta("anki_key", String((await c.body()).key ?? "").trim()); return sync.ankiStatus(); }],
  ["POST", /^\/uworld$/, async (c) => { const b = await c.body(), r = await sync.uworld(String(b.text ?? ""), !!b.apply, !!b.log); if (b.apply) emit({ type: "progress" }); return r; }],
  ["POST", /^\/anki\/import$/, async (c) => anki.importApkg(new Uint8Array(await (await file((await c.form()).get("file") as any)).arrayBuffer()))],
  ["GET", /^\/anki\/export$/, (c) => { const r = anki.exportApkg(c.url.searchParams.get("deck") || null); return sheet(Bun.file(r.path), basename(r.path), "application/octet-stream"); }],
  ["POST", /^\/anki\/pull$/, async (c) => { const r = await sync.pullDeck(String((await c.body()).deck)); emit({ type: "progress" }); return r; }], ["POST", /^\/anki\/unlink$/, async (c) => { sync.unlinkDeck(String((await c.body()).deck)); return {}; }],
  ["GET", /^\/quizzes$/, () => (db.query("SELECT z.*, (SELECT count(*) FROM attempts a WHERE a.quiz_id=z.id) done, (SELECT coalesce(sum(correct),0) FROM attempts a WHERE a.quiz_id=z.id) ok FROM quizzes z ORDER BY created DESC LIMIT 60").all() as any[]).map(({ question_ids, state, ...z }) => ({ ...z, total: JSON.parse(question_ids).length }))],
  ["GET", /^\/quizzes\/(\w+)$/, (c) => { const z = need(practice.getQuiz(c.p[0])), done = new Set(z.attempts.map((a: any) => a.question_id)); return { ...z, questions: z.questions.map((q: any) => (done.has(q.id) && (z.mode !== "exam" || z.finished) ? q : { ...q, answer: null, explanation: null })) }; }],
  ["POST", /^\/quizzes$/, async (c) => { const b = await c.body(); if (b.redo) { const r = practice.redoQueue(); if (!r.due.length) throw new Error(r.waiting ? `Nothing is due yet. ${r.waiting} missed or unsure ${r.waiting === 1 ? "question comes" : "questions come"} back later.` : "No missed questions yet."); return { id: practice.createQuiz("Redo missed questions", r.due.slice(0, 20)) }; } const ids = practice.pickQuestions({ category: b.category, section: b.section, weak: b.weak, passages: !!b.passages || !!b.timed, mixed: !!b.timed, count: Math.min(Math.max(1, +b.count || 10), 60) }); if (!ids.length) throw new Error("No questions for that choice yet. Ask the tutor to write some."); return { id: practice.createQuiz(b.title || "Practice", ids, null, b.timed ? Math.max(1, Math.round(ids.length * (b.category === "CARS" ? 90 / 53 : 95 / 59))) : null) }; }],
  ["PATCH", /^\/quizzes\/(\w+)$/, async (c) => { practice.saveState(c.p[0], await c.body()); return {}; }],
  ["POST", /^\/quizzes\/(\w+)\/submit$/, async (c) => { practice.submitExam(c.p[0], await c.body()); emit({ type: "progress" }); return {}; }],
  ["POST", /^\/quizzes\/(\w+)\/answer$/, async (c) => { const b = await c.body(); const r = practice.answer(c.p[0], b.question, b.choice, b.ms, !!b.unsure); emit({ type: "progress" }); return r; }],
  ["GET", /^\/bank$/, () => db.query("SELECT category,count(*) n FROM questions WHERE off=0 GROUP BY 1").all()],
  ["GET", /^\/mistakes$/, (c) => c.url.searchParams.has("question") ? { rows: db.query("SELECT * FROM mistakes WHERE question_id=? ORDER BY updated DESC").all(+c.url.searchParams.get("question")!) } : ({ rows: mistakes.listMistakes(), workbook: mistakes.bookPath(), ...mistakes.bookState, sheets: mistakes.linkedSheets(), fields: mistakes.IMPORT_FIELDS })],
  ["POST", /^\/mistakes$/, async (c) => mistakes.logMistake(await c.body())],
  ["PATCH", /^\/mistakes\/(\w+)$/, async (c) => need(mistakes.updateMistake(c.p[0], await c.body()))],
  ["DELETE", /^\/mistakes\/(\w+)$/, (c) => { mistakes.deleteMistake(c.p[0]); return {}; }],
  ["POST", /^\/mistakes\/import$/, async (c) => { const d = await c.form(), f = await file(d.get("file") as any), m = d.get("map"); return mistakes.importMistakes(await f.arrayBuffer(), f.name, m ? JSON.parse(String(m)) : undefined); }],
  ["POST", /^\/mistakes\/google$/, async (c) => { const b = await c.body(); return mistakes.importGoogleSheet(String(b.link ?? ""), b.map); }],
  ["POST", /^\/mistakes\/google\/refresh$/, async (c) => { const r = await mistakes.refreshSheets(Number((await c.body()).maxAge) || 0); if (r.added || r.updated) emit({ type: "progress" }); return r; }], ["DELETE", /^\/mistakes\/google\/([\w-]+)$/, (c) => { mistakes.unlinkSheet(c.p[0]); return {}; }],
  ["POST", /^\/mistakes\/open$/, async () => { await mistakes.flushBook(); if (mistakes.bookState.error) throw new Error(mistakes.bookState.error); Bun.spawn(["open", mistakes.bookPath()]); return {}; }],
  ["GET", /^\/mistakes\/export$/, async (c) => c.url.searchParams.get("as") === "csv"
    ? sheet(await mistakes.mistakesCsv(), "OpenMCAT Mistakes.csv", "text/csv") : sheet(await (await mistakes.buildWorkbook()).xlsx.writeBuffer(), "OpenMCAT Mistakes.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")],
  ["GET", /^\/notes$/, notes.listNotes], ["GET", /^\/notes\/(\w+)$/, (c) => need(notes.getNote(c.p[0]))],
  ["POST", /^\/notes$/, async (c) => notes.saveNote(await c.body())], ["DELETE", /^\/notes\/(\w+)$/, (c) => { notes.deleteNote(c.p[0]); return {}; }],
  ["POST", /^\/notes\/photos$/, async (c) => { const images: string[] = []; for (const f of (await c.form()).getAll("photos").slice(0, 10)) images.push(await notes.saveImage(await (await file(f as any)).arrayBuffer())); if (!images.length) throw new Error("Choose a photo first."); const n = notes.saveNote({ title: "New photo note", images, status: "reading" }); notes.transcribe(n.id); return n; }],
  ["POST", /^\/notes\/(\w+)\/(transcribe|cards)$/, (c) => { if (c.p[1] === "cards") return { added: notes.addSuggested(c.p[0]) }; notes.transcribe(c.p[0]); return {}; }],
  ["POST", /^\/images$/, async (c) => ({ url: await notes.saveImage(await (await file((await c.form()).get("file") as any)).arrayBuffer()) })],
  ["POST", /^\/phone$/, startPhone], ["DELETE", /^\/phone$/, () => { stopPhone(); return {}; }],
  ["GET", /^\/setup$/, setupStatus], ["POST", /^\/setup\/anki\/open$/, openAnki], ["POST", /^\/setup\/(\w+)$/, (c) => install(c.p[0])],
  ["GET", /^\/structure$/, (c) => withData(Object.fromEntries(["ref", "name", "smiles", "pdb_id", "kind"].map((k) => [k, c.url.searchParams.get(k) ?? undefined])))],
  ["GET", /^\/visuals$/, () => ({ gallery: visuals.gallery(), mine: visuals.listVisuals() })], ["GET", /^\/visuals\/(\w+)$/, (c) => need(visuals.getVisual(c.p[0]))],
  ["DELETE", /^\/visuals\/(\w+)$/, (c) => { db.query("DELETE FROM visuals WHERE id=?").run(c.p[0]); return {}; }],
];

const TYPES: Record<string, string> = { html: "text/html; charset=utf-8", js: "text/javascript", css: "text/css", svg: "image/svg+xml", woff2: "font/woff2", woff: "font/woff", png: "image/png", json: "application/json", pdb: "text/plain" };
const server = Bun.serve({
  hostname: "127.0.0.1", port: PORT, idleTimeout: 255, maxRequestBodySize: 1.5e9,
  development: false,
  error(e) { console.error(e); return Response.json({ error: "Something went wrong" }, { status: 500 }); },
  async fetch(req) {
    const r = await handle(req), set = (k: string, v: string) => { if (!r.headers.has(k)) r.headers.set(k, v); };
    set("x-content-type-options", "nosniff"); set("cross-origin-resource-policy", "same-origin"); set("referrer-policy", "no-referrer"); set("cache-control", "no-store");
    return r;
  },
});
async function handle(req: Request): Promise<Response> {
    const url = new URL(req.url); let path: string;
    try { path = decodeURIComponent(url.pathname); } catch { return new Response("Bad request", { status: 400 }); }
    // Block DNS rebinding and other websites from calling the local server
    if (!HOSTS.has(req.headers.get("host") ?? "")) return new Response("Forbidden", { status: 403 });
    const origin = req.headers.get("origin");
    if (origin && !HOSTS.has(origin.replace(/^https?:\/\//, ""))) return new Response("Forbidden", { status: 403 });
    if (!/^(same-origin|none)$/.test(req.headers.get("sec-fetch-site") ?? "none")) return new Response("Forbidden", { status: 403 });
    const mcp = path.match(/^\/mcp\/(\w+)\/(\w+)$/);
    if (mcp) {
      if (!same(mcp[1], mcpToken(mcp[2])) || origin) return new Response("Forbidden", { status: 403 });
      if (req.method !== "POST") return new Response("", { status: 405 });
      server.timeout(req, 0);
      const q: any = await req.json().catch(() => null); if (!q || typeof q !== "object") return new Response("Bad request", { status: 400 });
      const r = await handleMcp(q, mcp[2], chat.isRunning(mcp[2]));
      return r ? Response.json(r) : new Response("", { status: 202 });
    }
    if (KEY && path === "/" && same(url.searchParams.get("key") ?? "", KEY)) return new Response(null, { status: 302, headers: { location: "/", "set-cookie": `openmcat=${KEY}; Path=/; HttpOnly; SameSite=Strict` } });
    if (!allowed(req)) return new Response("Open this in the OpenMCAT app.", { status: 403 });
    if (path === "/api/events") {
      server.timeout(req, 0);
      let off = () => {}, beat: Timer;
      return new Response(new ReadableStream({ start(c) { const w = (s: string) => { try { c.enqueue(new TextEncoder().encode(s)); } catch { off(); } }; off = subscribe((e) => e.type !== "tool-result" && w(`data: ${JSON.stringify(e)}\n\n`)); beat = setInterval(() => w(": ok\n\n"), 25000); w(": hi\n\n"); }, cancel() { off(); clearInterval(beat); } }), { headers: { "content-type": "text/event-stream", "cache-control": "no-cache" } });
    }
    if (path.startsWith("/api/")) {
      if (req.method !== "GET" && !/json|multipart/.test(req.headers.get("content-type") ?? "")) return Response.json({ error: "Bad request" }, { status: 415 });
      if (req.method !== "GET" && /multipart/.test(req.headers.get("content-type")!) && !origin) return Response.json({ error: "Bad request" }, { status: 403 });
      const sub = path.slice(4);
      for (const [m, re, fn] of routes) {
        const x = m === req.method && sub.match(re); if (!x) continue;
        try { const r = await fn({ req, url, p: x.slice(1), body: async () => { const b: any = await req.json().catch(() => null); if (!b || typeof b !== "object") throw new Error("Bad request"); return b; }, form: () => req.formData() as any }); return r instanceof Response ? r : Response.json(r ?? {}); }
        catch (e: any) { if (!e.status) console.error(m, sub, e.message); return Response.json({ error: e.message ?? "Something went wrong", ...(e.columns && { columns: e.columns, sample: e.sample, guess: e.guess }) }, { status: e.status ?? 400 }); }
      }
      return Response.json({ error: "Not found" }, { status: 404 });
    }
    const media = path.match(/^\/(images|videos)\/([\w.-]+)$/);
    if (media) { const f = join(media[1] === "images" ? IMAGES : VIDEOS, media[2]); return existsSync(f) ? ranged(req, f) : new Response("Not found", { status: 404 }); }
    if (path.startsWith("/assets/") && !existsSync(join(DIST, normalize(path)))) return new Response("Not found", { status: 404 });
    const f = join(DIST, normalize(path)), hit = path !== "/" && f.startsWith(DIST) && existsSync(f) ? f : join(DIST, "index.html");
    if (!existsSync(hit)) return new Response("Run `bun run build` first.", { status: 503 });
    const asset = /\/assets\//.test(hit);
    return new Response(/\.html$/.test(hit) ? (await Bun.file(hit).text()).replace('<div id="root">', () => `${boot()}<div id="root">`) : Bun.file(hit), { headers: { "content-type": TYPES[hit.split(".").pop()!] ?? "application/octet-stream", "cache-control": asset ? "public, max-age=31536000, immutable" : "no-cache", "x-frame-options": "DENY", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://raw.githubusercontent.com; media-src 'self' blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'" } });
}
function ranged(req: Request, path: string) { // Safari needs byte ranges to play video
  const f = Bun.file(path), r = req.headers.get("range")?.match(/bytes=(\d*)-(\d*)/), h = { "content-type": f.type, "accept-ranges": "bytes", "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff" };
  if (!r) return new Response(f, { headers: h });
  const a = r[1] ? +r[1] : Math.max(0, f.size - +r[2]), b = r[1] && r[2] ? Math.min(+r[2], f.size - 1) : f.size - 1;
  if (a > b) return new Response("", { status: 416 });
  return new Response(f.slice(a, b + 1), { status: 206, headers: { ...h, "content-range": `bytes ${a}-${b}/${f.size}` } });
}
const quit = () => { chat.stopAll(); stopPhone(); stopCodex(); stopSetup(); process.exit(0); };
// The Mac app holds our stdin open. When it goes away, so do we.
if (process.env.OPENMCAT_APP) (async () => { try { for await (const _ of Bun.stdin.stream()); } catch {} quit(); })();
process.on("SIGINT", quit); process.on("SIGTERM", quit);
console.log(`OpenMCAT is running at http://localhost:${PORT}`);
