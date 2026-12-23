// Live two-way sync with Anki through the AnkiConnect add-on, and matching of UWorld question IDs to cards
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { createEmptyCard, fsrs, type Card, type Grade } from "ts-fsrs";
import { exportApkg, importApkg, mdToAnki } from "./anki.ts";
import { EXPORTS, db, getMeta, isoDay, now, setMeta } from "./db.ts";
import { logMistake } from "./mistakes.ts";

const OWN = "source!='Anki import'", CHUNK = 400;
const chunks = <T>(a: T[], n = CHUNK) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const plain = (h: string) => h.replace(/<[^>]+>/g, "").replace(/\{\{c\d+::/g, "{{c1::").replace(/&nbsp;/g, " ").normalize("NFC").trim();

async function anki(action: string, params: any = {}, ms = 20000) {
  const key = getMeta("anki_key") || undefined;
  let r: Response;
  try { r = await fetch("http://127.0.0.1:8765", { method: "POST", body: JSON.stringify({ action, version: 6, params, key }), signal: AbortSignal.timeout(ms) }); }
  catch (e: any) { throw new Error(e.name === "TimeoutError" ? "Anki took too long to answer. Check that no dialog is open in Anki, then try again." : "Anki is not open, or the AnkiConnect add-on is missing."); }
  const j = (await r.json()) as any;
  if (j.error) throw new Error(/api key/i.test(j.error) ? "Your AnkiConnect add-on asks for its key." : `Anki: ${j.error}`);
  return j.result;
}
const refused = (e: any) => { if (!/^Anki: /.test(e.message)) throw e; }; // Anki said no, as opposed to not answering at all
const deckList = (): string[] => JSON.parse(getMeta("anki_decks") ?? "[]");
export async function ankiStatus() {
  const own = (db.query(`SELECT count(*) n FROM cards WHERE ${OWN} AND anki_id IS NULL AND deck IN (SELECT name FROM decks WHERE active=1)`).get() as any).n;
  const base = { linked: deckList(), last: Number(getMeta("anki_synced", "0")), unsent: own };
  try { return { open: true, needsKey: false, decks: (await anki("deckNames", {}, 1200)) as string[], ...base }; }
  catch (e: any) { return { open: /asks for its key/.test(e.message), needsKey: /asks for its key/.test(e.message), decks: [], ...base }; }
}

// First link, or new cards in a linked deck: Anki hands over the whole deck with its schedule
export async function pullDeck(deck: string, again = false) {
  const path = join(EXPORTS, "from-anki.apkg");
  try {
    if (!(await anki("exportPackage", { deck, path, includeSched: true }, 600000))) throw new Error("Anki could not export that deck.");
    const r = importApkg(new Uint8Array(readFileSync(path)), again);
    const list = deckList(); if (!list.some((d) => deck === d || deck.startsWith(`${d}::`))) setMeta("anki_decks", JSON.stringify([...list.filter((d) => !d.startsWith(`${deck}::`)), deck]));
    return r;
  } finally { rmSync(path, { force: true }); }
}
export const unlinkDeck = (deck: string) => setMeta("anki_decks", JSON.stringify(deckList().filter((d) => d !== deck)));

// Cards deleted here stay deleted, also when their deck is linked. Linking or importing the deck again brings them back.
export function deleteCards(where: { id: number } | { deck: string }) {
  const [sql, v] = "id" in where ? ["id=?", where.id] as const : ["deck=?", where.deck] as const;
  db.transaction(() => {
    db.query(`INSERT OR REPLACE INTO anki_skip(id,gone) SELECT anki_id,1 FROM cards WHERE anki_id IS NOT NULL AND ${sql}`).run(v);
    db.query(`DELETE FROM cards WHERE ${sql}`).run(v); if ("id" in where) return;
    db.query("DELETE FROM decks WHERE name=?").run(where.deck);
    for (const d of deckList()) if ((where.deck === d || where.deck.startsWith(`${d}::`)) && !db.query("SELECT 1 FROM cards WHERE deck=?1 OR substr(deck,1,length(?1)+2)=?1||'::' LIMIT 1").get(d)) unlinkDeck(d);
  })();
}

// Cards made here go to Anki once. Later syncs only send text you changed.
async function sendCards() {
  const rows = db.query(`SELECT id,front FROM cards WHERE ${OWN} AND anki_id IS NULL AND deck IN (SELECT name FROM decks WHERE active=1)`).all() as { id: number; front: string }[];
  if (rows.length) {
    const { path, ids } = exportApkg(null, rows.map((r) => r.id));
    try { if (!(await anki("importPackage", { path }, 600000))) throw new Error("Anki could not read the cards."); } finally { rmSync(path, { force: true }); }
    const link = db.query("UPDATE cards SET anki_id=?,anki_ts=coalesce(anki_ts,0) WHERE id=?"), there = new Set<number>();
    for (const c of chunks(ids)) for (const x of await anki("findCards", { query: `cid:${c.map((i) => i.anki).join(",")}` })) there.add(x);
    const lost = ids.filter((i) => !there.has(i.anki)); // Anki already had these from an earlier export, under its own ids
    const byText = new Map<string, number[]>();
    if (lost.length) for (const n of await anki("notesInfo", { query: 'note:"OpenMCAT Basic" OR note:"OpenMCAT Cloze"' }, 60000)) { const k = plain((Object.values(n.fields)[0] as any).value); byText.set(k, [...(byText.get(k) ?? []), n.cards[0]]); }
    const front = new Map(rows.map((r) => [r.id, r.front]));
    db.transaction(() => { for (const i of ids) { const id = there.has(i.anki) ? i.anki : byText.get(plain(mdToAnki(front.get(i.id)!)))?.shift(); if (id) link.run(id, i.id); } })();
  }
  const edited = db.query(`SELECT id,anki_id,front,back,type FROM cards WHERE ${OWN} AND dirty=1 AND anki_id IS NOT NULL`).all() as any[];
  for (const c of edited) {
    const [note] = (await anki("cardsToNotes", { cards: [c.anki_id] }).catch(refused)) ?? [];
    if (note) await anki("updateNoteFields", { note: { id: note, fields: c.type === "cloze" ? { Text: mdToAnki(c.front).replace(/\{\{c\d+::/g, "{{c1::"), Extra: mdToAnki(c.back) } : { Front: mdToAnki(c.front), Back: mdToAnki(c.back) } } });
    db.query("UPDATE cards SET dirty=0 WHERE id=? AND front=? AND back=?").run(c.id, c.front, c.back); // unless it was edited again meanwhile
  }
  return { sent: rows.length, edited: edited.length };
}

const f = fsrs({ request_retention: 0.9, enable_fuzz: false });
const revive = (s: string | null, at: number): Card => { if (!s) return createEmptyCard(new Date(at)); const c = JSON.parse(s); return { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined }; };
type Rev = { id: number; ease: number; type: number };

// Reviews done in Anki, on this computer or on a phone, are replayed here at the time they happened
async function takeReviews(days: number) {
  const recent = (await anki("findCards", { query: `rated:${days}` })) as number[]; if (!recent.length) return 0;
  const mine = new Set<number>(), get = db.query("SELECT id,anki_id,anki_ts,fsrs,state FROM cards WHERE anki_id=?");
  for (const a of recent) if (get.get(a)) mine.add(a);
  let n = 0;
  for (const part of chunks([...mine])) {
    const all = (await anki("getReviewsOfCards", { cards: part }, 60000)) as Record<string, Rev[]>;
    db.transaction(() => {
      for (const [a, list] of Object.entries(all)) {
        const c = get.get(+a) as any; if (!c) continue; // as it is now: you may have studied it while Anki answered
        const fresh = list.filter((r) => r.id > (c.anki_ts ?? 0)).sort((x, y) => x.id - y.id); if (!fresh.length) continue;
        let card = revive(c.fsrs, fresh[0].id), was = c.state;
        for (const r of fresh) {
          if (r.ease < 1 || r.ease > 4 || r.type > 3) continue; // rescheduled by hand, not a review
          // Done before your latest review here: keep it in the history, leave the newer schedule alone
          if (!card.last_review || r.id >= +card.last_review) card = f.next(card, new Date(r.id), r.ease as Grade).card;
          db.query("INSERT INTO reviews(card_id,rating,was_new,ts,synced) VALUES(?,?,?,?,1)").run(c.id, r.ease, was === 0 ? 1 : 0, r.id); was = card.state; n++;
        }
        db.query("UPDATE cards SET fsrs=?,due=?,state=?,anki_ts=? WHERE id=?").run(JSON.stringify(card), +card.due, card.state, fresh[fresh.length - 1].id, c.id);
      }
    })();
  }
  return n;
}
async function giveReviews() {
  const rows = db.query("SELECT r.id,r.rating,r.ts,c.id card,c.anki_id FROM reviews r JOIN cards c ON c.id=r.card_id WHERE r.synced=0 AND c.anki_id IS NOT NULL ORDER BY r.ts").all() as any[]; if (!rows.length) return 0;
  const done = db.query("UPDATE reviews SET synced=1 WHERE id=?"), mark = db.query("UPDATE cards SET anki_ts=? WHERE anki_id=?"), old = new Set<number>(); let n = 0;
  for (const part of chunks(rows, 200)) {
    const ok = (await anki("answerCards", { answers: part.map((r) => ({ cardId: r.anki_id, ease: r.rating })) }, 60000)) as boolean[];
    db.transaction(() => part.forEach((r, i) => { done.run(r.id); if (ok[i]) { n++; if (isoDay(r.ts) !== isoDay()) old.add(r.anki_id); } }))();
    // Right away, so a sync that stops half-way does not take these back in as new reviews next time
    for (const [a, l] of Object.entries((await anki("getReviewsOfCards", { cards: [...new Set(part.map((r) => r.anki_id))] }, 60000)) as Record<string, Rev[]>)) if (l.length) mark.run(Math.max(...l.map((r) => r.id)), +a);
  }
  // Anki counts an answer from now. For reviews from an earlier day, set the day it should come back.
  for (const a of old) { const c = db.query("SELECT due,state FROM cards WHERE anki_id=?").get(a) as any; if (c?.state === 2) await anki("setDueDate", { cards: [a], days: String(Math.max(0, Math.round((c.due - now()) / 864e5))) }).catch(refused); }
  return n;
}

let busy: Promise<any> | null = null;
export const syncing = () => !!busy;
export const syncAnki = () => (busy ??= run().finally(() => { busy = null; }));
async function run() {
  const last = Number(getMeta("anki_synced", "0")), days = Math.min(3650, last ? Math.ceil((now() - last) / 864e5) + 30 : 3650);
  let newCards = 0;
  const names = new Set((await anki("deckNames")) as string[]);
  for (const d of deckList().filter((d) => names.has(d))) {
    const there = (await anki("findCards", { query: `deck:"${d.replace(/([\\"*_])/g, "\\$1")}"` })) as number[], missing = () => { const known = new Set((db.query("SELECT anki_id FROM cards WHERE anki_id IS NOT NULL UNION ALL SELECT id FROM anki_skip").values() as number[][]).map((r) => r[0])); return there.filter((c) => !known.has(c)); };
    if (!missing().length) continue;
    newCards += (await pullDeck(d, true)).added;
    // Whatever is still missing cannot be shown here. Remember it, or every sync would copy the whole deck again.
    db.transaction(() => { for (const c of missing()) db.query("INSERT INTO anki_skip(id,gone) VALUES(?,0)").run(c); })();
  }
  const got = await takeReviews(days), { sent, edited } = await sendCards();
  const on = JSON.parse(getMeta("anki_on") ?? "[]") as number[]; // switched on here while Anki was closed
  if (on.length) { for (const part of chunks(on)) { const c = await anki("findCards", { query: `is:suspended cid:${part.join(",")}` }); if (c.length) await anki("unsuspend", { cards: c }); } setMeta("anki_on", "[]"); }
  const off = new Set((await anki("findCards", { query: "is:suspended" })) as number[]);
  db.transaction(() => { for (const c of db.query("SELECT id,anki_id,suspended FROM cards WHERE anki_id IS NOT NULL").all() as any[]) if (!!c.suspended !== off.has(c.anki_id)) db.query("UPDATE cards SET suspended=? WHERE id=?").run(off.has(c.anki_id) ? 1 : 0, c.id); })();
  const gave = await giveReviews();
  setMeta("anki_synced", String(now()));
  return { sent, edited, newCards, reviewsIn: got, reviewsOut: gave };
}

// ---------- UWorld ----------
// Reads question IDs from anything pasted. If lines say Correct or Incorrect, only the missed ones count.
export function parseIds(text: string): string[] {
  const lines = text.split(/\r?\n/), marked = lines.some((l) => /\b(in)?correct\b|\bomitted\b/i.test(l)), out = new Set<string>();
  for (const l of lines) {
    if (marked && !/\bincorrect\b|\bomitted\b/i.test(l)) continue;
    const all = [...l.matchAll(/(?<![\d.,%/:-])\d{3,7}(?![\d%:]|[./-]\d)/g)].map((m) => m[0]), long = all.filter((x) => x.length > 3), use = long.length ? long : all;
    for (const x of marked ? use.slice(0, 1) : use) out.add(String(+x));
  }
  return [...out].slice(0, 1000);
}
// Decks such as AnKing file each question's cards under a tag like #AK_MCAT_v2::#UWorld::401234
export function tagIds(tag: string): string | null { if (!/u-?world|uw/i.test(tag)) return null; const end = tag.split("::").pop()!, m = end.match(/^\D{0,8}(\d{3,7})\D{0,3}$/); return m ? String(+m[1]) : null; }
const tagCat = (t: string) => t.split(/[\s:]+/).map((x) => x.match(/^#?(10A|[1-9][A-E])\b/i)?.[1]?.toUpperCase()).find(Boolean) ?? null;

export async function uworld(text: string, apply: boolean, log: boolean) {
  const ids = parseIds(text); if (!ids.length) throw new Error("No question IDs found. Paste the numbers from your UWorld results, for example 401234.");
  const want = new Set(ids), found = new Map<string, { cards: number; off: number; category: string | null }>(), hit = (id: string) => { if (!found.has(id)) found.set(id, { cards: 0, off: 0, category: null }); return found.get(id)!; };
  const local = (db.query("SELECT id,anki_id,tags,category,suspended FROM cards WHERE tags LIKE '%world%' OR tags LIKE '%uw%'").all() as any[]).flatMap((c) => { const q = [...new Set((c.tags as string).split(/\s+/).map(tagIds).filter((x): x is string => !!x && want.has(x)))]; return q.length ? [{ ...c, q }] : []; });
  const known = new Set(local.map((c) => c.anki_id).filter(Boolean));
  for (const c of local) for (const q of c.q) { const h = hit(q); h.cards++; if (c.suspended) h.off++; h.category ??= c.category ?? tagCat(c.tags); }
  let live = false; const ankiOff = new Set<number>(), ankiAll = new Set<number>();
  try {
    const tags = ((await anki("getTags", {}, 8000)) as string[]).filter((t) => want.has(tagIds(t) ?? "")); live = true;
    const quote = (t: string) => `"tag:${t.replace(/([\\"*_])/g, "\\$1")}"`, off = tags.length ? new Set((await anki("findCards", { query: "is:suspended" })) as number[]) : new Set<number>();
    const lists = tags.length ? ((await anki("multi", { actions: tags.map((t) => ({ action: "findCards", version: 6, params: { query: quote(t) } })) }, 60000)) as any[]).map((r) => r?.result ?? r) : [];
    tags.forEach((t, i) => { const h = hit(tagIds(t)!); h.category ??= tagCat(t); for (const c of (Array.isArray(lists[i]) ? lists[i] : []) as number[]) { ankiAll.add(c); if (off.has(c)) ankiOff.add(c); if (!known.has(c)) { h.cards++; if (off.has(c)) h.off++; } } });
  } catch {}
  const cards = new Set<any>([...ankiAll, ...local.map((c) => c.anki_id ?? `l${c.id}`)]).size, turnedOn = new Set<any>([...ankiOff, ...local.filter((c) => c.suspended).map((c) => c.anki_id ?? `l${c.id}`)]).size;
  let logged = 0;
  if (apply) {
    if (ankiOff.size) await anki("unsuspend", { cards: [...ankiOff] });
    const wait = local.filter((c) => c.suspended && c.anki_id && !ankiOff.has(c.anki_id)).map((c) => c.anki_id); if (wait.length) setMeta("anki_on", JSON.stringify([...new Set([...JSON.parse(getMeta("anki_on") ?? "[]"), ...wait])]));
    db.transaction(() => { for (const c of local) db.query("UPDATE cards SET suspended=0 WHERE id=?").run(c.id); })();
    if (log) for (const id of ids) { const question = `UWorld question ${id}`; if (db.query("SELECT 1 FROM mistakes WHERE question=?").get(question)) continue; logMistake({ question, source: "UWorld", category: found.get(id)?.category ?? "" }); logged++; }
  }
  return { ids, found: Object.fromEntries(found), missing: ids.filter((i) => !found.has(i)), cards, turnedOn, logged, live, tagged: live || !!db.query("SELECT 1 FROM cards WHERE tags LIKE '%world%' LIMIT 1").get() };
}
