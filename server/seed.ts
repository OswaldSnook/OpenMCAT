import { db, getMeta, now, setMeta } from "./db.ts";
import { AMINO_ACIDS, CARS_QUESTIONS, HIGH_YIELD, QUESTIONS } from "../content/originals.ts";
import { CARS_MORE, LAB_TERMS, MORE_QUESTIONS, PSYCH_TERMS, SCIENCE_PASSAGES } from "../content/more.ts";
import { CORRECTED, REWORDED, WITHDRAWN } from "../content/corrections.ts";
import { backup } from "./backup.ts";
import passages from "../content/passages.json";

const VERSION = "3";
// Shuffle answer order so the right answer is not usually in the same place. Numeric lists keep their order.
export function shuffled(stem: string, choices: string[], answer: number): [string, number] {
  if (choices.filter((c) => /^[−+$\d]/.test(c)).length >= 3) return [JSON.stringify(choices), answer];
  const order = choices.map((_, i) => ({ i, k: Bun.hash(stem + i) })).sort((a, b) => (a.k < b.k ? -1 : 1)).map((x) => x.i);
  return [JSON.stringify(order.map((i) => choices[i])), order.indexOf(answer)];
}
export function seed(safety = true) {
  if (getMeta("seed") === VERSION) return;
  if (safety && getMeta("seed") && db.query("SELECT 1 FROM reviews UNION ALL SELECT 1 FROM attempts UNION ALL SELECT 1 FROM messages LIMIT 1").get()) try { backup(`before update ${now()}`); } catch (e: any) { console.error("backup", e.message); }
  const deck = db.query("INSERT OR IGNORE INTO decks(name,active,source) VALUES(?,?,'openmcat')");
  const card = db.query("INSERT INTO cards(guid,deck,front,back,category,source,created,tags) VALUES(?,?,?,?,?,'OpenMCAT',?,?) ON CONFLICT(guid) DO UPDATE SET front=excluded.front,back=excluded.back WHERE dirty=0"); // a card the student reworded stays theirs
  const q = db.query("INSERT INTO questions(key,source,category,passage_id,stem,choices,answer,explanation,skill) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(key) DO UPDATE SET stem=excluded.stem,choices=excluded.choices,answer=excluded.answer,explanation=excluded.explanation,skill=excluded.skill");
  const passage = db.query("INSERT INTO passages(id,title,body,credit,figure) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,body=excluded.body,credit=excluded.credit,figure=excluded.figure");
  db.transaction(() => {
    deck.run("High-yield", 1);
    deck.run("Amino acids", 1);
    HIGH_YIELD.forEach(([cat, f, b]) => card.run(`omc-${Bun.hash(f).toString(36)}`, "High-yield", f, b, cat, now(), "high-yield"));
    AMINO_ACIDS.forEach(([name, three, one, cls, smiles, pka]) =>
      card.run(`omc-aa-${one}`, "Amino acids", `Name this amino acid and give its codes and class.\n\n\`\`\`smiles\n${smiles}\n\`\`\``, `**${name}** (${three}, ${one})\n\n${cls[0].toUpperCase() + cls.slice(1)}.${pka ? ` Side-chain $pK_a \\approx ${pka}$.` : ""}`, "1A", now(), "amino-acids"));
    QUESTIONS.forEach(([cat, stem, ch, a, ex]) => q.run(`omc-${Bun.hash(stem).toString(36)}`, "OpenMCAT", cat, null, stem, ...shuffled(stem, ch, a), ex, null));
    MORE_QUESTIONS.forEach(([cat, stem, ch, a, ex, sk]) => q.run(`omc-${Bun.hash(stem).toString(36)}`, "OpenMCAT", cat, null, stem, ...shuffled(stem, ch, a), ex, sk ?? null));
    for (const p of passages) {
      passage.run(p.id, p.title, p.body, p.credit, null);
      ((CARS_QUESTIONS[p.id] ?? CARS_MORE[p.id]) as any[]).forEach(([stem, ch, a, ex, sk], i) => q.run(`omc-cars-${p.id}-${i}`, "OpenMCAT", "CARS", p.id, stem, ...shuffled(stem, ch, a), ex, sk ?? null));
    }
    for (const p of SCIENCE_PASSAGES) {
      passage.run(p.id, p.title, p.body, "Written for OpenMCAT. The study and data are invented.", JSON.stringify(p.figure));
      p.questions.forEach(([cat, stem, ch, a, ex, sk], i) => q.run(`omc-${p.id}-${i}`, "OpenMCAT", cat, p.id, stem, ...shuffled(stem, ch, a), ex, sk ?? null));
    }
    const terms = (name: string, rows: [string, string, string][], tag: string) => { deck.run(name, 0); rows.forEach(([cat, t, m]) => card.run(`omc-${tag}-${Bun.hash(t).toString(36)}`, name, `**${t}**`, m, cat, now(), tag)); };
    terms("Psychology and sociology terms", PSYCH_TERMS, "psych-terms");
    terms("Lab techniques and research methods", LAB_TERMS, "lab-methods");
    correct();
  })();
  setMeta("seed", VERSION);
}

// Fix textbook questions, and regrade answers already given to them
export function correct() {
  const get = db.query("SELECT id,choices,answer FROM questions WHERE key=?");
  for (const [key, c] of Object.entries(CORRECTED)) {
    const q = get.get(key) as any; if (!q) continue;
    db.query("UPDATE questions SET answer=?,explanation=? WHERE id=?").run(c.answer, c.explanation, q.id); if (q.answer === c.answer) continue;
    const right = JSON.parse(q.choices)[c.answer];
    db.query("UPDATE attempts SET correct=(choice IS NOT NULL AND choice=?) WHERE question_id=?").run(c.answer, q.id);
    db.query("DELETE FROM mistakes WHERE question_id=? AND my_answer=? AND why='' AND fix=''").run(q.id, right); // was right all along
    db.query("UPDATE mistakes SET correct_answer=?,status=iif(my_answer=?,'Fixed',status),updated=? WHERE question_id=?").run(right, right, now(), q.id);
  }
  for (const [key, [a, b]] of Object.entries(REWORDED)) db.query("UPDATE questions SET stem=replace(stem,?,?) WHERE key=?").run(a, b, key);
  const gone = new Set(WITHDRAWN.map((k) => get.get(k) as any).filter(Boolean).map((q) => q.id as number));
  for (const id of gone) { db.query("UPDATE questions SET off=1 WHERE id=?").run(id); db.query("DELETE FROM mistakes WHERE question_id=? AND why='' AND fix=''").run(id); }
  // Take them out of quizzes that are still open, unless already answered there
  const seen = db.query("SELECT 1 FROM attempts WHERE quiz_id=? AND question_id=?");
  for (const z of db.query("SELECT id,question_ids FROM quizzes WHERE finished IS NULL").all() as any[]) {
    const ids: number[] = JSON.parse(z.question_ids), left = ids.filter((i) => !gone.has(i) || seen.get(z.id, i));
    if (left.length && left.length < ids.length) db.query("UPDATE quizzes SET question_ids=? WHERE id=?").run(JSON.stringify(left), z.id);
  }
}
