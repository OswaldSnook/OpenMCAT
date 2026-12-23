import { Database } from "bun:sqlite";
import { strFromU8, unzipSync, zipSync } from "fflate";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import * as zlib from "node:zlib";
import { createEmptyCard } from "ts-fsrs";
import { EXPORTS, IMAGES, db, now } from "./db.ts";
import type { CardRow } from "./cards.ts";
import { matchCategory } from "./mistakes.ts";
import { tex } from "../web/src/tex.ts";

// ---------- text conversion ----------
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function mdToAnki(md: string): string {
  const hold: string[] = [];
  const keep = (h: string) => `\u0001${hold.push(h) - 1}\u0001`;
  let s = tex(md)
    .replace(/```smiles\n([\s\S]*?)\n```/g, (_, x) => keep(`<code>SMILES: ${esc(x)}</code>`))
    .replace(/```\w*\n([\s\S]*?)\n```/g, (_, x) => keep(`<pre>${esc(x)}</pre>`))
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, x) => keep(`\\[${esc(x)}\\]`))
    .replace(/(?<!\\)\$([^$\n]+?)\$/g, (_, x) => keep(`\\(${esc(x)}\\)`))
    .replace(/!\[[^\]]*\]\(\/images\/([\w.-]+)\)/g, (_, f) => keep(`<img src="${f}">`))
    .replace(/!\[[^\]]*\]\((https?:[^)\s]+)\)/g, (_, f) => keep(`<img src="${esc(f)}">`));
  s = esc(s).replace(/\\([*_`$[\]])/g, "$1").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(?<![\w*])\*([^*\n]+)\*(?!\w)/g, "<i>$1</i>").replace(/`([^`\n]+)`/g, "<code>$1</code>").replace(/\n/g, "<br>");
  return s.replace(/\u0001(\d+)\u0001/g, (_, i) => hold[+i]);
}

const unescape = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } }; // "100%.png" is a fine file name
export function ankiToMd(h: string, media: (f: string) => string): string {
  return h
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, "")
    .replace(/\[sound:[^\]]*\]/g, "")
    .replace(/<img[^>]*?src=["']?([^"'>\s]+)["']?[^>]*>/gi, (_, f) => `\n\n![](${media(unescape(f.replace(/&amp;/g, "&")))})\n\n`)
    .replace(/\[latex\]([\s\S]*?)\[\/latex\]/g, "$1").replace(/\[\$\$\]([\s\S]*?)\[\/\$\$\]/g, "$$$$$1$$$$").replace(/\[\$\]([\s\S]*?)\[\/\$\]/g, "$$$1$$")
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, x) => `$${x.trim()}$`).replace(/\\\[([\s\S]*?)\\\]/g, (_, x) => `$$${x.trim()}$$`)
    .replace(/<\/?(b|strong)(\s[^>]*)?>/gi, "**").replace(/<\/?(i|em)(\s[^>]*)?>/gi, "*")
    .replace(/<sub>(.*?)<\/sub>/gi, "$_{\\text{$1}}$").replace(/<sup>(.*?)<\/sup>/gi, "$^{\\text{$1}}$")
    .replace(/<li[^>]*>/gi, "\n- ").replace(/<(br|hr)\s*\/?>|<\/(div|p|li|ul|ol|tr|h\d)>/gi, "\n").replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
    .replace(/\*\*\s*\*\*/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

// ---------- import ----------
const IMG = /\.(png|jpe?g|gif|webp)$/i;
function readMediaMap(b: Uint8Array, zstd: boolean): Record<string, string> {
  if (!zstd) return JSON.parse(strFromU8(b) || "{}");
  const out: Record<string, string> = {};
  // protobuf: repeated MediaEntry entries = 1 { string name = 1; ... }
  const varint = (p: number): [number, number] => { let v = 0, s = 0; for (;;) { const x = b[p++]; v += (x & 127) * 2 ** s; if (!(x & 128)) return [v, p]; s += 7; } };
  for (let p = 0, i = 0; p < b.length; i++) {
    let len; [, p] = varint(p); [len, p] = varint(p);
    let q = p; const end = p + len;
    const [tag, q2] = varint(q); q = q2;
    if (tag === 10) { const [l, q3] = varint(q); out[i] = new TextDecoder().decode(b.subarray(q3, q3 + l)); }
    p = end;
  }
  return out;
}

const BIG = "That deck unpacks to more than 3 GB. Export a smaller one from Anki.", BAD = "That file is not an Anki package.";
export function importApkg(file: Uint8Array, again = false, MOST = 3e9) {
  let z: Record<string, Uint8Array>, size = 0; const fits = (f: { originalSize: number }) => { if ((size += f.originalSize) > MOST) throw new Error("too big"); return true; };
  // Newer decks are packed twice, and a few bytes can claim to hold gigabytes, so the same limit counts here
  const open = (b: Uint8Array) => { try { const r = (zlib as any).zstdDecompressSync(b, { maxOutputLength: Math.max(1, Math.min(MOST - size, 2 ** 31 - 1)) }); size += r.length; return new Uint8Array(r.buffer, r.byteOffset, r.length); } catch (e: any) { throw new Error(e.code === "ERR_BUFFER_TOO_LARGE" ? BIG : BAD); } };
  try { z = unzipSync(file, { filter: (f) => /^(collection\.|media$)/.test(f.name) && fits(f) }); } catch { throw new Error(size > MOST ? BIG : BAD); }
  const zstd = !!z["collection.anki21b"];
  const raw = zstd ? open(z["collection.anki21b"]) : z["collection.anki21"] ?? z["collection.anki2"];
  if (!raw) throw new Error("No Anki collection found in that file.");
  const dir = mkdtempSync(join(tmpdir(), "openmcat-"));
  try {
    writeFileSync(join(dir, "c.db"), raw);
    const a = new Database(join(dir, "c.db"));
    const names = new Set((a.query("SELECT name FROM sqlite_master WHERE type='table'").all() as any[]).map((r) => r.name));
    const decks: Record<string, string> = {}, models: Record<string, { name: string; cloze: boolean; fields: string[]; tmpl: { q: string; a: string }[] }> = {};
    if (names.has("notetypes")) {
      // Newer schema. Its name columns use a custom collation, so avoid ORDER BY on them.
      // Anki leaves fields and templates behind for note types it pruned from the export: skip those.
      for (const r of a.query("SELECT id, CAST(name AS BLOB) n FROM decks").all() as any[]) decks[r.id] = new TextDecoder().decode(r.n).replace(/\x1f/g, "::");
      for (const r of a.query("SELECT id, CAST(name AS BLOB) n, config FROM notetypes").all() as any[]) models[r.id] = { name: new TextDecoder().decode(r.n), cloze: false, fields: [], tmpl: [] };
      for (const r of a.query("SELECT ntid, ord, CAST(name AS BLOB) n FROM fields").all() as any[]) if (models[r.ntid]) models[r.ntid].fields[r.ord] = new TextDecoder().decode(r.n);
      for (const r of a.query("SELECT ntid, ord, config FROM templates").all() as any[]) if (models[r.ntid]) models[r.ntid].tmpl[r.ord] = pbStrings(r.config);
    } else {
      const c = a.query("SELECT decks, models FROM col").get() as any;
      for (const [id, d] of Object.entries<any>(JSON.parse(c.decks))) decks[id] = d.name;
      for (const [id, m] of Object.entries<any>(JSON.parse(c.models))) models[id] = { name: m.name, cloze: m.type === 1, fields: m.flds.map((f: any) => f.name), tmpl: m.tmpls.map((t: any) => ({ q: t.qfmt, a: t.afmt })) };
    }
    const map = z.media ? readMediaMap(zstd ? open(z.media) : z.media, zstd) : {};
    const pics = new Set(Object.entries(map).filter(([, v]) => IMG.test(v)).map(([k]) => k)); if (pics.size) Object.assign(z, unzipSync(file, { filter: (f) => pics.has(f.name) && fits(f) }));
    const key = Object.fromEntries(Object.entries(map).map(([k, v]) => [v, k])), saved = new Map<string, string>();
    const media = (f: string) => {
      if (/^https?:/.test(f)) return f;
      if (saved.has(f)) return saved.get(f)!;
      const k = key[f], ext = extname(f).toLowerCase();
      if (!k || !z[k] || !IMG.test(f)) return "";
      let bytes = z[k]; if (zstd) try { bytes = open(bytes); } catch (e: any) { if (e.message === BIG) throw e; return ""; } // one damaged picture does not stop the deck
      const name = `anki-${createHash("sha1").update(bytes).digest("hex").slice(0, 16)}${ext}`;
      writeFileSync(join(IMAGES, name), bytes);
      saved.set(f, `/images/${name}`);
      return `/images/${name}`;
    };
    const rows = a.query("SELECT c.id cid, c.ord, c.did, c.type ctype, c.queue, c.ivl, c.factor, c.due, c.odid, c.odue, c.reps, c.lapses, n.guid, n.mid, n.flds, n.tags, (SELECT max(id) FROM revlog WHERE cid=c.id) last FROM cards c JOIN notes n ON n.id=c.nid").all() as any[];
    const crt = (a.query("SELECT crt FROM col").get() as any).crt * 1000;
    const ins = db.query(`INSERT INTO cards(guid,deck,front,back,type,tags,category,source,due,state,fsrs,suspended,created,anki_id,anki_ts) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(guid) DO UPDATE SET front=iif(dirty=1,front,excluded.front),back=iif(dirty=1,back,excluded.back),tags=excluded.tags,anki_id=excluded.anki_id,anki_ts=coalesce(anki_ts,excluded.anki_ts)`);
    const had = db.query("SELECT 1 FROM cards WHERE guid=?");
    const gone = new Set(again ? (db.query("SELECT id FROM anki_skip WHERE gone=1").all() as any[]).map((r) => r.id) : []);
    let added = 0, updated = 0; const deckNames = new Set<string>();
    db.transaction(() => {
      for (const r of rows) {
        const m = models[r.mid]; if (!m || gone.has(r.cid)) continue;
        const vals = r.flds.split("\x1f") as string[], F = Object.fromEntries(m.fields.map((n, i) => [n, vals[i] ?? ""]));
        const cloze = m.cloze || /\{\{c\d+::/.test(vals[0] ?? "");
        let front: string, back: string;
        if (cloze) {
          const only = r.ord + 1; // each Anki cloze card hides one number; show the others
          front = ankiToMd(vals[0], media).replace(/\{\{c(\d+)::([\s\S]*?)(?:::([\s\S]*?))?\}\}/g, (all, n, t) => (+n === only ? all : t));
          back = ankiToMd(vals.slice(1).filter(Boolean).join("<br><br>"), media);
        } else {
          const t = m.tmpl[r.ord] ?? { q: `{{${m.fields[0]}}}`, a: `{{${m.fields[1]}}}` };
          front = ankiToMd(fill(t.q, F), media);
          back = ankiToMd(fill(t.a.replace(/\{\{FrontSide\}\}(\s*<hr[^>]*>)?/g, ""), F), media);
        }
        if (!front) continue;
        const deck = decks[r.odid || r.did] ?? "Imported"; deckNames.add(deck); // a card lent to a filtered deck belongs to its own
        // Our own exports carry the original guid; several cards from one note need distinct ids
        const guid = r.ord === 0 && !cloze ? r.guid : cloze && r.guid.startsWith("omc") ? r.guid : `${r.guid}#${r.ord}`;
        const s = schedule(r, crt);
        had.get(guid) ? updated++ : added++;
        ins.run(guid, deck, front, back, cloze ? "cloze" : "basic", r.tags.trim(), tagCategory(r.tags), "Anki import", s.due, s.state, s.fsrs, r.queue === -1 ? 1 : 0, now(), r.cid, r.last ?? 0);
      }
      for (const d of deckNames) db.query("INSERT OR IGNORE INTO decks(name,active,source) VALUES(?,1,'anki')").run(d);
      db.run("DELETE FROM anki_skip WHERE id IN (SELECT anki_id FROM cards)");
    })();
    a.close();
    return { added, updated, decks: [...deckNames], images: saved.size };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
const tagCategory = (tags: string) => tags.split(/[\s:]+/).map((t) => (/^(10A|[1-9][A-E])$/i.test(t) ? matchCategory(t) : null)).find(Boolean) ?? null;

const fill = (t: string, F: Record<string, string>): string =>
  t.replace(/\{\{#([^}]+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_, k, x) => (F[k.trim()]?.trim() ? x : "")).replace(/\{\{\^([^}]+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_, k, x) => (F[k.trim()]?.trim() ? "" : x))
    .replace(/\{\{([^}]+)\}\}/g, (_, k) => F[k.split(":").pop().trim()] ?? "");

function pbStrings(b: Uint8Array): { q: string; a: string } {
  const out = { q: "", a: "" }; let p = 0;
  const varint = () => { let v = 0, s = 0; for (;;) { const x = b[p++]; v += (x & 127) * 2 ** s; if (!(x & 128) || p >= b.length) return v; s += 7; } };
  while (p < b.length) {
    const t = varint(), f = t >> 3, w = t & 7;
    if (w === 2) { const l = varint(); if (f === 1) out.q = new TextDecoder().decode(b.subarray(p, p + l)); if (f === 2) out.a = new TextDecoder().decode(b.subarray(p, p + l)); p += l; }
    else if (w === 0) varint(); else if (w === 5) p += 4; else if (w === 1) p += 8; else break;
  }
  return out;
}

// Carries Anki's progress over as an FSRS starting point
function schedule(r: any, crt: number) {
  if (r.ctype !== 2 && r.ctype !== 3 || !r.ivl) return { due: 0, state: 0, fsrs: null };
  const due = Math.min(crt + (r.odid ? r.odue : r.due) * 864e5, now() + r.ivl * 864e5);
  const c = { ...createEmptyCard(new Date(due - r.ivl * 864e5)), due: new Date(due), stability: Math.max(1, r.ivl), difficulty: Math.min(10, Math.max(1, 11 - (r.factor || 2500) / 400)), scheduled_days: r.ivl, reps: r.reps, lapses: r.lapses, state: 2, last_review: new Date(due - r.ivl * 864e5) };
  return { due, state: 2, fsrs: JSON.stringify(c) };
}

// ---------- export ----------
const FIELD_SEP = "\x1f", MID_BASIC = 1700000000101, MID_CLOZE = 1700000000102;
const CSS = ".card{font-family:-apple-system,sans-serif;font-size:20px;text-align:center;line-height:1.5}.cloze{font-weight:bold;color:#257de0}";
const model = (id: number, name: string, type: number, fields: string[], q: string, a: string) => ({ id, name, type, mod: 0, usn: -1, sortf: 0, did: 1, css: CSS, latexPre: "", latexPost: "", vers: [], tags: [], req: [[0, "any", [0]]],
  flds: fields.map((n, ord) => ({ name: n, ord, sticky: false, rtl: false, font: "Arial", size: 20, media: [] })), tmpls: [{ name: "Card 1", ord: 0, qfmt: q, afmt: a, did: null, bqfmt: "", bafmt: "" }] });

export function exportApkg(deck: string | null, only?: number[]): { path: string; count: number; ids: { id: number; anki: number }[] } {
  const rows = (only ? only.map((i) => db.query("SELECT * FROM cards WHERE id=?").get(i)) : deck ? db.query("SELECT * FROM cards WHERE deck=? OR deck LIKE ?||'::%'").all(deck, deck) : db.query("SELECT * FROM cards WHERE deck IN (SELECT name FROM decks WHERE active=1)").all()) as CardRow[];
  if (!rows.length) throw new Error("There are no cards to export.");
  const dir = mkdtempSync(join(tmpdir(), "openmcat-")), t0 = now();
  try {
    const a = new Database(join(dir, "c.db"), { create: true });
    a.run(`CREATE TABLE col(id integer primary key,crt integer,mod integer,scm integer,ver integer,dty integer,usn integer,ls integer,conf text,models text,decks text,dconf text,tags text);
      CREATE TABLE notes(id integer primary key,guid text,mid integer,mod integer,usn integer,tags text,flds text,sfld integer,csum integer,flags integer,data text);
      CREATE TABLE cards(id integer primary key,nid integer,did integer,ord integer,mod integer,usn integer,type integer,queue integer,due integer,ivl integer,factor integer,reps integer,lapses integer,left integer,odue integer,odid integer,flags integer,data text);
      CREATE TABLE revlog(id integer primary key,cid integer,usn integer,ease integer,ivl integer,lastIvl integer,factor integer,time integer,type integer);
      CREATE TABLE graves(usn integer,oid integer,type integer);
      CREATE INDEX ix_notes_usn ON notes(usn);CREATE INDEX ix_cards_usn ON cards(usn);CREATE INDEX ix_revlog_usn ON revlog(usn);CREATE INDEX ix_cards_nid ON cards(nid);CREATE INDEX ix_cards_sched ON cards(did,queue,due);CREATE INDEX ix_revlog_cid ON revlog(cid);CREATE INDEX ix_notes_csum ON notes(csum);`);
    const t = t0, sec = Math.floor(t / 1000), crtDay = new Date(); crtDay.setHours(4, 0, 0, 0);
    const crt = Math.floor(crtDay.getTime() / 1000), did = new Map<string, number>(), media = new Map<string, number>();
    const deckId = (n: string) => { if (!did.has(n)) did.set(n, 1.6e12 + Number(Bun.hash(n) % 100000000000n)); return did.get(n)!; };
    const nIns = a.query("INSERT INTO notes VALUES(?,?,?,?,-1,?,?,?,?,0,'')"), cIns = a.query("INSERT INTO cards VALUES(?,?,?,0,?,-1,?,?,?,?,?,?,?,0,0,0,0,'')");
    a.transaction(() => {
      rows.forEach((r, i) => {
        const front = mdToAnki(r.front), back = mdToAnki(r.back);
        for (const m of `${front}${back}`.matchAll(/<img src="([\w.-]+)"/g)) if (!media.has(m[1])) media.set(m[1], media.size);
        const plain = front.replace(/<[^>]+>/g, ""), csum = parseInt(createHash("sha1").update(plain).digest("hex").slice(0, 8), 16), id = t + i;
        const tags = [r.tags, r.category ? `MCAT::${r.category}` : ""].filter(Boolean).join(" ");
        // A cloze card must keep one number per note so the count of cards stays the same
        const f = r.type === "cloze" ? front.replace(/\{\{c\d+::/g, "{{c1::") : front;
        nIns.run(id, r.type === "cloze" && !r.guid.startsWith("omc") ? `omc${r.guid.replace(/#.*/, "")}` : r.guid.replace(/#0$/, ""), r.type === "cloze" ? MID_CLOZE : MID_BASIC, sec, ` ${tags} `, [f, back].join(FIELD_SEP), plain, csum);
        const c = r.fsrs ? JSON.parse(r.fsrs) : null, rev = c && r.state >= 2, ivl = rev ? Math.max(1, Math.round(c.scheduled_days)) : 0;
        cIns.run(id, id, deckId(r.deck), sec, rev ? 2 : 0, r.suspended ? -1 : rev ? 2 : 0, rev ? Math.round((new Date(c.due).getTime() / 1000 - crt) / 86400) : i + 1, ivl, rev ? 2500 : 0, c?.reps ?? 0, c?.lapses ?? 0);
      });
    })();
    const mk = (id: number, name: string) => ({ id, name, mod: sec, usn: -1, lrnToday: [0, 0], revToday: [0, 0], newToday: [0, 0], timeToday: [0, 0], collapsed: false, browserCollapsed: false, desc: "", dyn: 0, conf: 1, extendNew: 0, extendRev: 0 });
    const decks: any = { 1: mk(1, "Default") }; for (const [n, id] of did) decks[id] = mk(id, n);
    const dconf = { 1: { id: 1, name: "Default", mod: 0, usn: 0, maxTaken: 60, autoplay: true, timer: 0, replayq: true, dyn: false, new: { bury: false, delays: [1, 10], initialFactor: 2500, ints: [1, 4, 0], order: 1, perDay: 20 }, rev: { bury: false, ease4: 1.3, ivlFct: 1, maxIvl: 36500, perDay: 200, hardFactor: 1.2 }, lapse: { delays: [10], leechAction: 1, leechFails: 8, minInt: 1, mult: 0 } } };
    const models = { [MID_BASIC]: model(MID_BASIC, "OpenMCAT Basic", 0, ["Front", "Back"], "{{Front}}", "{{FrontSide}}<hr id=answer>{{Back}}"), [MID_CLOZE]: model(MID_CLOZE, "OpenMCAT Cloze", 1, ["Text", "Extra"], "{{cloze:Text}}", "{{cloze:Text}}<br><br>{{Extra}}") };
    a.query("INSERT INTO col VALUES(1,?,?,?,11,0,0,0,?,?,?,?,'{}')").run(crt, t, t, JSON.stringify({ activeDecks: [1], curDeck: 1, newSpread: 0, collapseTime: 1200, timeLim: 0, estTimes: true, dueCounts: true, curModel: String(MID_BASIC), nextPos: rows.length + 1, sortType: "noteFld", sortBackwards: false, addToCur: true, schedVer: 2 }), JSON.stringify(models), JSON.stringify(decks), JSON.stringify(dconf));
    a.close();
    const files: Record<string, Uint8Array> = { "collection.anki2": new Uint8Array(readFileSync(join(dir, "c.db"))) }, map: Record<string, string> = {};
    for (const [f, i] of media) { try { files[i] = new Uint8Array(readFileSync(join(IMAGES, f))); map[i] = f; } catch {} }
    files.media = new TextEncoder().encode(JSON.stringify(map));
    const path = join(EXPORTS, `OpenMCAT${deck ? ` - ${deck.replace(/[^\w -]+/g, " ").trim()}` : ""}.apkg`);
    writeFileSync(path, zipSync(files, { level: 6 }));
    return { path, count: rows.length, ids: rows.map((r, i) => ({ id: r.id, anki: t0 + i })) };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
