import { createEmptyCard, fsrs, type Card, type Grade } from "ts-fsrs";
import { db, dayStart, getMeta, now } from "./db.ts";
import { categoryById } from "../content/outline.ts";

const f = fsrs({ request_retention: 0.9, enable_fuzz: true });
export type CardRow = { id: number; guid: string; deck: string; front: string; back: string; type: string; tags: string; category: string | null; source: string; due: number; state: number; fsrs: string | null; suspended: number; created: number };

export const guid = () => crypto.randomUUID().replace(/-/g, "").slice(0, 10);
const revive = (row: CardRow): Card => {
  if (!row.fsrs) return createEmptyCard(new Date());
  const c = JSON.parse(row.fsrs);
  return { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined };
};

export function addCards(deck: string, cards: { front: string; back: string; type?: string; category?: string | null; tags?: string }[], source: string) {
  if (!Array.isArray(cards)) throw new Error("Write a card first."); deck = String(deck ?? "").trim() || "My cards";
  db.query("INSERT OR IGNORE INTO decks(name,active,source) VALUES(?,1,?)").run(deck, source);
  const dup = db.query("SELECT 1 FROM cards WHERE deck=? AND front=?");
  const ins = db.query("INSERT INTO cards(guid,deck,front,back,type,category,tags,source,created) VALUES(?,?,?,?,?,?,?,?,?) RETURNING id");
  const ids: number[] = [];
  db.transaction(() => {
    for (const c of cards) {
      if (typeof c.front !== "string" || !c.front.trim() || dup.get(deck, c.front)) continue;
      const type = c.type === "cloze" || /\{\{c\d+::/.test(c.front) ? "cloze" : "basic";
      ids.push((ins.get(guid(), deck, c.front, c.back ?? "", type, c.category && categoryById[c.category] ? c.category : null, c.tags ?? "", source, now()) as any).id);
    }
  })();
  return ids;
}

export const newPerDay = () => Number(getMeta("new_per_day", "20"));
const SCOPE = "suspended=0 AND ($d IS NULL AND deck IN (SELECT name FROM decks WHERE active=1) OR deck=$d OR substr(deck,1,length($d)+2)=$d||'::')";

export function counts(deck: string | null = null) {
  const newToday = (db.query("SELECT count(*) n FROM reviews WHERE was_new=1 AND ts>=?").get(dayStart()) as any).n;
  const due = (db.query(`SELECT count(*) n FROM cards WHERE state>0 AND due<=$t AND ${SCOPE}`).get({ $t: now() + 20 * 60e3, $d: deck }) as any).n;
  const fresh = (db.query(`SELECT count(*) n FROM cards WHERE state=0 AND ${SCOPE}`).get({ $d: deck }) as any).n;
  return { due, fresh: Math.min(fresh, Math.max(0, newPerDay() - newToday)), reviewed: (db.query("SELECT count(*) n FROM reviews WHERE ts>=?").get(dayStart()) as any).n };
}

export function nextCard(deck: string | null = null) {
  const c = counts(deck);
  const due = db.query(`SELECT * FROM cards WHERE state>0 AND due<=$t AND ${SCOPE} ORDER BY due LIMIT 1`);
  let row = due.get({ $t: now(), $d: deck }) as CardRow | null;
  if (!row && c.fresh > 0) row = db.query(`SELECT * FROM cards WHERE state=0 AND ${SCOPE} ORDER BY (source='OpenMCAT' OR source LIKE 'OpenStax%'), (id*7919)%10007 LIMIT 1`).get({ $d: deck }) as CardRow | null;
  row ??= due.get({ $t: now() + 20 * 60e3, $d: deck }) as CardRow | null; // learning cards due shortly
  return row ? face(row, c) : { card: null, counts: c };
}
function face(row: CardRow, c: ReturnType<typeof counts>) {
  const s = f.repeat(revive(row), new Date());
  const intervals = [1, 2, 3, 4].map((g) => human(s[g as Grade].card.due.getTime() - Date.now()));
  const { fsrs: _, ...card } = row;
  return { card, intervals, counts: c };
}

const human = (ms: number) => {
  const m = ms / 60e3;
  if (m < 59.5) return `${Math.max(1, Math.round(m))}m`;
  if (m < 60 * 23) return `${Math.round(m / 60)}h`;
  const d = m / 1440;
  return d < 30 ? `${Math.round(d)}d` : d < 365 ? `${(d / 30).toFixed(d < 300 ? 1 : 0)}mo` : `${(d / 365).toFixed(1)}y`;
};

// Ratings from this sitting that can be taken back
const history: { id: number; review: number; fsrs: string | null; due: number; state: number }[] = [];
export const forgetRatings = () => { history.length = 0; }; // after going back to a backup
export function undo(deck: string | null = null) {
  for (let h; (h = history.pop()); ) {
    if (!db.query("DELETE FROM reviews WHERE id=? AND card_id=? AND coalesce(synced,0)=0").run(h.review, h.id).changes) continue; // already in Anki, or the card is gone
    db.query("UPDATE cards SET fsrs=?,due=?,state=? WHERE id=?").run(h.fsrs, h.due, h.state, h.id);
    return face(db.query("SELECT * FROM cards WHERE id=?").get(h.id) as CardRow, counts(deck));
  }
  throw new Error("There is no rating to undo.");
}

export function review(id: number, rating: number) {
  const row = db.query("SELECT * FROM cards WHERE id=?").get(id) as CardRow | null;
  if (!row || ![1, 2, 3, 4].includes(rating)) throw new Error("No such card or rating");
  const { card } = f.next(revive(row), new Date(), rating as Grade);
  db.transaction(() => {
    db.query("UPDATE cards SET fsrs=?,due=?,state=? WHERE id=?").run(JSON.stringify(card), card.due.getTime(), card.state, id);
    const r = db.query("INSERT INTO reviews(card_id,rating,was_new,ts) VALUES(?,?,?,?) RETURNING id").get(id, rating, row.state === 0 ? 1 : 0, now()) as any;
    history.push({ id, review: r.id, fsrs: row.fsrs, due: row.due, state: row.state }); if (history.length > 50) history.shift();
  })();
}

export function listDecks() {
  return db.query(`SELECT d.name,d.active,d.source,count(c.id) total, sum(c.state=0 AND c.suspended=0) fresh, sum(c.state>0 AND c.suspended=0 AND c.due<=?) due
    FROM decks d LEFT JOIN cards c ON c.deck=d.name GROUP BY d.name ORDER BY d.active DESC, d.source='openstax', d.name`).all(now()) as any[];
}
