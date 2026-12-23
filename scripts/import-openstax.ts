// Downloads OpenStax textbook sources (text only) and Wikipedia articles, and loads them into the local database.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DATA, db, now } from "../server/db.ts";
import { BOOKS, WIKI, CATEGORIES } from "../content/outline.ts";
import { correct } from "../server/seed.ts";
import { parseXml, find, findAll, child, text, block, inlineMd, type Node } from "./cnxml.ts";

const SRC = process.env.OPENSTAX_SRC ?? join(DATA, "sources");
const only = process.argv[2]; // "books" | "wiki"

async function sh(...cmd: string[]) {
  const p = Bun.spawn(cmd, { stdout: "ignore", stderr: "pipe" });
  if (await p.exited) throw new Error(`${cmd.slice(0, 3).join(" ")} failed: ${(await new Response(p.stderr).text()).slice(-300)}`);
}
async function fetchRepo(repo: string) {
  const dir = join(SRC, repo);
  if (existsSync(join(dir, "modules"))) return dir;
  mkdirSync(SRC, { recursive: true });
  console.log(`  downloading ${repo}`);
  await sh("git", "clone", "-q", "--depth", "1", "--filter=blob:none", "--sparse", `https://github.com/openstax/osbooks-${repo}.git`, dir);
  await sh("git", "-C", dir, "sparse-checkout", "set", "modules", "collections");
  return dir;
}

type Mod = { id: string; chapter: string; ord: number };
function toc(dir: string, file: string): Mod[] {
  const out: Mod[] = [];
  const walk = (n: Node, chapter: string) => {
    for (const k of n.kids) {
      if (typeof k === "string") continue;
      if (k.tag === "module") out.push({ id: k.attrs.document, chapter, ord: out.length });
      else if (k.tag === "subcollection") walk(child(k, "content")!, text(child(k, "title")!).trim());
      else walk(k, chapter);
    }
  };
  walk(child(find(parseXml(readFileSync(join(dir, "collections", `${file}.collection.xml`), "utf8")), "collection")!, "content")!, "");
  return out;
}

const insSection = db.query("INSERT INTO sections(source,book,chapter,title,category,url,body,ord) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT DO UPDATE SET category=excluded.category,url=excluded.url,body=excluded.body,ord=excluded.ord RETURNING id");
const insCard = db.query("INSERT INTO cards(guid,deck,front,back,category,source,created,tags) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(guid) DO UPDATE SET front=excluded.front,back=excluded.back,category=excluded.category");
const insQ = db.query("INSERT INTO questions(key,source,category,stem,choices,answer,explanation,section_id) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(key) DO UPDATE SET stem=excluded.stem,choices=excluded.choices,answer=excluded.answer,category=excluded.category,section_id=excluded.section_id");
const insDeck = db.query("INSERT OR IGNORE INTO decks(name,active,source) VALUES(?,0,'openstax')");

function refine(cat: string, chapter: string, title: string) {
  if (/Macromolecules/.test(chapter) && !/Protein/i.test(title)) return /Nucleic/.test(title) ? "1B" : "5D";
  if (/Composition of Substances|Stoichiometry/.test(chapter) && /Molarity|Solution/.test(title)) return "5A";
  if (/Social Psychology/.test(chapter)) return /Attitudes|Persuasion/.test(title) ? "7C" : /Prejudice/.test(title) ? "8B" : /Aggression|Prosocial/.test(title) ? "8C" : cat;
  if (/Biopsychology/.test(chapter) && /Genetics/.test(title)) return "7A";
  if (/Structure Determination/.test(chapter)) return "4D";
  return cat;
}

async function books() {
  await Promise.all(BOOKS.map((b) => fetchRepo(b.repo)));
  for (const b of BOOKS) {
    const dir = join(SRC, b.repo);
    let nS = 0, nC = 0, nQ = 0;
    const seen = new Set<string>();
    db.transaction(() => {
      for (const m of toc(dir, b.file)) {
        const hit = b.chapters.find(([re]) => re.test(m.chapter));
        if (!hit) continue;
        const doc = parseXml(readFileSync(join(dir, "modules", m.id, "index.cnxml"), "utf8"));
        const title = text(find(doc, "title")!).replace(/\s+/g, " ").trim();
        if (/^(Introduction|Key Terms|Summary)$/i.test(title)) continue;
        const cat = refine(hit[1], m.chapter, title);
        const c = { media: (s: string) => `https://raw.githubusercontent.com/openstax/osbooks-${b.repo}/main/${s.replace(/^(\.\.\/)+/, "")}` };
        const content = find(doc, "content")!;
        const body = block(content, c).replace(/\n{3,}/g, "\n\n").trim();
        if (body.length < 400) continue;
        const url = `https://openstax.org/books/${b.slug}/pages/1-introduction`;
        const { id } = insSection.get("openstax", b.title, m.chapter, title, cat, url, body, m.ord) as any;
        nS++;
        const deck = `Definitions::${cat} ${CATEGORIES.find((x) => x.id === cat)!.title}`;
        for (const d of findAll(doc, "definition")) {
          const t = child(d, "term"), me = child(d, "meaning");
          if (!t || !me) continue;
          const front = inlineMd(t, c).replace(/\*/g, ""), back = me.kids.map((k) => (typeof k === "string" ? k : inlineMd({ tag: "", attrs: {}, kids: [k] }, c))).join("").replace(/\s+/g, " ").trim();
          const key = front.toLowerCase();
          if (!back || seen.has(key)) continue;
          seen.add(key);
          insDeck.run(deck);
          insCard.run(`osx-${b.file}-${Bun.hash(key).toString(36)}`, deck, front, back[0].toUpperCase() + back.slice(1), cat, `OpenStax ${b.title}`, now(), "openstax");
          nC++;
        }
        for (const e of findAll(doc, "exercise")) {
          const p = child(e, "problem"), s = child(e, "solution");
          if (!p || !s) continue;
          const lists = findAll(p, "list");
          const ans = text(s).trim().match(/^\(?([A-Ea-e])\)?[.\s]*$/)?.[1];
          if (lists.length !== 1 || !ans || find(p, "media") || find(p, "figure") || find(p, "table")) continue;
          if (findAll(p, "link").length || /\bfigure\b|\btable\b|shown (above|below)|the following (image|diagram)/i.test(text(p))) continue;
          const choices = findAll(lists[0], "item").map((i) => inlineMd(i, c));
          const answer = ans.toUpperCase().charCodeAt(0) - 65;
          if (choices.length < 3 || choices.length > 5 || answer >= choices.length || choices.some((x) => !x)) continue;
          const stem = p.kids.filter((k): k is Node => typeof k !== "string" && k.tag === "para").map((k) => inlineMd({ ...k, kids: k.kids.filter((x) => x !== lists[0]) }, c)).join("\n\n").trim();
          if (stem.length < 12) continue;
          insQ.run(`osx-${m.id}-${e.attrs.id}`, `OpenStax ${b.title}`, cat, stem, JSON.stringify(choices), answer, "", id);
          nQ++;
        }
      }
    })();
    console.log(`  ${b.title}: ${nS} sections, ${nC} definitions, ${nQ} questions`);
  }
}

async function wiki() {
  const jobs = Object.entries(WIKI).flatMap(([cat, ts]) => ts.map((t) => ({ cat, t })));
  const have = new Set((db.query("SELECT title FROM sections WHERE source='wikipedia'").all() as any[]).map((r) => r.title));
  const todo = jobs.filter((j) => !have.has(j.t));
  let ok = 0; const failed: string[] = [];
  const get = async (t: string) => {
    for (let i = 0; i < 4; i++) {
      const r = await fetch(`https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&formatversion=2&titles=${encodeURIComponent(t)}`, { headers: { "User-Agent": "OpenMCAT/0.1 (local study app)" }, signal: AbortSignal.timeout(20000) }).catch(() => null);
      if (r?.ok) return ((await r.json()) as any).query?.pages?.[0];
      await Bun.sleep(r?.status === 429 ? 1000 * Number(r.headers.get("retry-after") || 5) : 1000 * (i + 1));
    }
  };
  const work = async () => {
    for (let j; (j = todo.shift()); ) {
      const p = await get(j.t);
      if (!p?.extract || p.extract.length < 400) { failed.push(j.t); continue; }
      const body = p.extract
        .replace(/\n==+ (See also|References|Notes|External links|Further reading|Bibliography|Sources|Citations) ==+[\s\S]*$/, "")
        .replace(/^(==+) (.+?) ==+$/gm, (_: string, h: string, x: string) => `${"#".repeat(h.length)} ${x}`)
        .replace(/\{\\displaystyle[\s\S]*?\}\n/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n(?!\n)/g, "\n\n").replace(/\n{3,}/g, "\n\n");
      insSection.get("wikipedia", "Wikipedia", CATEGORIES.find((c) => c.id === j.cat)!.title, j.t, j.cat, `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, "_"))}`, body, ok++);
    }
  };
  await Promise.all([work(), work(), work()]);
  console.log(`  Wikipedia: ${ok} new articles, ${have.size} already here${failed.length ? `, missing: ${failed.join(", ")}` : ""}`);
}

if (only !== "wiki") { await books(); correct(); }
if (only !== "books") await wiki();
db.run("INSERT INTO sections_fts(sections_fts) VALUES('rebuild')");
console.log("Library ready.");
