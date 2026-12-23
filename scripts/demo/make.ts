// Fills a separate folder with about six weeks of made-up study history. Run it with `bun run demo`.
import { REAL, clock, rand } from "./clock.ts";
import { copyFileSync, existsSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DATA, IMAGES, ROOT, VIDEOS, dayStart, db, isoDay, setMeta, uid } from "../../server/db.ts";
import { seed } from "../../server/seed.ts";
import { CATEGORIES, categoryById } from "../../content/outline.ts";
import * as cards from "../../server/cards.ts";
import * as practice from "../../server/practice.ts";
import * as mistakes from "../../server/mistakes.ts";
import * as plan from "../../server/plan.ts";
import { saveNote } from "../../server/notes.ts";
import { CHATS, write } from "./chats.ts";

const DAYS = 43, LEFT = 32, one = <T,>(a: T[]) => a[Math.floor(rand() * a.length)], int = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));
const today0 = dayStart(REAL), at = (ago: number, hour: number) => { const d = new Date(today0); d.setDate(d.getDate() - ago); d.setHours(hour, int(0, 25), int(0, 59)); return +d; }, ymd = (ago: number) => isoDay(at(ago, 12));
seed();
for (const f of existsSync(join(ROOT, "data/videos")) ? readdirSync(join(ROOT, "data/videos")) : []) copyFileSync(join(ROOT, "data/videos", f), join(VIDEOS, f));

clock.t = at(DAYS, 9);
for (const [k, v] of Object.entries({ onboarded: "1", start_hidden: "1", exam_date: ymd(-LEFT), target_score: "512", study_days: "1,2,3,4,5,6", hours_per_day: "3", new_per_day: "14", provider: "chatgpt" })) setMeta(k, v);
for (const [c, l] of Object.entries({ "1A": 2, "1B": 3, "1C": 2, "1D": 2, "2A": 3, "3A": 2, "3B": 3, "4A": 2, "4B": 2, "4C": 1, "4D": 1, "5A": 2, "5C": 1, "5D": 1, "5E": 2, "6A": 3, "6B": 3, "7A": 2, "7B": 3, "7C": 3, "9B": 1, CARS: 2 })) db.query("INSERT INTO confidence VALUES(?,?,?)").run(c, l, clock.t);
for (const id of ["1D", "5E", "6B", "7B"]) db.query("UPDATE decks SET active=1 WHERE name LIKE ?").run(`Definitions::${id} %`);
plan.buildPlan();

// How well this student does: strong in biology, weaker in physics, better every week
const base: Record<string, number> = { "4C": 0.42, "4D": 0.4, "4B": 0.5, "4A": 0.55, "4E": 0.55, "5E": 0.5, "5D": 0.48, "5C": 0.5, "5A": 0.55, "5B": 0.6, "1A": 0.56, "9B": 0.55, "10A": 0.6, CARS: 0.6 };
const skill = (c: string, ago: number) => Math.min(0.93, (base[c] ?? 0.67) + ((DAYS - ago) / DAYS) * 0.2);
const WHY: Record<string, [string, string][]> = {
  "Content gap": [["I did not know this one. I was down to two and picked the familiar word.", "Reread the section, then make a card."], ["Learned this once in class and it is gone.", "Add to cards and see it again this week."], ["Mixed this up with something that sounds similar.", "Write the two side by side and cover one."]],
  "Misread question": [["Missed the word that flipped the question.", "Say the question in my own words before looking at the choices."], ["Answered a different question than the one asked.", "Underline what it is asking for."]],
  "Reasoning error": [["Knew the facts but stopped one step early.", "Ask \"and then what?\" before choosing."], ["Picked something true that does not answer the question.", "Check that the choice answers the question, not just that it is true."]],
  Calculation: [["Right setup, lost a power of ten.", "Estimate the answer first, then calculate."], ["Flipped the ratio.", "Check the direction: should it go up or down?"]],
  "Second-guessed": [["Had it right and changed it.", "Only change an answer when I find a reason in the question."]],
  Guess: [["Pure guess, was running behind.", "Flag it, move on, come back."]],
};
const reasonFor = (c: string, id: string) => { const n = rand(), a = (db.query("SELECT correct_answer a FROM mistakes WHERE id=?").get(id) as any).a; if (categoryById[c]?.section === "CP" && /^[−+$\\-]?\d/.test(a) && n < 0.7) return "Calculation"; return n < 0.45 ? "Content gap" : n < 0.6 ? "Misread question" : n < 0.82 ? "Reasoning error" : n < 0.92 ? "Second-guessed" : "Guess"; };
function explain(id: string, c: string, ago: number) { const reason = reasonFor(c, id), [why, fix] = one(WHY[reason]); mistakes.updateMistake(id, { reason, ...(ago > 1 || rand() < 0.5 ? { why, fix } : {}) }); }

function take(quizId: string, ids: number[], ago: number, bonus = 0) {
  for (const id of ids) {
    const q = db.query("SELECT category,choices,answer FROM questions WHERE id=?").get(id) as any, n = JSON.parse(q.choices).length, ok = rand() < skill(q.category, ago) + bonus, ms = int(q.category === "CARS" ? 55 : 45, q.category === "CARS" ? 120 : 125) * 1000;
    clock.t += ms + 15e3;
    const r = practice.answer(quizId, id, ok ? q.answer : (q.answer + int(1, n - 1)) % n, ms, rand() < (ok ? 0.03 : 0.2));
    if (r.mistake) explain(r.mistake, q.category, ago);
  }
}
const quiz = (title: string, ids: number[], ago: number, stop = ids.length, bonus = 0) => { if (ids.length) take(practice.createQuiz(title, ids), ids.slice(0, stop), ago, bonus); };
function block(section: string, title: string, ago: number) {
  const ids = practice.pickQuestions({ section, count: 20, passages: section !== "CARS", mixed: true }).slice(0, 24), min = Math.round(ids.length * 1.6), id = practice.createQuiz(title, ids, null, min), st: practice.ExamState = { answers: {}, times: {}, flags: [], unsure: [], strikes: {}, marks: {}, left: int(20, 240) * 1000, at: ids.length - 1 };
  for (const [i, q] of ids.entries()) { const r = db.query("SELECT category,choices,answer FROM questions WHERE id=?").get(q) as any, n = JSON.parse(r.choices).length; st.times[q] = int(50, 130) * 1000; if (i === ids.length - 1 && rand() < 0.6) continue; st.answers[q] = rand() < skill(r.category, ago) - 0.03 ? r.answer : (r.answer + int(1, n - 1)) % n; if (rand() < 0.12) st.unsure.push(q); }
  clock.t += min * 60e3; const t = clock.t; practice.submitExam(id, st);
  for (const m of db.query("SELECT id,category,reason FROM mistakes WHERE updated>=?").all(t) as any[]) if (!m.reason) explain(m.id, m.category, ago);
}
function study(max: number, ago: number) {
  for (let i = 0; i < max; i++) { const { card } = cards.nextCard(); if (!card) break; clock.t += int(5, 19) * 1000; const n = rand(), again = 0.13 - ((DAYS - ago) / DAYS) * 0.05; cards.review(card.id, n < again ? 1 : n < again + 0.11 ? 2 : n < 0.88 ? 3 : 4); }
}
const EXAMS: [string, number, number, number, number][] = [["Baseline practice exam", 123, 124, 126, 125], ["Practice exam 1", 125, 125, 128, 127], ["Practice exam 2", 126, 126, 129, 127]];
const score = (day: string, name: string, v: number[]) => db.query("INSERT INTO scores VALUES(?,?,?,?,?,?,?)").run(uid(), day, name, v[0], v[1], v[2], v[3]);
const focus = (m: number) => db.query("INSERT INTO focus(minutes,ts) VALUES(?,?)").run(m, clock.t);

// The day the second exam falls on decides when its review session happens, so move that chat to match
const past = (db.query("SELECT day,items FROM plan WHERE day<? ORDER BY day").all(ymd(0)) as any[]).filter((d) => JSON.parse(d.items).some((i: any) => i.kind === "exam")).map((d) => d.day as string);
const agoOf = (day: string) => Math.round((+new Date(`${ymd(0)}T12:00`) - +new Date(`${day}T12:00`)) / 864e5);
if (past[2]) CHATS.find((c) => c.pinned)!.ago = agoOf(past[2]);

for (let ago = DAYS; ago >= 1; ago--) {
  const day = ymd(ago), row = db.query("SELECT items FROM plan WHERE day=?").get(day) as any, items: plan.Item[] = row ? JSON.parse(row.items) : [], off = ago === 33 || ago === 24, exam = items.some((i) => i.kind === "exam");
  if (ago === 19) score(day, "Library practice exam", [124, 125, 127, 126]);
  if (!off && (row || ago < 14 || rand() < 0.5)) {
    clock.t = at(ago, 8); study(row ? 90 : 35, ago);
    if (exam) { const [name, ...v] = EXAMS[past.indexOf(day)] ?? []; if (name) score(day, name as string, v as number[]); clock.t = at(ago, 15); focus(240); }
    else if (row) {
      clock.t = at(ago, 10); const due = practice.redoQueue().due.slice(0, 30); if (due.length && ago < 40) quiz("Redo missed questions", due, ago, due.length, 0.3);
      clock.t = at(ago, 13); for (const i of items.filter((x) => x.kind === "questions")) quiz(i.title, practice.pickQuestions({ category: i.category, count: Math.min(12, i.count ?? 10) }), ago);
      if (ago % 3 === 0) quiz("CARS passage", practice.pickQuestions({ category: "CARS", count: 5 }).slice(0, 8), ago);
      if ([20, 14, 9, 4].includes(ago)) { const s = ({ 20: "BB", 14: "CP", 9: "PS", 4: "CP" } as any)[ago]; block(s, `${{ BB: "Bio/Biochem", CP: "Chem/Phys", PS: "Psych/Soc" }[s as "BB"]} timed block`, ago); }
      for (let k = int(2, 5); k; k--) focus(25);
    }
    for (const i of items) if (rand() < 0.9 || i.kind === "exam") plan.setDone(day, i.key, true);
  }
  for (const c of CHATS.filter((x) => x.ago === ago)) { clock.t = at(ago, c.hour); write(c); }
  // Old mistakes get closed as they are relearned
  clock.t = at(ago, 21); for (const m of db.query("SELECT id,status,date FROM mistakes WHERE status!='Fixed' AND date<?").all(ymd(ago + 4)) as any[]) { const n = rand(); if (n < 0.09) mistakes.updateMistake(m.id, { status: "Fixed" }); else if (n < 0.17 && m.status === "Open") mistakes.updateMistake(m.id, { status: "Reviewing" }); }
}

// Questions logged by hand from elsewhere, described in the student's words
for (const [ago, category, source, question, my_answer, correct_answer, reason, why, fix, status] of [
  [3, "4C", "UWorld", "Two capacitors in series, find the total", "Added them", "Add the inverses", "Content gap", "Used the resistor rule on capacitors. Again.", "Capacitors are backwards. Put it on the formula sheet I write at the start.", "Open"],
  [4, "3B", "UWorld", "Which part of the nephron reabsorbs most of the sodium", "Loop of Henle", "Proximal tubule", "Content gap", "Loop is famous for the gradient, not for the most sodium.", "Draw the nephron with percentages.", "Reviewing"],
  [1, "5E", "Practice exam 2", "Sign of ΔG when ΔH and ΔS are both positive at high temperature", "Positive", "Negative", "Reasoning error", "Forgot that T multiplies ΔS, so it wins when it is hot.", "Write ΔG = ΔH − TΔS and plug in signs.", "Open"],
  [1, "CARS", "Practice exam 2", "What would weaken the author's claim about museums", "The choice with the same words as paragraph 2", "The counterexample", "Reasoning error", "Picked familiar words.", "Say the claim out loud first, then attack it.", "Open"],
  [11, "9B", "UWorld", "Reading a population pyramid with a narrow base", "Growing population", "Shrinking population", "Content gap", "Read it upside down.", "Narrow base = few kids.", "Fixed"],
] as const) { clock.t = at(ago, 21); mistakes.logMistake({ category, source, question, my_answer, correct_answer, reason, why, fix, status, date: ymd(ago) }); }

// Notes, some with photographed pages
const pics = Bun.spawnSync(["swift", join(import.meta.dir, "notes.swift"), IMAGES], { stderr: "pipe" }); if (pics.exitCode) console.warn("Handwritten pages were skipped:", pics.stderr.toString().split("\n")[0]);
const img = (n: string) => (existsSync(join(IMAGES, `${n}.png`)) ? [`/images/${n}.png`] : []);
const note = (ago: number, title: string, category: string, body: string, images: string[] = [], tags = {}) => { clock.t = at(ago, 16); saveNote({ title, category, body, images, tags: JSON.stringify(tags) }); };
note(35, "CARS: what works for me", "CARS", "- Read once, slowly. Skimming costs me more time later.\n- After each paragraph: **what is the author doing here?** Four words at most.\n- Main idea first, then the questions.\n- Trap: a choice that is true but not said.\n- If two choices look the same, both are wrong.\n\n**Goal:** 10 minutes a passage.");
note(30, "Hemoglobin and the oxygen curve", "1A", "## Hemoglobin + O₂ curve\n\n- 4 subunits, 1 heme each, binds 4 O₂\n- **Cooperative:** the first O₂ helps the next ones (T → R)\n- That is why the curve is S shaped\n\n**Right shift = lets go of O₂ easier:** more CO₂, more $H^+$ (low pH), more heat, more 2,3-BPG\n\n**Left shift = holds on tighter:** fetal Hb, CO\n\nMyoglobin: 1 subunit, not cooperative, hyperbola\n\n$P_{50}$ = $pO_2$ where half is full, normal about 27 mmHg\n\nDiagram: saturation against $pO_2$, with the exercise curve to the right of normal.", img("demo-hemoglobin"));
note(18, "Memory", "6B", "## Memory\n\nSensory → working ($7 \\pm 2$) → long term\n\n**Long term**\n\n- Explicit (declarative): *episodic* = events, *semantic* = facts\n- Implicit: procedural, priming, conditioning\n\n**Serial position:** first (primacy) and last (recency) are remembered best\n\n- **Proactive** interference: old blocks new\n- **Retroactive** interference: new blocks old\n\nDiagram: recall against position in the list, high at both ends.", img("demo-memory"));
note(10, "Metabolism: what is on and when", "1D", "| State | Insulin | Glucagon | On |\n|---|---|---|---|\n| Just ate | High | Low | Glycolysis, glycogen synthesis, fat synthesis |\n| Overnight | Low | High | Glycogen breakdown, gluconeogenesis |\n| Days without food | Low | High | Fat breakdown, ketone bodies |\n\n**Rate limiting steps**\n\n- Glycolysis: PFK-1\n- Gluconeogenesis: fructose 1,6-bisphosphatase\n- Citric acid cycle: isocitrate dehydrogenase\n- Pentose phosphate pathway: G6PD");
note(1, "Circuits", "4C", "## Circuits (I always mix these up)\n\n$V = IR$ and $P = IV = I^2R = \\frac{V^2}{R}$\n\n**Series:** same current, voltage splits. $R = R_1 + R_2$\n\n**Parallel:** same voltage, current splits. $\\frac{1}{R} = \\frac{1}{R_1} + \\frac{1}{R_2}$, so the total is smaller\n\n**Capacitors are backwards:** in parallel $C$ adds, in series $\\frac{1}{C}$ adds\n\nEnergy $= \\frac{1}{2}CV^2$. A dielectric raises $C$.\n\nDiagram: 12 V battery with $R_1 = 4\\ \\Omega$ and $R_2 = 2\\ \\Omega$ in series, $I = 2$ A everywhere.", img("demo-circuits"), { unclear: [], cards: [{ front: "Two resistors in parallel: is the total larger or smaller than each?", back: "Smaller than the smallest one." }, { front: "How do capacitors combine in series?", back: "$\\frac{1}{C} = \\frac{1}{C_1} + \\frac{1}{C_2}$" }, { front: "What does a dielectric do to capacitance?", back: "Raises it." }] });

// Today so far: some cards, one quiz half done, one session. The rest is left to show.
clock.t = Math.max(today0 + 6e4, REAL - 170 * 60e3); study(16, 0);
const now0 = (plan.getPlan(ymd(0), ymd(0))[0]?.items ?? []) as any[], first = now0.find((i) => i.kind === "questions");
if (first) quiz(first.title, practice.pickQuestions({ category: first.category, count: 10 }), 0, 6);
quiz("CARS passage", practice.pickQuestions({ category: "CARS", count: 5 }).slice(0, 8), 0);
focus(25); focus(25); const learn = now0.find((i) => i.kind === "learn"); if (learn) plan.setDone(ymd(0), learn.key, true);
for (const c of CHATS.filter((x) => x.ago === 0)) { clock.t = Math.max(clock.t + 6e4, REAL - 25 * 60e3); write(c); }
clock.t = REAL; await mistakes.flushBook();
const n = (q: string) => (db.query(q).get() as any).n;
console.log(`Demo ready in ${DATA}\n${n("SELECT count(*) n FROM chats")} sessions, ${n("SELECT count(*) n FROM reviews")} card reviews, ${n("SELECT count(*) n FROM attempts")} questions answered (${Math.round(100 * n("SELECT avg(correct) n FROM attempts"))}% right), ${n("SELECT count(*) n FROM mistakes")} mistakes logged (${n("SELECT count(*) n FROM mistakes WHERE status!='Fixed'")} open), ${n("SELECT count(*) n FROM scores")} practice exams, ${n("SELECT count(*) n FROM notes")} notes`);
console.log(`Today: ${JSON.stringify(cards.counts())}, ${practice.redoQueue().due.length} questions to redo, weakest: ${practice.weakTopics(4).map((w) => `${w.title} ${w.correct}/${w.answered}`).join(", ")}`);
if (clock.t < Math.max(...(db.query("SELECT max(ts) t FROM attempts UNION SELECT max(ts) FROM reviews UNION SELECT max(updated) FROM chats").all() as any[]).map((r) => r.t))) console.warn("Some events are later than now.");
db.close(); process.exit(0);
