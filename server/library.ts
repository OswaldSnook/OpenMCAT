import { db, ftsQuery, getMeta } from "./db.ts";

export type Hit = { id: number; source: string; book: string; chapter: string; title: string; category: string; url: string; snippet: string };

export function searchLibrary(q: string, opts: { category?: string; source?: string; limit?: number } = {}): Hit[] {
  const run = (match: string) =>
    db.query(`SELECT s.id,s.source,s.book,s.chapter,s.title,s.category,s.url, snippet(sections_fts,1,'','','…',28) snippet
      FROM sections_fts f JOIN sections s ON s.id=f.rowid
      WHERE sections_fts MATCH $m AND ($c IS NULL OR s.category=$c) AND ($s IS NULL OR s.source=$s)
      ORDER BY bm25(sections_fts, 12.0, 1.0) LIMIT $l`)
      .all({ $m: match, $c: opts.category ?? null, $s: opts.source ?? null, $l: opts.limit ?? 12 }) as Hit[];
  const all = ftsQuery(q, "AND");
  if (!all) return [];
  const hits = run(all);
  return hits.length ? hits : run(ftsQuery(q, "OR"));
}

export const getSection = (id: number) => db.query("SELECT * FROM sections WHERE id=?").get(id) as any;

// OpenStax asks that its text not be fed to AI products without permission, so this is off unless the user turns it on.
export const aiMayRead = (source: string) => source !== "openstax" || getMeta("share_openstax") === "1";
