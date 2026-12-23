// Syncing with Anki, against a stand-in for the AnkiConnect add-on. The real Anki is never called.
import { afterAll, beforeEach, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { strToU8, unzipSync, zipSync } from "fflate";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.OPENMCAT_NO_SEED = "1"; process.env.OPENMCAT_DATA ??= mkdtempSync(join(tmpdir(), "omc-sync-"));
import { reset } from "./reset.ts";
const S = "../server/", { db, getMeta, setMeta } = await import(S + "db.ts"), C = await import(S + "cards.ts"), A = await import(S + "anki.ts"), Y = await import(S + "sync.ts"), B = await import(S + "backup.ts");

const bytes = (path: string) => new Uint8Array(readFileSync(path)), DAY = 864e5, real = globalThis.fetch; afterAll(() => { globalThis.fetch = real; });
// What Anki holds: cards by id with their reviews, and the package it would export
let box: { cards: Map<number, { deck: string; off?: boolean; revs: { id: number; ease: number; type: number }[] }>; pack: Uint8Array | null; calls: { action: string; params: any }[]; dead: string | null; hook: Record<string, (p: any) => void> };
const did = (a: string) => box.calls.filter((c) => c.action === a), one = (sql: string, ...v: any[]) => db.query(sql).get(...v) as any;
const answer = (action: string, p: any): any => {
  const ids = (f: (c: any, id: number) => boolean) => [...box.cards].filter(([id, c]) => f(c, id)).map(([id]) => id);
  switch (action) {
    case "deckNames": return [...new Set([...box.cards.values()].map((c) => c.deck))];
    case "findCards": { const q = p.query as string, cids = /cid:([\d,]+)/.exec(q)?.[1].split(",").map(Number), deck = /^deck:"(.*)"$/.exec(q)?.[1]; return ids((c, id) => (!cids || cids.includes(id)) && (!deck || c.deck === deck) && (!/is:suspended/.test(q) || !!c.off) && (!/^rated:/.test(q) || c.revs.length > 0)); }
    case "exportPackage": writeFileSync(p.path, box.pack!); return true;
    case "importPackage": { const z = unzipSync(bytes(p.path)), f = join(mkdtempSync(join(tmpdir(), "omc-in-")), "c.db"); writeFileSync(f, z["collection.anki2"]); const d = new Database(f); for (const c of d.query("SELECT id FROM cards").all() as any[]) box.cards.set(c.id, { deck: "Mine", revs: [] }); d.close(); return true; }
    case "cardsToNotes": return p.cards.filter((c: number) => box.cards.has(c)).map((c: number) => c + 1);
    case "answerCards": return p.answers.map((a: any) => { const c = box.cards.get(a.cardId); if (!c) return false; c.revs.push({ id: Date.now() + c.revs.length, ease: a.ease, type: 1 }); return true; });
    case "getReviewsOfCards": return Object.fromEntries(p.cards.map((c: number) => [c, box.cards.get(c)?.revs ?? []]));
    case "unsuspend": for (const c of p.cards) box.cards.get(c)!.off = false; return true;
    default: return null;
  }
};
beforeEach(async () => {
  await reset(); box = { cards: new Map(), pack: null, calls: [], dead: null, hook: {} };
  globalThis.fetch = (async (url: any, o: any) => {
    if (!String(url).startsWith("http://127.0.0.1:8765")) throw new Error(`Unexpected request to ${url}`);
    const { action, params } = JSON.parse(o.body); if (box.dead === action) throw new Error("connection refused");
    box.calls.push({ action, params }); box.hook[action]?.(params); return Response.json({ result: answer(action, params), error: null });
  }) as any;
});
// A deck as Anki would export it. `edit` changes the collection before it is packed.
function deck(name: string, fronts: string[], edit?: (d: Database) => void) {
  const made = C.addCards(name, fronts.map((front) => ({ front, back: "b" })), "t"), z = unzipSync(bytes(A.exportApkg(null, made).path)); for (const id of made) db.query("DELETE FROM cards WHERE id=?").run(id); db.query("DELETE FROM decks WHERE name=?1 AND NOT EXISTS(SELECT 1 FROM cards WHERE deck=?1)").run(name);
  const f = join(mkdtempSync(join(tmpdir(), "omc-deck-")), "c.db"); writeFileSync(f, z["collection.anki2"]); const d = new Database(f); edit?.(d);
  const ids = (d.query("SELECT id FROM cards ORDER BY id").all() as any[]).map((c) => c.id as number); d.close();
  return { ids, pack: zipSync({ "collection.anki2": new Uint8Array(readFileSync(f)), media: strToU8("{}") }) };
}
const link = async (name: string, fronts: string[], edit?: (d: Database) => void) => { const d = deck(name, fronts, edit); box.pack = d.pack; for (const id of d.ids) box.cards.set(id, { deck: name, revs: [] }); await Y.pullDeck(name); return d.ids; };

test("going back to a backup does not send old reviews to Anki again", async () => {
  const [a, b] = await link("Bio", ["one", "two"]), id = (x: number) => one("SELECT id FROM cards WHERE anki_id=?", x).id;
  C.review(id(a), 3); const { name } = B.backup("2025-03-01"); // rated here, not sent yet
  await Y.syncAnki(); expect(did("answerCards").length).toBe(1); C.review(id(b), 3); await Y.syncAnki(); expect(did("answerCards").length).toBe(2);
  B.restore(name); expect(one("SELECT count(*) n FROM reviews").n).toBe(1);
  await Y.syncAnki(); expect(did("answerCards").length).toBe(2); // nothing went twice
  expect(db.query("SELECT c.anki_id a, count(*) n FROM reviews r JOIN cards c ON c.id=r.card_id GROUP BY 1 ORDER BY 1").all()).toEqual([{ a, n: 1 }, { a: b, n: 1 }]); // and the later one came back from Anki, once
});
test("cards sent to Anki after a backup are still known after going back to it", async () => {
  C.addCards("Mine", [{ front: "q", back: "a" }], "AI tutor"); const { name } = B.backup("2025-03-01"); await Y.syncAnki(); const was = one("SELECT anki_id FROM cards").anki_id; expect(was).toBeGreaterThan(0);
  B.restore(name); expect(one("SELECT anki_id FROM cards").anki_id).toBe(was); await Y.syncAnki(); expect(did("importPackage").length).toBe(1);
});
test("an edit is not forgotten when Anki closes half-way", async () => {
  C.addCards("Mine", [{ front: "q", back: "a" }], "AI tutor"); await Y.syncAnki(); db.run("UPDATE cards SET back='better',dirty=1");
  box.dead = "cardsToNotes"; await expect(Y.syncAnki()).rejects.toThrow("Anki is not open"); expect(one("SELECT dirty FROM cards").dirty).toBe(1);
  box.dead = null; expect((await Y.syncAnki()).edited).toBe(1); expect(did("updateNoteFields")[0].params.note.fields.Back).toBe("better"); expect(one("SELECT dirty FROM cards").dirty).toBe(0);
});
test("an edit made while Anki takes the one before is sent next time", async () => {
  C.addCards("Mine", [{ front: "q", back: "a" }], "AI tutor"); await Y.syncAnki(); db.run("UPDATE cards SET back='first',dirty=1"); box.hook.updateNoteFields = () => { db.run("UPDATE cards SET back='second',dirty=1"); };
  await Y.syncAnki(); expect(one("SELECT dirty FROM cards").dirty).toBe(1);
});
test("reviews sent just before Anki closes do not come back as new ones", async () => {
  const [a] = await link("Bio", ["one"]); C.review(one("SELECT id FROM cards").id, 4); db.run(`UPDATE reviews SET ts=ts-${3 * DAY}`); box.dead = "setDueDate";
  await expect(Y.syncAnki()).rejects.toThrow("not open"); expect(box.cards.get(a)!.revs.length).toBe(1); box.dead = null; await Y.syncAnki(); expect(one("SELECT count(*) n FROM reviews").n).toBe(1);
});
test("a card rated here while a sync runs keeps that rating", async () => {
  const [a] = await link("Bio", ["one"]), id = one("SELECT id FROM cards").id; box.cards.get(a)!.revs.push({ id: Date.now() - DAY, ease: 3, type: 1 });
  box.hook.getReviewsOfCards = () => { box.hook = {}; C.review(id, 4); }; await Y.syncAnki();
  expect(+new Date(JSON.parse(one("SELECT fsrs FROM cards").fsrs).last_review)).toBeGreaterThan(Date.now() - 60e3);
});
test("a card that cannot be shown does not make every sync copy the deck again", async () => {
  const name = "Bio", d = deck(name, ["one", "two"], (x) => x.run("UPDATE notes SET flds='[sound:a.mp3]'||char(31)||'b' WHERE flds LIKE 'two%'")); box.pack = d.pack; for (const id of d.ids) box.cards.set(id, { deck: name, revs: [] });
  await Y.pullDeck(name); await Y.syncAnki(); const n = did("exportPackage").length; await Y.syncAnki(); await Y.syncAnki(); expect(did("exportPackage").length).toBe(n);
  const more = deck(name, ["three"]); box.pack = more.pack; box.cards.set(more.ids[0], { deck: name, revs: [] }); expect((await Y.syncAnki()).newCards).toBe(1); // new ones still arrive
});
test("a card deleted here stays deleted until its deck is linked again", async () => {
  await link("Bio", ["one", "two"]); Y.deleteCards({ id: one("SELECT id FROM cards WHERE front='one'").id }); await Y.syncAnki(); expect(did("exportPackage").length).toBe(1);
  const count = () => one("SELECT count(*) n FROM cards").n; expect(count()).toBe(1);
  box.cards.set(1, { deck: "Bio", revs: [] }); await Y.syncAnki(); expect(count()).toBe(1); // copied again for another card: still gone
  await Y.pullDeck("Bio"); expect(count()).toBe(2);
});
test("deleting a linked deck stops syncing it, and only it", async () => {
  await link("Bio", ["one"]); await link("Chem::Acids", ["two"]); setMeta("anki_decks", JSON.stringify(["Bio", "Chem"])); Y.deleteCards({ deck: "Bio" }); expect(getMeta("anki_decks")).toBe('["Chem"]');
  await Y.syncAnki(); expect(db.query("SELECT name FROM decks").all()).toEqual([{ name: "Chem::Acids" }]); Y.deleteCards({ deck: "Chem::Acids" }); expect(getMeta("anki_decks")).toBe("[]");
});
test("cards switched on for UWorld while Anki is closed are switched on there later", async () => {
  const [a] = await link("Bio", ["one"], (x) => { x.run("UPDATE notes SET tags=' #UWorld::401234 '"); x.run("UPDATE cards SET queue=-1"); }); box.cards.get(a)!.off = true; const off = () => one("SELECT suspended s FROM cards").s; expect(off()).toBe(1);
  box.dead = "getTags"; await Y.uworld("401234", true, false); expect(off()).toBe(0); await Y.syncAnki(); expect(off()).toBe(0); expect(box.cards.get(a)!.off).toBe(false);
  box.cards.get(a)!.off = true; await Y.syncAnki(); expect(off()).toBe(1); // switched off in Anki afterwards: Anki decides
});
test("a card lent to a filtered deck keeps its own deck and due day", () => {
  const { pack } = deck("Bio", ["one"], (x) => { const c = x.query("SELECT decks FROM col").get() as any, all = JSON.parse(c.decks); all[99] = { ...all[1], id: 99, name: "Cram", dyn: 1 }; x.query("UPDATE col SET decks=?").run(JSON.stringify(all)); x.run("UPDATE cards SET type=2,queue=2,ivl=10,factor=2500,reps=3,odid=did,odue=4,did=99,due=-100000"); });
  A.importApkg(pack); const c = one("SELECT deck,due,fsrs FROM cards"), at = (c.due - Date.now()) / DAY; expect(c.deck).toBe("Bio"); expect(at).toBeGreaterThan(2.9); expect(at).toBeLessThan(5.1);
  expect(+new Date(JSON.parse(c.fsrs).last_review)).toBeGreaterThan(Date.now() - 8 * DAY);
});
test("a small file that unpacks to something huge is refused", () => {
  const bomb = zipSync({ "collection.anki21b": new Uint8Array(Bun.zstdCompressSync(new Uint8Array(20e6))) }); expect(bomb.length).toBeLessThan(1e5);
  expect(() => A.importApkg(bomb, false, 1e7)).toThrow("more than 3 GB"); expect(() => A.importApkg(zipSync({ "collection.anki21b": strToU8("junk") }))).toThrow("not an Anki package");
});
test("a deck in Anki's newest file format is read", () => {
  const { pack } = deck("Bio", ["one", "two"]), z = unzipSync(pack), pic = strToU8("picture"), name = strToU8("a.png"), entry = [10, name.length, ...name];
  const db2 = z["collection.anki2"], f = join(mkdtempSync(join(tmpdir(), "omc-new-")), "c.db"); writeFileSync(f, db2); const d = new Database(f); d.run(`UPDATE notes SET flds='one <img src="a.png">'||char(31)||'b' WHERE flds LIKE 'one%'`); d.close();
  const sq = (b: Uint8Array) => new Uint8Array(Bun.zstdCompressSync(b)); const r = A.importApkg(zipSync({ "collection.anki21b": sq(new Uint8Array(readFileSync(f))), media: sq(new Uint8Array([10, entry.length, ...entry])), "0": sq(pic) }));
  db.run("DELETE FROM cards"); expect(A.importApkg(zipSync({ "collection.anki21b": sq(bytes(f)), media: sq(new Uint8Array([10, entry.length, ...entry])), "0": strToU8("damaged") }))).toMatchObject({ added: 2, images: 0 });
  db.run("DELETE FROM cards"); A.importApkg(zipSync({ "collection.anki21b": sq(bytes(f)), media: sq(new Uint8Array([10, entry.length, ...entry])), "0": sq(pic) }));
  expect(r).toMatchObject({ added: 2, images: 1 }); expect(one("SELECT front FROM cards WHERE front LIKE 'one%'").front).toMatch(/!\[\]\(\/images\/anki-\w+\.png\)/);
});
