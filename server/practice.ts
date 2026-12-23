import { db, dayStart, now, uid } from "./db.ts";
import { CATEGORIES, categoryById, sectionOf } from "../content/outline.ts";
import { logMistake, scheduleWrite } from "./mistakes.ts";

export type NewQ = { category?: string; stem: string; choices: string[]; answer: number; explanation?: string; passage_id?: string | null; skill?: number | null };
export const hydrate = (r: any) => (r ? { ...r, choices: JSON.parse(r.choices) } : r);

export function addQuestions(qs: NewQ[], source: string): number[] {
  const ins = db.query("INSERT INTO questions(key,source,category,passage_id,stem,choices,answer,explanation,skill) VALUES(?,?,?,?,?,?,?,?,?) RETURNING id");
  return qs.map((q) => {
    if (!Array.isArray(q.choices) || q.choices.length < 2 || q.choices.length > 5 || !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.choices.length) throw new Error(`Question "${q.stem?.slice(0, 40)}" needs 2 to 5 choices and an answer index within them (0-based).`);
    return (ins.get(uid(), source, q.category && categoryById[q.category] ? q.category : null, q.passage_id ?? null, q.stem, JSON.stringify(q.choices), q.answer, q.explanation ?? "", q.skill ?? null) as any).id;
  });
}

export function createQuiz(title: string, ids: number[], chat: string | null = null, minutes: number | null = null) {
  const id = uid();
  db.query("INSERT INTO quizzes(id,title,question_ids,chat_id,created,mode,minutes) VALUES(?,?,?,?,?,?,?)").run(id, title, JSON.stringify(ids), chat, now(), minutes ? "exam" : "practice", minutes);
  return id;
}

export function getQuiz(id: string) {
  const z = db.query("SELECT * FROM quizzes WHERE id=?").get(id) as any;
  if (!z) return null;
  const ids: number[] = JSON.parse(z.question_ids);
  const questions = ids.map((q) => hydrate(db.query("SELECT * FROM questions WHERE id=?").get(q))).filter(Boolean);
  const passages = Object.fromEntries([...new Set(questions.map((q) => q.passage_id).filter(Boolean))].map((p) => [p, passage(db.query("SELECT * FROM passages WHERE id=?").get(p as string))]));
  const attempts = db.query("SELECT question_id,choice,correct,ms,unsure FROM attempts WHERE quiz_id=?").all(id);
  return { ...z, state: JSON.parse(z.state ?? "null"), questions, passages, attempts };
}
const passage = (p: any) => p && { ...p, figure: p.figure ? JSON.parse(p.figure) : null };

// How many single questions each topic can give. Science passages are drawn whole, on their own.
export const inBank = () => Object.fromEntries((db.query("SELECT category c, count(*) n FROM questions WHERE off=0 AND category IS NOT NULL AND coalesce(passage_id,'') NOT LIKE 'sci-%' GROUP BY 1").all() as any[]).map((r) => [r.c, r.n])) as Record<string, number>;
// Picks unseen questions first, then ones missed before, spread over the requested categories
export function pickQuestions(o: { category?: string; section?: string; count: number; weak?: boolean; source?: string; passages?: boolean; mixed?: boolean }): number[] {
  let cats = CATEGORIES.filter((c) => (!o.category || c.id === o.category) && (!o.section || c.section === o.section)).map((c) => c.id);
  if (!o.category && !o.section) cats = cats.filter((c) => c !== "CARS");
  if (o.weak && !o.passages) { const w = weakTopics(6).map((x) => x.id).filter((x) => cats.includes(x)); if (w.length) cats = w; }
  if (!cats.length) return [];
  const rows = db.query(`SELECT q.id,q.category,q.passage_id,q.source, count(a.id) seen, coalesce(max(a.ts),0) last, coalesce(sum(a.correct),0) ok
    FROM questions q LEFT JOIN attempts a ON a.question_id=q.id WHERE q.off=0 AND q.category IN (${cats.map(() => "?").join(",")}) AND (? IS NULL OR q.source LIKE ?) GROUP BY q.id`)
    .all(...cats, o.source ?? null, `${o.source ?? ""}%`) as any[];
  const score = (r: any) => (r.seen ? 10 + (r.ok < r.seen ? 0 : 20) : 0) + (r.source.startsWith("OpenStax") ? 1.5 : 0) + Math.random() * 3;
  const by = new Map<string, any[]>();
  for (const r of rows.map((r) => ({ ...r, s: score(r) })).sort((a, b) => a.s - b.s)) by.set(r.category, [...(by.get(r.category) ?? []), r]);
  // A passage always comes with all its questions, in order
  const whole = (p: string) => (db.query("SELECT id FROM questions WHERE passage_id=? AND off=0 ORDER BY id").all(p) as any[]).map((r) => r.id as number);
  const cars = cats.length === 1 && cats[0] === "CARS";
  if (cars || o.passages) {
    const ps = [...new Set(rows.filter((r) => r.passage_id && (cars ? r.category === "CARS" : r.category !== "CARS")).map((r) => ({ ...r, s: score(r) })).sort((a, b) => a.s - b.s).map((r) => r.passage_id as string))], out: number[] = [];
    for (const p of ps) { if (out.length >= o.count) break; out.push(...whole(p)); }
    if (cars || !o.mixed) return out;
    const solo = pickQuestions({ ...o, passages: false, mixed: false, count: Math.max(0, o.count - out.length) }).filter((q) => !out.includes(q));
    return [...out, ...solo];
  }
  for (const [k, v] of by) by.set(k, v.filter((r) => !r.passage_id || !String(r.passage_id).startsWith("sci-")));
  const out: number[] = [], queues = [...by.values()].sort(() => Math.random() - 0.5);
  while (out.length < o.count && queues.some((q) => q.length)) for (const q of queues) { const r = q.shift(); if (r && out.length < o.count) out.push(r.id); }
  return out;
}

export function answer(quizId: string | null, questionId: number, choice: number, ms = 0, unsure = false) {
  const q = hydrate(db.query("SELECT * FROM questions WHERE id=?").get(questionId));
  if (!q || !Number.isInteger(choice) || choice < 0 || choice >= q.choices.length) throw new Error("No such question or choice");
  const z = quizId ? (db.query("SELECT question_ids FROM quizzes WHERE id=?").get(quizId) as any) : null;
  if (quizId && !(z && JSON.parse(z.question_ids).includes(questionId))) throw new Error("That question is not in this quiz.");
  const prev = quizId && (db.query("SELECT * FROM attempts WHERE quiz_id=? AND question_id=?").get(quizId, questionId) as any);
  if (prev) return { correct: !!prev.correct, answer: q.answer, explanation: q.explanation };
  const correct = choice === q.answer;
  db.query("INSERT INTO attempts(question_id,quiz_id,choice,correct,ms,ts,unsure) VALUES(?,?,?,?,?,?,?)").run(questionId, quizId, choice, correct ? 1 : 0, ms, now(), unsure ? 1 : 0);
  let mistake: string | null = null;
  if (!correct) mistake = logMistake({ category: q.category, source: q.source, question: q.stem, my_answer: q.choices[choice], correct_answer: q.choices[q.answer], question_id: q.id }).id;
  if (quizId) {
    const z = getQuiz(quizId);
    if (z && !z.finished && z.attempts.length >= z.questions.length) db.query("UPDATE quizzes SET finished=? WHERE id=?").run(now(), quizId);
  }
  return { correct, answer: q.answer, explanation: q.explanation, mistake };
}

// ---------- Timed blocks: nothing is marked until the end, as on the exam ----------
export type ExamState = { answers: Record<string, number>; times: Record<string, number>; flags: number[]; unsure: number[]; strikes: Record<string, number[]>; marks: Record<string, string>; left: number; at: number };
export const saveState = (id: string, state: ExamState) => { db.query("UPDATE quizzes SET state=? WHERE id=? AND finished IS NULL AND mode='exam'").run(JSON.stringify(state), id); };
export function submitExam(id: string, state: ExamState) {
  const z = getQuiz(id); if (!z || z.mode !== "exam") throw new Error("No such timed block");
  if (z.finished) return;
  const ins = db.query("INSERT INTO attempts(question_id,quiz_id,choice,correct,ms,ts,unsure) VALUES(?,?,?,?,?,?,?)"), missed: any[] = [];
  db.transaction(() => {
    for (const q of z.questions) {
      const c = state.answers[q.id], picked = Number.isInteger(c) && c >= 0 && c < q.choices.length ? c : null, ok = picked === q.answer;
      ins.run(q.id, id, picked, ok ? 1 : 0, Math.round(state.times[q.id] ?? 0), now(), state.unsure.includes(q.id) ? 1 : 0);
      if (!ok) missed.push([q, picked]);
    }
    db.query("UPDATE quizzes SET state=?,finished=? WHERE id=?").run(JSON.stringify(state), now(), id);
    for (const [q, picked] of missed) logMistake({ category: q.category, source: q.source, question: q.stem, my_answer: picked == null ? "(left blank)" : q.choices[picked], correct_answer: q.choices[q.answer], question_id: q.id, ...(picked == null ? { reason: "Ran out of time" } : {}) });
  })();
}
// A question the student does not trust: never picked again, and left out of their results
export function dropQuestion(id: number) {
  if (!db.query("UPDATE questions SET off=2 WHERE id=? AND off=0").run(id).changes) return;
  db.query("DELETE FROM mistakes WHERE question_id=? AND why='' AND fix=''").run(id); scheduleWrite();
}

// ---------- Redo queue: missed or unsure questions come back after 1, 3 and 7 days until answered surely three times ----------
export function redoQueue() {
  const rows = db.query("SELECT question_id id, correct, unsure, ts FROM attempts WHERE question_id NOT IN (SELECT id FROM questions WHERE off>0) ORDER BY ts, id").all() as any[], m = new Map<number, { step: number; ts: number }>();
  for (const r of rows) { const x = m.get(r.id); if (!r.correct || r.unsure) m.set(r.id, { step: 0, ts: r.ts }); else if (x) m.set(r.id, { step: x.step + 1, ts: r.ts }); }
  const open = [...m].filter(([, x]) => x.step < 3).map(([id, x]) => ({ id, due: dayStart(x.ts) + [1, 3, 7][x.step] * 864e5 })).sort((a, b) => a.due - b.due);
  return { due: open.filter((x) => x.due <= now()).map((x) => x.id), waiting: open.filter((x) => x.due > now()).length };
}
export const SKILLS: Record<string, string[]> = { science: ["Concepts and principles", "Reasoning and problem solving", "Research design", "Data and statistics"], CARS: ["Comprehension", "Reasoning within the text", "Reasoning beyond the text"] };
export const bySkill = () => (db.query("SELECT q.category='CARS' cars, q.skill, count(*) n, sum(a.correct) ok, avg(a.ms) ms FROM attempts a JOIN questions q ON q.id=a.question_id WHERE q.skill IS NOT NULL AND q.off=0 GROUP BY 1,2").all() as any[]).map((r) => ({ ...r, name: SKILLS[r.cars ? "CARS" : "science"][r.skill - 1] }));

// Accuracy is pulled toward 60% until there is enough evidence, so one miss does not mark a topic weak
export function mastery() {
  const at = Object.fromEntries((db.query("SELECT q.category c, count(*) n, sum(a.correct) ok FROM attempts a JOIN questions q ON q.id=a.question_id WHERE q.off=0 GROUP BY 1").all() as any[]).map((r) => [r.c, r]));
  const mi = Object.fromEntries((db.query("SELECT category c, count(*) n FROM mistakes WHERE status!='Fixed' GROUP BY 1").all() as any[]).map((r) => [r.c, r.n]));
  const cd = Object.fromEntries((db.query("SELECT c.category c, sum(r.n) n, sum(r.ok) ok FROM (SELECT card_id, count(*) n, sum(rating>1) ok FROM reviews GROUP BY card_id) r JOIN cards c ON c.id=r.card_id GROUP BY 1").all() as any[]).map((r) => [r.c, r]));
  const cf = Object.fromEntries((db.query("SELECT category c, level FROM confidence").all() as any[]).map((r) => [r.c, r.level]));
  return CATEGORIES.map((c) => {
    const a = at[c.id] ?? { n: 0, ok: 0 }, r = cd[c.id] ?? { n: 0, ok: 0 };
    const n = a.n + r.n * 0.3, ok = a.ok + r.ok * 0.3;
    return { ...c, answered: a.n, correct: a.ok, reviews: r.n, openMistakes: mi[c.id] ?? 0, confidence: cf[c.id] ?? null, estimate: (ok + 3) / (n + 5), evidence: n };
  });
}
export const weakTopics = (limit = 5, all = mastery()) =>
  all.filter((m) => m.evidence >= 1 || m.openMistakes || m.confidence === 1).map((m) => ({ ...m, need: (1 - m.estimate) * m.weight * (m.confidence === 1 ? 1.4 : m.confidence === 3 ? 0.8 : 1) + m.openMistakes })).sort((a, b) => b.need - a.need).slice(0, limit);
export { sectionOf };
